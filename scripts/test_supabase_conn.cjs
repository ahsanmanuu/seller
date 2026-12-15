const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.SUPABASE_ANON_KEY;

console.log('Testing Supabase URL:', url);
console.log('Has service key:', Boolean(serviceKey));
console.log('Has anon key:', Boolean(anonKey));

const supabase = createClient(url, serviceKey || anonKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function test() {
  try {
    const start = Date.now();
    console.log('Listing users...');
    const { data, error } = await supabase.auth.admin.listUsers();
    console.log('Result in', Date.now() - start, 'ms:');
    if (error) {
      console.log('Error:', error);
    } else {
      console.log('Success! Users found:', data?.users?.length);
      console.log('Users:', data?.users?.map(u => ({ id: u.id, email: u.email })));
    }
  } catch (err) {
    console.error('Exception caught:', err);
  }
}

test();

