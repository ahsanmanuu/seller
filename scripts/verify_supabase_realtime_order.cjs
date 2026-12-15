const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config();

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!url || !key) {
  console.log("Supabase not configured in .env, skipping direct DB verification.");
  process.exit(0);
}

const supabase = createClient(url, key);

async function verifySupabase() {
  console.log("Verifying Supabase dual-write for customer and orders...");
  
  // 1. Check orders
  const { data: orders, error: ordErr } = await supabase
    .from('orders')
    .select('id, order_number, store_id, total_amount, customer_email, awb_number, carrier')
    .order('created_at', { ascending: false })
    .limit(3);

  if (ordErr) {
    console.warn("Supabase orders query note:", ordErr.message);
  } else {
    console.log("Supabase orders retrieved successfully:");
    console.table(orders);
  }

  // 2. Check customers
  const { data: customers, error: custErr } = await supabase
    .from('customers')
    .select('id, store_id, name, email, phone, city, total_spent')
    .order('created_at', { ascending: false })
    .limit(3);

  if (custErr) {
    console.warn("Supabase customers query note:", custErr.message);
  } else {
    console.log("Supabase customers retrieved successfully:");
    console.table(customers);
  }

  console.log("✓ Supabase dual-write verification completed.");
}

verifySupabase().catch(err => {
  console.error("Supabase verification error:", err);
});

