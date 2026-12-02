import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL, 
  process.env.SUPABASE_SERVICE_ROLE_KEY, 
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function updateProfileNames() {
  console.log('🔧 Atualizando nomes dos perfis para "cerimonialista"...\n');

  const accounts = [
    'cerimonialista1@teste.com',
    'cerimonialista2@teste.com', 
    'cerimonialista3@teste.com',
    'cerimonialista4@teste.com',
    'cerimonialista5@teste.com',
    'cerimonialista-premium@teste.com',
  ];

  for (const email of accounts) {
    try {
      // Get user ID
      const { data: users } = await supabase.auth.admin.listUsers();
      const user = users.users.find(u => u.email === email);
      
      if (!user) {
        console.log(`⚠️  ${email} não encontrado no Auth`);
        continue;
      }

      // Update profile
      const { error } = await supabase
        .from('profiles')
        .update({ 
          full_name: 'cerimonialista',
          updated_at: new Date().toISOString() 
        })
        .eq('id', user.id);

      if (error) throw error;

      console.log(`✅ ${email} -> full_name: "cerimonialista"`);

    } catch (error) {
      console.error(`❌ Erro em ${email}:`, error.message);
    }
  }

  console.log('\n🎉 Nomes atualizados!');
}

updateProfileNames().catch(console.error);