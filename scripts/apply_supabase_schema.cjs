const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const proj = process.env.SUPABASE_PROJECT_ID || 'mypbvymvbtbzqwjlytcn';
const supabaseUrl = process.env.SUPABASE_URL || `https://${proj}.supabase.co`;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const sqlPath = path.join(__dirname, 'supabase_schema.sql');

async function main() {
  console.log('================================================================');
  console.log('🚀 SELLERHUB SUPABASE DIRECT SCHEMA APPLICATION ENGINE');
  console.log(`📍 Project ID: ${proj}`);
  console.log(`🌐 Supabase URL: ${supabaseUrl}`);
  console.log('================================================================\n');

  if (!fs.existsSync(sqlPath)) {
    console.error(`❌ SQL file not found at: ${sqlPath}`);
    process.exit(1);
  }

  const sqlContent = fs.readFileSync(sqlPath, 'utf8');
  console.log(`📄 Loaded schema: ${sqlPath} (${sqlContent.length} bytes, ~${sqlContent.split('\n').length} lines)`);

  let appliedDirectly = false;

  // 1. Try Direct PostgreSQL Connection if DB Password is provided
  const dbPassword = process.env.SUPABASE_DB_PASSWORD || process.env.POSTGRES_PASSWORD || process.env.DATABASE_PASSWORD;
  const dbUrl = process.env.DATABASE_URL;

  if (dbPassword || dbUrl) {
    console.log('\n🔌 Attempting Direct PostgreSQL Connection...');
    const client = new Client(dbUrl ? {
      connectionString: dbUrl,
      ssl: { rejectUnauthorized: false }
    } : {
      host: 'aws-0-ap-southeast-1.pooler.supabase.com',
      port: 6543,
      user: `postgres.${proj}`,
      password: dbPassword,
      database: 'postgres',
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 10000
    });

    try {
      await client.connect();
      console.log('✅ Connected to Supabase PostgreSQL Database directly!');
      console.log('⏳ Executing schema DDL and seed scripts...');
      await client.query(sqlContent);
      console.log('🎉 SUCCESS: All database tables, indexes, RLS policies, and seed data applied directly to Supabase!');
      appliedDirectly = true;
      await client.end();
    } catch (pgErr) {
      console.warn(`⚠️ Direct PostgreSQL execution notice: ${pgErr.message}`);
    }
  }

  // 2. Try Supabase Management API if Personal Access Token is available
  const accessToken = process.env.SUPABASE_ACCESS_TOKEN || process.env.SUPABASE_MANAGEMENT_TOKEN;
  if (!appliedDirectly && accessToken) {
    console.log('\n🔑 Attempting Supabase Management API execution...');
    try {
      const res = await fetch(`https://api.supabase.com/v1/projects/${proj}/database/query`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ query: sqlContent })
      });
      if (res.ok) {
        console.log('🎉 SUCCESS: Applied schema via Supabase Management API!');
        appliedDirectly = true;
      } else {
        const text = await res.text();
        console.warn(`⚠️ Management API notice (${res.status}): ${text}`);
      }
    } catch (apiErr) {
      console.warn(`⚠️ Management API error: ${apiErr.message}`);
    }
  }

  // 3. Inspect Live Table Availability via Supabase PostgREST
  console.log('\n📊 Checking Live Supabase Table Registrations:');
  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const tables = [
    'stores',
    'products',
    'orders',
    'order_items',
    'customers',
    'sellers',
    'auth_recovery_tokens',
    'customer_addresses',
    'customer_tickets',
    'customer_warranties',
    'customer_wallets',
    'wallet_transactions',
    'customer_reviews'
  ];

  const results = {};
  for (const t of tables) {
    try {
      const { data, error } = await supabase.from(t).select('*').limit(1);
      if (error) {
        results[t] = { status: 'PENDING_MIGRATION', error: error.message };
        console.log(`   ⏳ [${t}]: Pending / Schema Cache (${error.code || 'N/A'})`);
      } else {
        results[t] = { status: 'LIVE', count: data ? data.length : 0 };
        console.log(`   ✅ [${t}]: LIVE & SYNCED IN SUPABASE`);
      }
    } catch (e) {
      results[t] = { status: 'OFFLINE', error: e.message };
      console.log(`   ⚠️ [${t}]: Offline (${e.message})`);
    }
  }

  console.log('\n================================================================');
  if (appliedDirectly) {
    console.log('✅ ALL SUPABASE SCHEMAS HAVE BEEN WRITTEN DIRECTLY!');
  } else {
    console.log('📋 SUPABASE SCHEMA SUMMARY:');
    console.log(`1. Master Schema File: ${sqlPath}`);
    console.log(`2. 1-Click Supabase Dashboard URL:`);
    console.log(`   👉 https://supabase.com/dashboard/project/${proj}/sql/new`);
    console.log('3. Paste the contents of supabase_schema.sql and click "RUN"');
    console.log('4. The backend dual-write engine silently syncs all data to both');
    console.log('   in-memory/disk database and Supabase PostgreSQL in real-time!');
  }
  console.log('================================================================\n');
}

main().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});

