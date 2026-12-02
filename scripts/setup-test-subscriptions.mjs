import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Variáveis de ambiente necessárias: VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const accounts = [
  { email: 'cerimonialista1@teste.com', plan: 'standard' },
  { email: 'cerimonialista2@teste.com', plan: 'standard' },
  { email: 'cerimonialista3@teste.com', plan: 'standard' },
  { email: 'cerimonialista4@teste.com', plan: 'standard' },
  { email: 'cerimonialista5@teste.com', plan: 'standard' },
  { email: 'cerimonialista-premium@teste.com', plan: 'premium' },
];

async function setupTestSubscriptions() {
  console.log('🔧 Configurando subscriptions de teste...\n');

  for (const account of accounts) {
    try {
      // 1. Get user ID
      const { data: users } = await supabase.auth.admin.listUsers();
      const user = users.users.find(u => u.email === account.email);
      if (!user) {
        console.log(`⚠️  ${account.email} não encontrado no Auth`);
        continue;
      }
      const userId = user.id;

      // 2. Get or create subscription
      let { data: subs } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'active');

      let subscription = subs?.[0];
      if (!subscription) {
        const { data: newSub, error: subError } = await supabase
          .from('subscriptions')
          .insert({
            user_id: userId,
            plan_type: account.plan,
            status: 'active',
            payment_gateway: 'cakto',
            external_subscription_id: `test_${account.plan}_${userId.slice(0, 8)}`,
            amount: account.plan === 'premium' ? 99.90 : 49.90,
            currency: 'BRL',
          })
          .select()
          .single();
        if (subError) throw subError;
        subscription = newSub;
      }

      // 3. Create cakto_order as payment receipt if missing
      const { data: existingOrders } = await supabase
        .from('cakto_orders')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'paid');

      if (!existingOrders || existingOrders.length === 0) {
        const crypto = await import('crypto');
        const orderId = `ck_${crypto.randomUUID()}`;
        const { error: orderError } = await supabase
          .from('cakto_orders')
          .insert({
            id: orderId,
            email: account.email,
            user_id: userId,
            plan_type: account.plan,
            offer_id: 'test_offer',
            amount_cents: Math.round((account.plan === 'premium' ? 99.90 : 49.90) * 100),
            provider_order_id: `test_provider_${account.plan}_${userId.slice(0, 8)}`,
            status: 'paid',
            subscription_id: subscription.id,
          });
        if (orderError) throw orderError;
      }

      // 4. Update profile plan
      await supabase
        .from('profiles')
        .update({ plan: account.plan, updated_at: new Date().toISOString() })
        .eq('id', userId);

      console.log(`✅ ${account.email} (${account.plan}) - OK`);

    } catch (error) {
      console.error(`❌ Erro em ${account.email}:`, error.message);
    }
  }

  console.log('\n🎉 Subscriptions de teste configuradas!');
  console.log('Agora os usuários devem conseguir criar eventos.');
}

setupTestSubscriptions().catch(console.error);