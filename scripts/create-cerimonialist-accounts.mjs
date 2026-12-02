import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Variáveis de ambiente necessárias:');
  console.error('  VITE_SUPABASE_URL (ou SUPABASE_URL)');
  console.error('  SUPABASE_SERVICE_ROLE_KEY (chave de service role, não anon key)');
  console.error('\nCrie um arquivo .env.local com:');
  console.error('  VITE_SUPABASE_URL=https://seu-projeto.supabase.co');
  console.error('  SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const accounts = [
  { email: 'cerimonialista1@teste.com', password: 'Teste@123', full_name: 'Cerimonialista Ana Silva', plan: 'standard' },
  { email: 'cerimonialista2@teste.com', password: 'Teste@123', full_name: 'Cerimonialista Bruno Costa', plan: 'standard' },
  { email: 'cerimonialista3@teste.com', password: 'Teste@123', full_name: 'Cerimonialista Carla Oliveira', plan: 'standard' },
  { email: 'cerimonialista4@teste.com', password: 'Teste@123', full_name: 'Cerimonialista Daniel Santos', plan: 'standard' },
  { email: 'cerimonialista5@teste.com', password: 'Teste@123', full_name: 'Cerimonialista Eduarda Lima', plan: 'standard' },
  { email: 'cerimonialista-premium@teste.com', password: 'Teste@123', full_name: 'Cerimonialista Premium Fernanda', plan: 'premium' },
];

async function createAccounts() {
  console.log('🚀 Criando contas para cerimonialistas...\n');

  for (const account of accounts) {
    try {
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: account.email,
        password: account.password,
        email_confirm: true,
        user_metadata: { full_name: account.full_name }
      });

      if (authError) {
        if (authError.message.includes('already registered')) {
          console.log(`⚠️  ${account.email} já existe, atualizando plano...`);
          const { data: users } = await supabase.auth.admin.listUsers();
          const existingUser = users.users.find(u => u.email === account.email);
          if (existingUser) {
            await updateProfilePlan(existingUser.id, account.plan);
            console.log(`✅ Plano atualizado para ${account.plan}: ${account.email}`);
          }
          continue;
        }
        throw authError;
      }

      const userId = authData.user.id;
      await updateProfilePlan(userId, account.plan);

      console.log(`✅ Criado: ${account.email} (${account.plan}) - ${account.full_name}`);

    } catch (error) {
      console.error(`❌ Erro ao criar ${account.email}:`, error.message);
    }
  }

  console.log('\n🎉 Processo concluído!');
  console.log('\n📋 Credenciais de acesso:');
  console.log('   Senha para todas: Teste@123');
  console.log('   Standard (5): cerimonialista1-5@teste.com');
  console.log('   Premium (1): cerimonialista-premium@teste.com');
}

async function updateProfilePlan(userId, plan) {
  const { error } = await supabase
    .from('profiles')
    .update({ plan, updated_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) {
    console.error(`   ⚠️ Erro ao atualizar plano: ${error.message}`);
  }
}

createAccounts().catch(console.error);