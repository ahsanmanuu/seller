const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function checkTables() {
  console.log('Checking Supabase tables...');
  const tables = ['stores', 'products', 'orders', 'order_items', 'customers', 'sellers', 'auth_recovery_tokens'];
  for (const t of tables) {
    const { data, error } = await supabase.from(t).select('*').limit(1);
    if (error) {
      console.log(`Table '${t}': ❌ NOT FOUND or ERROR:`, error.message);
    } else {
      console.log(`Table '${t}': ✅ EXISTS (rows returned: ${data.length})`);
    }
  }
}

checkTables().catch(console.error);

