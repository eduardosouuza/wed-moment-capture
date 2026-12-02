// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
const db = new PGlite();
const owner = '10000000-0000-0000-0000-000000000001';
const other = '10000000-0000-0000-0000-000000000002';
const admin = '10000000-0000-0000-0000-000000000003';
const event = '20000000-0000-0000-0000-000000000001';
async function asUser(id: string, sql: string) {
  await db.exec(`SET ROLE authenticated; SET request.jwt.claim.sub='${id}';`);
  try { return await db.exec(sql); } finally { await db.exec('RESET ROLE'); }
}
beforeAll(async () => {
  // Minimal synthetic parent fixture; apply the repository's actual RLS policies below.
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE TABLE profiles(id uuid PRIMARY KEY, role text);
    CREATE TABLE events(id uuid PRIMARY KEY,user_id uuid,is_active boolean DEFAULT true);
    CREATE TABLE media(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_id uuid REFERENCES events ON DELETE CASCADE,file_path text);
    CREATE TABLE subscriptions(id uuid PRIMARY KEY,user_id uuid);
    CREATE TABLE media_upload_reservations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_id uuid REFERENCES events ON DELETE CASCADE,file_path text,expires_at timestamptz);
    GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated,service_role;
    INSERT INTO profiles VALUES('${owner}','user'),('${other}','user'),('${admin}','admin');`);
  await db.exec(await readFile('supabase/migrations/20260306_rls_policies.sql', 'utf8'));
  // Avoid the legacy self-referential profile policy recursion; fixture identity helper.
  await db.exec(`CREATE FUNCTION public.is_lume_admin() RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='admin') $$;
    DROP POLICY "Admin can manage all profiles" ON profiles;
    CREATE POLICY admin_fixture ON profiles USING(public.is_lume_admin());`);
  await db.exec(await readFile('supabase/migrations/20261118000001_media_deletion_outbox.sql', 'utf8'));
}, 30000);
afterAll(async () => { await db.close(); });
describe.sequential('durable deletion SQL', () => {
  it('unauthorized deletion creates no work; owner cascade captures completed and reserved paths', async () => {
    await db.exec(`INSERT INTO events VALUES('${event}','${owner}',true);
      INSERT INTO media(event_id,file_path) VALUES('${event}','${event}/done.jpg');
      INSERT INTO media_upload_reservations(event_id,file_path,expires_at) VALUES('${event}','${event}/pending.webm',now()+interval '10 minutes');`);
    await asUser(other, `DELETE FROM events WHERE id='${event}'`);
    expect((await db.query('SELECT * FROM media_deletion_outbox')).rows).toHaveLength(0);
    await asUser(owner, `DELETE FROM events WHERE id='${event}'`);
    expect((await db.query('SELECT * FROM media')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM media_upload_reservations')).rows).toHaveLength(0);
    expect((await db.query('SELECT * FROM media_deletion_outbox')).rows).toHaveLength(2);
    expect((await db.query<{ delayed: boolean }>("SELECT available_at>now() delayed FROM media_deletion_outbox WHERE file_path LIKE '%pending.webm'")).rows[0].delayed).toBe(true);
  });
  it('admin can delete another owner; rollback retains media and rolls back queue', async () => {
    await db.exec(`INSERT INTO events VALUES('${event}','${owner}',true); INSERT INTO media(event_id,file_path) VALUES('${event}','${event}/admin.mp4');`);
    await db.exec('BEGIN');
    await asUser(admin, `DELETE FROM events WHERE id='${event}'`);
    await db.exec('ROLLBACK');
    expect((await db.query(`SELECT * FROM events WHERE id='${event}'`)).rows).toHaveLength(1);
    expect((await db.query("SELECT * FROM media_deletion_outbox WHERE file_path LIKE '%admin.mp4'")).rows).toHaveLength(0);
    await asUser(admin, `DELETE FROM events WHERE id='${event}'`);
    expect((await db.query("SELECT * FROM media_deletion_outbox WHERE file_path LIKE '%admin.mp4'")).rows).toHaveLength(1);
  });
  it('restricts queue and worker RPCs to service_role', async () => {
    await expect(asUser(owner, 'SELECT * FROM media_deletion_outbox')).rejects.toThrow();
    await expect(asUser(admin, 'SELECT claim_media_deletions(50)')).rejects.toThrow();
    await db.exec('SET ROLE anon');
    try { await expect(db.query('SELECT claim_media_deletions(50)')).rejects.toThrow(); } finally { await db.exec('RESET ROLE'); }
  });
  it('leases prevent double claims and stale acknowledgement; failure retries after delay', async () => {
    await db.exec('SET ROLE service_role');
    try {
      const jobs = (await db.query<{file_path:string;lease_id:string}>('SELECT * FROM claim_media_deletions(50)')).rows;
      expect(jobs).toHaveLength(2);
      expect((await db.query('SELECT * FROM claim_media_deletions(50)')).rows).toHaveLength(0);
      const job = jobs[0];
      expect((await db.query<{ ok: boolean }>('SELECT finish_media_deletion($1,gen_random_uuid(),true) ok',[job.file_path])).rows[0].ok).toBe(false);
      await db.query('SELECT finish_media_deletion($1,$2,false)',[job.file_path,job.lease_id]);
      expect((await db.query('SELECT * FROM claim_media_deletions(50)')).rows).toHaveLength(0);
      await db.query("UPDATE media_deletion_outbox SET available_at=now()-interval '1 second' WHERE file_path=$1",[job.file_path]);
      const retried = (await db.query<{lease_id:string}>('SELECT * FROM claim_media_deletions(50)')).rows[0];
      expect(retried.lease_id).not.toBe(job.lease_id);
      await db.query('SELECT finish_media_deletion($1,$2,true)',[job.file_path,retried.lease_id]);
      expect((await db.query('SELECT * FROM media_deletion_outbox WHERE file_path=$1',[job.file_path])).rows).toHaveLength(0);
    } finally { await db.exec('RESET ROLE'); }
  });
  it('captures direct media deletion too', async () => {
    await db.exec(`INSERT INTO events VALUES('${event}','${owner}',true); INSERT INTO media(event_id,file_path) VALUES('${event}','${event}/direct.jpg');`);
    await asUser(owner, `DELETE FROM media WHERE file_path='${event}/direct.jpg'`);
    expect((await db.query("SELECT * FROM media_deletion_outbox WHERE file_path LIKE '%direct.jpg'")).rows).toHaveLength(1);
  });
});
