const https = require('https');
require('dotenv').config();

const projectId = process.env.SUPABASE_PROJECT_ID;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('Project ID:', projectId);
console.log('Testing Management API with secret key...');

// Let's test https://api.supabase.com/v1/projects/{ref}/database/query or sql query
const sql = `
create table if not exists public.sellers (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  store_id text references public.stores(id) on delete cascade,
  email text not null unique,
  phone text not null,
  full_name text not null,
  store_name text,
  role text default 'SELLER' not null,
  agreement_accepted boolean default true not null,
  agreement_accepted_at timestamp with time zone default timezone('utc'::text, now()) not null,
  onboarding_status text default 'IN_PROGRESS' not null,
  onboarding_step integer default 1 not null,
  theme_id text default 'royal-jaipur',
  upi_id text,
  gstin text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.auth_recovery_tokens (
  id uuid primary key default uuid_generate_v4(),
  email text not null,
  token text not null unique,
  passkey_code varchar(6) not null,
  expires_at timestamp with time zone not null,
  used boolean default false not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
`;

const body = JSON.stringify({ query: sql });

const req = https.request(
  {
    hostname: 'api.supabase.com',
    port: 443,
    path: `/v1/projects/${projectId}/database/query`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${serviceKey}`,
      'Content-Length': Buffer.byteLength(body)
    }
  },
  (res) => {
    let raw = '';
    res.on('data', c => raw += c);
    res.on('end', () => {
      console.log('Status code:', res.statusCode);
      console.log('Response body:', raw);
    });
  }
);

req.on('error', (err) => console.error('Request error:', err));
req.write(body);
req.end();
