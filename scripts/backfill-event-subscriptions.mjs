import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL, 
  process.env.SUPABASE_SERVICE_ROLE_KEY, 
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function backfillEvents() {
  console.log('🔧 Backfilling subscription_id for existing events...\n');

  const { data: users } = await supabase.auth.admin.listUsers();
  const ceremonialistas = users.users.filter(u => u.email.includes('cerimonialista'));

  for (const user of ceremonialistas) {
    // Get active subscription with paid cakto order
    const { data: subs } = await supabase
      .from('subscriptions')
      .select('id, plan_type')
      .eq('user_id', user.id)
      .eq('status', 'active');

    const { data: orders } = await supabase
      .from('cakto_orders')
      .select('subscription_id')
      .eq('user_id', user.id)
      .eq('status', 'paid');

    if (!subs?.[0] || !orders?.[0]) {
      console.log(`⏭️  ${user.email}: no active subscription/order`);
      continue;
    }

    const sub = subs[0];

    // Get events without subscription_id
    const { data: events } = await supabase
      .from('events')
      .select('id, name')
      .eq('user_id', user.id)
      .is('subscription_id', null)
      .eq('is_active', true);

    if (!events?.length) {
      console.log(`⏭️  ${user.email}: no events to update`);
      continue;
    }

    // Update events
    const { error } = await supabase
      .from('events')
      .update({
        subscription_id: sub.id,
        plan: sub.plan_type,
        payment_status: 'paid',
        max_photos: sub.plan_type === 'standard' ? 300 : 9999,
        max_videos: sub.plan_type === 'standard' ? 50 : 9999
      })
      .in('id', events.map(e => e.id));

    if (error) {
      console.error(`❌ ${user.email}:`, error.message);
    } else {
      console.log(`✅ ${user.email}: updated ${events.length} event(s)`);
      events.forEach(e => console.log(`   - ${e.name} (${e.id.slice(0,8)})`));
    }
  }

  console.log('\n🎉 Backfill complete!');
}

backfillEvents().catch(console.error);