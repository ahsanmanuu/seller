/**
 * Test & Seed Script for Supabase on SellerHub
 * 
 * Usage:
 *   node scripts/test_supabase_connection.cjs
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!url || !key || url.includes('your-project')) {
  console.log('================================================================');
  console.log('⚠️  SUPABASE CREDENTIALS REQUIRED IN .env');
  console.log('================================================================');
  console.log('Please paste your free Supabase credentials into your .env file:');
  console.log('');
  console.log('SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co');
  console.log('SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...');
  console.log('SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...');
  console.log('');
  console.log('Follow the step-by-step instructions provided in the chat!');
  console.log('================================================================');
  process.exit(0);
}

const supabase = createClient(url, key);

async function run() {
  console.log(`\n🔌 Testing Supabase connection to: ${url}...\n`);

  try {
    // 1. Test Database connection
    const { data: stores, error: storeErr } = await supabase
      .from('stores')
      .select('*')
      .limit(5);

    if (storeErr) {
      if (storeErr.code === '42P01') {
        console.log('⚠️  Connected to Supabase, but tables are not yet created.');
        console.log('👉 Please run "scripts/supabase_schema.sql" in your Supabase SQL Editor!');
        return;
      }
      throw storeErr;
    }

    console.log(`✅ [Database Connected]: Found ${stores.length} store(s) in PostgreSQL!`);

    // 2. Test Storage Buckets
    const { data: buckets, error: bucketErr } = await supabase.storage.listBuckets();
    if (bucketErr) throw bucketErr;

    console.log(`✅ [Storage Connected]: Found ${buckets.length} bucket(s):`, buckets.map(b => b.name).join(', '));

    console.log('\n🎉 SUPABASE IS 100% OPERATIONAL & READY FOR SELLERHUB!\n');
  } catch (err) {
    console.error('❌ Connection test error:', err.message);
  }
}

run();

