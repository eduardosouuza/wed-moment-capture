import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config({ path: '.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL, 
  process.env.SUPABASE_SERVICE_ROLE_KEY, 
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function fixMainAccount() {
  const userId = 'def1b6c6-5583-44d0-a4d5-ccc1c50cb115';
  console.log('🔧 Corrigindo conta principal (admin)...\n');

  // 1. Create premium subscription for admin
  console.log('1. Criando subscription premium...');
  const { data: subscription, error: subError } = await supabase
    .from('subscriptions')
    .insert({
      user_id: userId,
      plan_type: 'premium',
      status: 'active',
      payment_gateway: 'cakto',
      external_subscription_id: `admin_premium_${userId.slice(0, 8)}`,
      amount: 99.90,
      currency: 'BRL',
    })
    .select()
    .single();

  if (subError) throw subError;
  console.log(`   ✅ Subscription criada: ${subscription.id}`);

  // 2. Create cakto_order as receipt
  console.log('2. Criando cakto_order (receipt)...');
  const orderId = `ck_${crypto.randomUUID()}`;
  const { error: orderError } = await supabase
    .from('cakto_orders')
    .insert({
      id: orderId,
      email: 'eduardo.negohduu@gmail.com',
      user_id: userId,
      plan_type: 'premium',
      offer_id: 'admin_premium',
      amount_cents: 9990,
      provider_order_id: `admin_${userId.slice(0, 8)}`,
      status: 'paid',
      subscription_id: subscription.id,
    });

  if (orderError) throw orderError;
  console.log(`   ✅ Cakto order criado: ${orderId}`);

  // 3. Create new event with subscription_id
  console.log('3. Criando evento "Arquivo Admin" com subscription...');
  const { data: newEvent, error: eventError } = await supabase
    .from('events')
    .insert({
      user_id: userId,
      name: 'Arquivo Admin',
      slug: 'arquivo-admin',
      event_type: 'party',
      theme_color: 'purple',
      is_active: true,
      subscription_id: subscription.id,
      plan: 'premium',
      payment_status: 'paid',
      max_photos: 9999,
      max_videos: 9999,
      max_video_duration: 15,
      photo_sequence_count: 3,
      countdown_seconds: 5,
    })
    .select()
    .single();

  if (eventError) throw eventError;
  console.log(`   ✅ Evento criado: ${newEvent.id} (${newEvent.slug})`);

  // 4. Move existing media to new event
  console.log('4. Movendo mídias existentes para o novo evento...');
  const { data: oldMedia } = await supabase
    .from('media')
    .select('id')
    .eq('event_id', '651fa90a-71e4-451a-aadf-0bdf9b727576');

  if (oldMedia?.length) {
    const { error: moveError } = await supabase
      .from('media')
      .update({ event_id: newEvent.id })
      .in('id', oldMedia.map(m => m.id));

    if (moveError) throw moveError;
    console.log(`   ✅ ${oldMedia.length} mídias movidas para o novo evento`);
  }

  // 5. Update profile to premium
  console.log('5. Atualizando perfil para premium...');
  await supabase
    .from('profiles')
    .update({ plan: 'premium', updated_at: new Date().toISOString() })
    .eq('id', userId);
  console.log('   ✅ Perfil atualizado para premium');

  // 6. Deactivate old event
  console.log('6. Desativando evento antigo...');
  await supabase
    .from('events')
    .update({ is_active: false })
    .eq('id', '651fa90a-71e4-451a-aadf-0bdf9b727576');
  console.log('   ✅ Evento antigo desativado');

  console.log('\n🎉 Conta principal corrigida!');
  console.log(`   Evento: /e/${newEvent.slug}`);
  console.log(`   Subscription: ${subscription.id}`);
  console.log(`   Plano: Premium (ilimitado)`);
}

fixMainAccount().catch(console.error);