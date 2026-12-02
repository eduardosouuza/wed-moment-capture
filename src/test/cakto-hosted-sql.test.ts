// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
const db = new PGlite();
const buyer = '10000000-0000-0000-0000-000000000001';
const other = '10000000-0000-0000-0000-000000000002';
const id = 'ck_20000000-0000-0000-0000-000000000001';
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'service_role'::text $$;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz);
    CREATE TABLE profiles(id uuid PRIMARY KEY,plan text);
    CREATE TABLE events(id uuid PRIMARY KEY,user_id uuid,subscription_id uuid,plan text,payment_status text,is_trial boolean,trial_expires_at timestamptz,photo_limit int,max_photos int,max_videos int,is_active boolean,payment_id text,paid_at timestamptz);
    CREATE TABLE subscriptions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,event_id uuid UNIQUE,plan_type text,status text,payment_gateway text,external_subscription_id text,amount numeric,currency text,expires_at timestamptz,created_at timestamptz DEFAULT now());
    CREATE TABLE stripe_payment_receipts(subscription_id uuid,user_id uuid);
    INSERT INTO auth.users VALUES('${buyer}','buyer@example.test',now()),('${other}','other@example.test',now());
    INSERT INTO profiles VALUES('${buyer}','free'),('${other}','free');
    INSERT INTO subscriptions(user_id,plan_type,status,payment_gateway,external_subscription_id,amount)
      VALUES('${other}','standard','active','stripe','legacy-provider',49.90);`);
  await db.exec(await readFile('supabase/migrations/20261125000000_cakto_hosted_checkout.sql', 'utf8'));
}, 30000);
afterAll(async () => { await db.close(); });
describe.sequential('Cakto payment database', () => {
  it('requires verified payment and the matching confirmed email, then claims once', async () => {
    await db.exec(`INSERT INTO cakto_orders(id,email,plan_type,offer_id,amount_cents) VALUES('${id}','buyer@example.test','basico','fixture',2990);`);
    await expect(db.exec(`SELECT claim_cakto_order('${id}','${buyer}')`)).rejects.toThrow('Payment not confirmed');
    await db.exec(`SELECT apply_cakto_order('${id}','provider-1','paid')`);
    await expect(db.exec(`SELECT claim_cakto_order('${id}','${other}')`)).rejects.toThrow('ownership');
    await db.exec(`SELECT claim_cakto_order('${id}','${buyer}'); SELECT claim_cakto_order('${id}','${buyer}');`);
    expect((await db.query("SELECT * FROM subscriptions WHERE payment_gateway='cakto'")).rows).toHaveLength(1);
    expect((await db.query<{ allowed: boolean }>(`SELECT has_paid_access('${buyer}') allowed`)).rows[0].allowed).toBe(true);
  });
  it('revokes access and ignores delayed approval without reactivating', async () => {
    await db.exec(`SELECT apply_cakto_order('${id}','provider-1','revoked'); SELECT apply_cakto_order('${id}','provider-1','paid');`);
    expect((await db.query<{ allowed: boolean }>(`SELECT has_paid_access('${buyer}') allowed`)).rows[0].allowed).toBe(false);
    await expect(db.exec(`SELECT claim_cakto_order('${id}','${buyer}')`)).rejects.toThrow('Payment not confirmed');
  });
  it('denies browser access to orders and fulfillment RPCs', async () => {
    await db.exec('SET ROLE authenticated');
    try {
      await expect(db.exec('SELECT * FROM cakto_orders')).rejects.toThrow('permission denied');
      await expect(db.exec(`SELECT apply_cakto_order('${id}','provider-1','paid')`)).rejects.toThrow('permission denied');
    } finally { await db.exec('RESET ROLE'); }
  });
  it('uses Cakto receipts to create paid events and blocks them after refund', async () => {
    const second = 'ck_20000000-0000-0000-0000-000000000002';
    const event = '30000000-0000-0000-0000-000000000001';
    await db.exec(`CREATE TRIGGER enforce_paid_event BEFORE INSERT OR UPDATE ON events FOR EACH ROW EXECUTE FUNCTION enforce_paid_event();
      INSERT INTO cakto_orders(id,email,user_id,plan_type,offer_id,amount_cents) VALUES('${second}','buyer@example.test','${buyer}','premium','fixture',9990);
      SELECT apply_cakto_order('${second}','provider-2','paid');
      INSERT INTO events(id,user_id,is_active) VALUES('${event}','${buyer}',true);`);
    expect((await db.query<{ paid: boolean }>(`SELECT event_is_paid('${event}') paid`)).rows[0].paid).toBe(true);
    expect((await db.query<{ max_videos: number }>(`SELECT max_videos FROM events WHERE id='${event}'`)).rows[0].max_videos).toBe(9999);
    await db.exec(`SELECT apply_cakto_order('${second}','provider-2','revoked')`);
    expect((await db.query<{ paid: boolean }>(`SELECT event_is_paid('${event}') paid`)).rows[0].paid).toBe(false);
  });
  it('preserves pre-existing subscriptions without treating them as newly verified receipts', async () => {
    expect((await db.query<{ allowed: boolean }>(`SELECT has_paid_access('${other}') allowed`)).rows[0].allowed).toBe(true);
    expect((await db.query('SELECT * FROM stripe_payment_receipts')).rows).toHaveLength(0);
    await db.exec(`UPDATE subscriptions SET status='canceled' WHERE user_id='${other}'`);
    expect((await db.query<{ allowed: boolean }>(`SELECT has_paid_access('${other}') allowed`)).rows[0].allowed).toBe(false);
  });
});
