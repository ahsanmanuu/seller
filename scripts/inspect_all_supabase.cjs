const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function inspectAll() {
  const p = await supabase.from('products').select('*').limit(2);
  console.log('Products sample:', p.data);
  const o = await supabase.from('orders').select('*').limit(2);
  console.log('Orders sample:', o.data);
  const c = await supabase.from('customers').select('*').limit(2);
  console.log('Customers sample:', c.data);
}

inspectAll().catch(console.error);

