const http = require('http');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const TEST_EMAIL = 'dynamicuser_' + Date.now().toString(36) + '@test.in';
const NEW_PASSWORD = 'DynamicSecurePass2026!';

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

async function testDynamicUser() {
  console.log(`Testing with dynamic brand new email: ${TEST_EMAIL}`);
  const forgotRes = await postJson('/api/seller/auth/forgot-password', { email: TEST_EMAIL });
  const passkey = forgotRes.body.devPasskey;

  await postJson('/api/seller/auth/verify-passkey', { email: TEST_EMAIL, passkey });

  const resetRes = await postJson('/api/seller/auth/reset-password', {
    email: TEST_EMAIL,
    passkey,
    newPassword: NEW_PASSWORD,
    confirmPassword: NEW_PASSWORD
  });

  console.log('Reset response:', resetRes.body);
  if (resetRes.body.supabaseUpdated !== true) {
    throw new Error('Supabase dynamic provision failed');
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const { data, error } = await supabase.auth.signInWithPassword({
    email: TEST_EMAIL,
    password: NEW_PASSWORD
  });

  if (error) {
    throw error;
  }
  console.log('✅ Dynamic user provisioned & logged in successfully in Supabase! UID:', data.user.id);
}

testDynamicUser().catch(console.error);

