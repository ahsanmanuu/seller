const { Client } = require('pg');
require('dotenv').config();

const proj = process.env.SUPABASE_PROJECT_ID || 'mypbvymvbtbzqwjlytcn';
const host = 'aws-0-ap-southeast-1.pooler.supabase.com';
const port = 6543;
const user = `postgres.${proj}`;
const database = 'postgres';

// Passwords come only from the environment — never hard-code secrets here.
const candidates = [
  process.env.SUPABASE_JWT_SECRET,
  process.env.SUPABASE_SECRET_KEY,
  process.env.DATABASE_PASSWORD,
].filter(Boolean);

async function tryConnect() {
  for (const pwd of candidates) {
    if (!pwd) continue;
    console.log(`Trying password: ${pwd.slice(0, 8)}... (len ${pwd.length})`);
    const client = new Client({
      host,
      port,
      user,
      password: pwd,
      database,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 5000
    });
    try {
      await client.connect();
      console.log(`\n🎉 SUCCESS! Connected to Supabase PostgreSQL with password: ${pwd}`);
      const res = await client.query('SELECT NOW()');
      console.log('Query result:', res.rows[0]);
      await client.end();
      return pwd;
    } catch (e) {
      console.log(`Failed: ${e.message}`);
    }
  }
  console.log('None of the candidates matched.');
  return null;
}

tryConnect();

