import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config({ path: '.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL, 
  process.env.SUPABASE_SERVICE_ROLE_KEY, 
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function testReserve() {
  const eventId = '33897475-71e4-451a-aadf-0bdf9b727576';
  const mediaId = crypto.randomUUID();
  const path = `${eventId}/${mediaId}.jpg`;
  
  const { data, error } = await supabase.rpc('reserve_media_upload', { 
    p_event: eventId, 
    p_type: 'photo', 
    p_id: mediaId, 
    p_path: path 
  });
  
  console.log('reserve_media_upload:', data, error);
  
  if (!error) {
    // Clean up
    await supabase.from('media_upload_reservations').delete().eq('id', mediaId);
    console.log('Cleaned up reservation');
  }
}

testReserve().catch(console.error);