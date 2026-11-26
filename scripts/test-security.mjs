import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const db = new PGlite();
let checks = 0;
async function sqlFile(path) {
  let sql = await readFile(path, 'utf8');
  sql = sql.replace(/CREATE EXTENSION IF NOT EXISTS "uuid-ossp";/g, '').replaceAll('uuid_generate_v4()', 'gen_random_uuid()');
  try { await db.exec(sql); } catch (error) { throw new Error(`${path}: ${error.message} ${error.where || ''} ${sql.slice(Number(error.position)-100,Number(error.position)+100)}`); }
}
async function as(role, user, fn) {
  await db.exec(`SET ROLE ${role}; SET request.jwt.claim.role = '${role}'; SET request.jwt.claim.sub = '${user || ''}';`);
  try { return await fn(); } finally { await db.exec('RESET ROLE; RESET request.jwt.claim.role; RESET request.jwt.claim.sub;'); }
}
async function denied(fn) { await assert.rejects(fn); checks++; }
const alice = '10000000-0000-0000-0000-000000000001';
const bob = '10000000-0000-0000-0000-000000000002';
const event = '20000000-0000-0000-0000-000000000001';
try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.role',true) $$;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array($1,'/') $$;
    GRANT USAGE ON SCHEMA public,auth,storage TO anon,authenticated,service_role;
  `);
  await sqlFile('supabase-setup-safe.sql');
  await sqlFile('supabase/migrations/20260104000003_add_payments.sql');
  await sqlFile('supabase/migrations/20260118000003_pending_subscriptions.sql');
  await db.exec('ALTER TABLE events ADD COLUMN moderation_enabled boolean DEFAULT false; GRANT ALL ON ALL TABLES IN SCHEMA public,storage TO anon,authenticated,service_role;');
  for (const file of (await readdir('supabase/migrations')).filter(name => name.startsWith('202609')).sort()) {
    await sqlFile(`supabase/migrations/${file}`);
  }
  await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2),($3,$4)', [alice,'alice@example.com',bob,'bob@example.com']);
  await as('authenticated',alice,async () => {
    await denied(() => db.query("UPDATE profiles SET role='admin' WHERE id=$1", [alice]));
    await denied(() => db.query("UPDATE profiles SET plan='premium' WHERE id=$1", [alice]));
    await denied(() => db.query("INSERT INTO events(user_id,name,slug) VALUES($1,'Unpaid','unpaid')", [alice]));
    await denied(() => db.query("SELECT fulfill_stripe_payment('cs_forged',$1,'basico',29.90)", [alice]));
    await denied(() => db.query("INSERT INTO pending_subscriptions(session_id,email,plan_type,payment_gateway,expires_at) VALUES('cs_fake','a','basico','stripe',now())"));
    assert.equal((await db.query('SELECT my_paid_access() AS allowed')).rows[0].allowed,false); checks++;
  });
  const fulfill = () => db.query("SELECT fulfill_stripe_payment('cs_verified',$1,'basico',29.90) AS id", [alice]);
  const first = await as('service_role',null,fulfill);
  const repeat = await as('service_role',null,fulfill);
  assert.equal(first.rows[0].id,repeat.rows[0].id); checks++;
  await as('service_role',null,() => denied(() => db.query("SELECT fulfill_stripe_payment('cs_verified',$1,'basico',29.90)", [bob])));
  await as('authenticated',alice,async () => {
    assert.equal((await db.query('SELECT my_paid_access() AS allowed')).rows[0].allowed,true); checks++;
    await db.query("INSERT INTO events(id,user_id,name,slug,moderation_enabled) VALUES($1,$2,'Paid','paid',true)", [event,alice]);
    await denied(() => db.query("UPDATE events SET max_photos=99999 WHERE id=$1", [event]));
    await denied(() => db.query("INSERT INTO events(user_id,name,slug) VALUES($1,'Second','second')", [alice]));
    await denied(() => db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('media-bucket',$1)", [`${event}/bypass.jpg`]));
  });
  await as('anon',null,async () => {
    assert.equal((await db.query('SELECT * FROM events')).rows.length,0); checks++;
    await denied(() => db.query("INSERT INTO media(event_id,file_path,media_type) VALUES($1,'bypass.jpg','photo')", [event]));
  });
  await as('authenticated',bob,async () => {
    assert.equal((await db.query('SELECT * FROM events')).rows.length,0); checks++;
    assert.equal((await db.query('SELECT * FROM subscriptions')).rows.length,0); checks++;
  });
  await as('service_role',null,async () => {
    assert.equal((await db.query("SELECT consume_security_limit('test',1,60) AS allowed")).rows[0].allowed,true); checks++;
    assert.equal((await db.query("SELECT consume_security_limit('test',1,60) AS allowed")).rows[0].allowed,false); checks++;
    for (let i=0;i<30;i++) {
      const id = `30000000-0000-0000-0000-${String(i).padStart(12,'0')}`;
      await db.query("SELECT reserve_media_upload($1,'photo',$2,$3)", [event,id,`${event}/${id}.jpg`]);
      if (i===0) await db.query('SELECT finish_media_upload($1,100)',[id]);
    }
    await denied(() => db.query("SELECT reserve_media_upload($1,'photo',gen_random_uuid(),$2)",[event,`${event}/overflow.jpg`]));
    assert.equal((await db.query('SELECT is_approved FROM media')).rows[0].is_approved,false); checks++;
    await db.query("SELECT revoke_stripe_payment('cs_verified','charge.refunded')");
    assert.equal((await db.query('SELECT event_is_paid($1) AS allowed',[event])).rows[0].allowed,false); checks++;
    await denied(() => db.query("UPDATE subscriptions SET status='active' WHERE external_subscription_id='cs_verified'"));
    assert.equal((await db.query("SELECT public FROM storage.buckets WHERE id='media-bucket'")).rows[0].public,false); checks++;
  });
  console.log(`Security database checks passed: ${checks}`);
} catch (error) {
  console.error(error.message, error.where || '');
  process.exitCode = 1;
} finally { await db.close(); }
