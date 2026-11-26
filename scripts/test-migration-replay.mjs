import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
// In-memory synthetic fixtures only. No credentials, env files or network clients.
const root = new URL('../', import.meta.url);
const files = (await readdir(new URL('supabase/migrations/', root))).filter(f => f.endsWith('.sql')).sort();
const report = { environment: 'in-memory PGlite; Supabase auth/storage stubs', adaptations: ['uuid-ossp omitted; uuid_generate_v4 mapped to gen_random_uuid'], scenarios: [] };
async function source(file) {
  return (await readFile(new URL(file, root), 'utf8')).replace(/CREATE EXTENSION IF NOT EXISTS "uuid-ossp";/g, '').replaceAll('uuid_generate_v4()', 'gen_random_uuid()');
}
async function load(db, file) { await db.exec(await source(file)); }
async function database() {
  const db = new PGlite();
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
  return db;
}
async function scenario(name, run) {
  const db = await database();
  try { const result = await run(db); report.scenarios.push({ name, ...result }); }
  finally { await db.close(); }
}
const alice = '10000000-0000-0000-0000-000000000001';
const bob = '10000000-0000-0000-0000-000000000002';
await scenario('empty chronological migrations', async db => {
  for (const file of files) {
    try { await load(db, 'supabase/migrations/' + file); }
    catch (e) { return { outcome: 'historical blocker', file, code: e.code, message: e.message }; }
  }
  return { outcome: 'replayed' };
});
await scenario('safe baseline plus chronological upgrades', async db => {
  await load(db, 'supabase-setup-safe.sql');
  for (const file of files) {
    try { await load(db, 'supabase/migrations/' + file); }
    catch (e) { return { outcome: 'historical blocker', file, code: e.code, message: e.message }; }
  }
  return { outcome: 'replayed' };
});
await scenario('trial removal with synthetic unpaid event', async db => {
  await load(db, 'supabase-setup-safe.sql');
  await load(db, 'supabase/migrations/20260104000003_add_payments.sql');
  await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2)', [alice, 'fixture@example.com']);
  await db.query("INSERT INTO events(user_id,name,slug) VALUES($1,'Fixture unpaid','fixture-unpaid')", [alice]);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM events')).rows[0].n, 1);
  await load(db, 'supabase/migrations/20260118000002_remove_trial_system.sql');
  assert.equal((await db.query('SELECT count(*)::int AS n FROM events')).rows[0].n, 0);
  return { outcome: 'confirmed historical data deletion', file: '20260118000002_remove_trial_system.sql', deletedSyntheticEvents: 1 };
});
await scenario('explicit security baseline and legacy receipt backfill', async db => {
  await load(db, 'supabase-setup-safe.sql');
  await load(db, 'supabase/migrations/20260104000003_add_payments.sql');
  await load(db, 'supabase/migrations/20260118000003_pending_subscriptions.sql');
  await db.exec('ALTER TABLE events ADD COLUMN moderation_enabled boolean DEFAULT false; GRANT ALL ON ALL TABLES IN SCHEMA public,storage TO anon,authenticated,service_role;');
  await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2),($3,$4)', [alice,'fixture-a@example.com',bob,'fixture-b@example.com']);
  await db.query("INSERT INTO subscriptions(user_id,plan_type,status,payment_gateway,external_subscription_id,amount) VALUES($1,'basico','active','stripe','cs_fixture_legacy',29.90)", [alice]);
  const applied = files.filter(f => f.startsWith('202609') || f.startsWith('20261118'));
  for (const file of applied) await load(db, 'supabase/migrations/' + file);
  await db.exec(`SET ROLE authenticated; SET request.jwt.claim.role = 'authenticated'; SET request.jwt.claim.sub = '${alice}';`);
  assert.equal((await db.query('SELECT my_paid_access() AS allowed')).rows[0].allowed, false);
  await db.exec("RESET ROLE; SET ROLE service_role; SET request.jwt.claim.role = 'service_role'; RESET request.jwt.claim.sub;");
  const fulfill = () => db.query("SELECT fulfill_stripe_payment('cs_fixture_legacy',$1,'basico',29.90) AS id", [alice]);
  const first = (await fulfill()).rows[0].id;
  assert.equal((await fulfill()).rows[0].id, first);
  await assert.rejects(() => db.query("SELECT fulfill_stripe_payment('cs_fixture_legacy',$1,'basico',29.90)", [bob]));
  assert.equal((await db.query('SELECT count(*)::int AS n FROM stripe_payment_receipts')).rows[0].n, 1);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM subscriptions')).rows[0].n, 1);
  await db.exec(`RESET ROLE; SET ROLE authenticated; SET request.jwt.claim.role = 'authenticated'; SET request.jwt.claim.sub = '${alice}';`);
  assert.equal((await db.query('SELECT my_paid_access() AS allowed')).rows[0].allowed, true);
  await db.exec('RESET ROLE');
  const mime = (await db.query("SELECT allowed_mime_types FROM storage.buckets WHERE id='media-bucket'")).rows[0].allowed_mime_types;
  assert.ok(mime.includes('video/mp4'));
  return { outcome: 'passed', applied, legacyAccessBeforeReceipt: false, afterReceipt: true, idempotentReceipt: true, crossUserReplayRejected: true, subscriptions: 1, receipts: 1, storageMime: mime, limitation: 'Fixture payment verification assumed; no Stripe reconciliation or deployed schema validated' };
});
console.log(JSON.stringify(report, null, 2));
