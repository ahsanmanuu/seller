const http = require('http');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const TEST_EMAIL = 'priya@artisancrafts.in';
const NEW_PASSWORD = 'LiveRealtimePassword2026!';

function postJson(path, payload) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payload);
    const req = http.request(
      {
        hostname: 'localhost',
        port: 3000,
        path: path,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data)
        }
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            resolve({ statusCode: res.statusCode, body: JSON.parse(body) });
          } catch (e) {
            resolve({ statusCode: res.statusCode, raw: body });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function runRealtimeSupabaseResetVerification() {
  console.log('======================================================================');
  console.log('🧪 Verifying Realtime Supabase Password Sync on Email Recovery');
  console.log('======================================================================');
  console.log(`Target Email: ${TEST_EMAIL}`);
  console.log(`New Target Password: ${NEW_PASSWORD}`);

  // Step 1: Initiate Forgot Password
  console.log('\n[Step 1] Calling POST /api/seller/auth/forgot-password...');
  const forgotRes = await postJson('/api/seller/auth/forgot-password', {
    email: TEST_EMAIL
  });
  console.log('Forgot response status:', forgotRes.statusCode);
  console.log('Forgot response body:', forgotRes.body);

  if (!forgotRes.body || !forgotRes.body.success) {
    throw new Error('Forgot password request failed: ' + JSON.stringify(forgotRes.body));
  }

  const passkey = forgotRes.body.devPasskey;
  console.log(`Extracted 6-digit recovery passkey: ${passkey}`);

  // Step 2: Verify Passkey
  console.log('\n[Step 2] Calling POST /api/seller/auth/verify-passkey...');
  const verifyRes = await postJson('/api/seller/auth/verify-passkey', {
    email: TEST_EMAIL,
    passkey: passkey
  });
  console.log('Verify passkey response status:', verifyRes.statusCode);
  console.log('Verify passkey response body:', verifyRes.body);

  if (!verifyRes.body || !verifyRes.body.success) {
    throw new Error('Passkey verification failed: ' + JSON.stringify(verifyRes.body));
  }

  // Step 3: Reset Password (triggering realtime Supabase sync)
  console.log('\n[Step 3] Calling POST /api/seller/auth/reset-password...');
  const resetStartTime = Date.now();
  const resetRes = await postJson('/api/seller/auth/reset-password', {
    email: TEST_EMAIL,
    passkey: passkey,
    newPassword: NEW_PASSWORD,
    confirmPassword: NEW_PASSWORD
  });
  const resetDuration = Date.now() - resetStartTime;
  console.log(`Reset password completed in ${resetDuration}ms`);
  console.log('Reset response status:', resetRes.statusCode);
  console.log('Reset response body:', resetRes.body);

  if (!resetRes.body || !resetRes.body.success) {
    throw new Error('Reset password request failed: ' + JSON.stringify(resetRes.body));
  }

  if (resetRes.body.supabaseUpdated !== true) {
    throw new Error('Supabase realtime sync failed: supabaseUpdated flag is not true!');
  }
  console.log('✅ Endpoint confirmed: supabaseUpdated === true');

  // Step 4: Verify directly against live Supabase Auth API
  console.log('\n[Step 4] Live Testing Supabase Auth signInWithPassword...');
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const authStartTime = Date.now();
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: TEST_EMAIL,
    password: NEW_PASSWORD
  });
  const authDuration = Date.now() - authStartTime;

  if (authError) {
    console.error('❌ Supabase signInWithPassword failed:', authError.message);
    throw authError;
  }

  console.log(`✅ Supabase Auth verified in ${authDuration}ms!`);
  console.log(`   User UID: ${authData.user.id}`);
  console.log(`   Email: ${authData.user.email}`);
  console.log(`   Session Token Generated: ${Boolean(authData.session?.access_token)}`);
  console.log(`   Access Token Prefix: ${authData.session?.access_token.substring(0, 25)}...`);

  console.log('\n======================================================================');
  console.log('🎉 SUCCESS: Supabase password was updated in REALTIME and verified!');
  console.log('======================================================================');
}

runRealtimeSupabaseResetVerification().catch((err) => {
  console.error('\n❌ Verification Failed:', err);
  process.exit(1);
});

