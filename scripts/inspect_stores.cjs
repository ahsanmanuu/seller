const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function inspectStores() {
  const { data, error } = await supabase.from('stores').select('*').limit(5);
  if (error) console.error('Stores error:', error);
  else console.log('Stores data sample:', JSON.stringify(data, null, 2));
}

inspectStores().catch(console.error);

