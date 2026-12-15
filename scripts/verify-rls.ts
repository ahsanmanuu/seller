import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SERVICE_ROLE_KEY env vars.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data, error } = await supabase.rpc('verify_rls_hardening');
  if (error) {
    console.error('RLS verification failed:', error.message);
    process.exit(1);
  }

  const missing = Object.entries(data as Record<string, number>)
    .filter(([, cnt]) => cnt === 0)
    .map(([tbl]) => tbl);

  console.log('RLS policy counts per table:', data);
  if (missing.length > 0) {
    console.error('Tables without RLS policies:', missing.join(', '));
    process.exit(1);
  }
  console.log('All public tables have RLS policies enabled.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
