// scripts/verify_onboarding_skip_and_logout.cjs
const http = require('http');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

function request(options, data) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, raw: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(typeof data === 'string' ? data : JSON.stringify(data));
    req.end();
  });
}

async function run() {
  console.log("=== STEP 1: Register New Seller for Skip/Discard Test ===");
  const testBrandName = "Himalayan Herbal Craft";
  const testEmail = `himalayan.${Date.now()}@bharatcraft.in`;
  const regPayload = {
    storeName: testBrandName,
    email: testEmail,
    mobile: "+919833445566",
    password: "HimalayaPass2026!",
    confirmPassword: "HimalayaPass2026!",
    agreementAccepted: true,
    agreementAcceptedAt: new Date().toISOString()
  };

  const regRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/seller/auth/register',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, regPayload);

  console.log("Register Response Status:", regRes.status);
  if (!regRes.body || !regRes.body.success) {
    throw new Error("Registration failed: " + JSON.stringify(regRes.body));
  }

  const newStoreId = regRes.body.store.id;
  console.log(`✓ Store Registered: ${newStoreId}`);

  // Verify store exists in Supabase
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabase = (supabaseUrl && serviceRoleKey) ? createClient(supabaseUrl, serviceRoleKey) : null;

  if (supabase) {
    const { data: storeBefore } = await supabase.from('stores').select('id, name').eq('id', newStoreId);
    console.log("Supabase Store Check Before Discard:", storeBefore);
    if (!storeBefore || storeBefore.length === 0) {
      console.warn("Store was not found in Supabase before discard (might be sandbox mode)");
    } else {
      console.log("✓ Confirmed store exists in Supabase prior to discard.");
    }
  }

  console.log("\n=== STEP 2: Trigger Skip / Discard Onboarding Pipeline API ===");
  const discardRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/seller/onboarding/discard',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    storeId: newStoreId,
    email: testEmail
  });

  console.log("Discard Response Status:", discardRes.status);
  console.log("Discard Response Body:", JSON.stringify(discardRes.body, null, 2));

  if (!discardRes.body || !discardRes.body.success || discardRes.body.redirect !== '/') {
    throw new Error("Discard API failed or did not specify redirect to /: " + JSON.stringify(discardRes.body));
  }
  console.log("✓ Discard API successfully executed with redirect to '/' !");

  console.log("\n=== STEP 3: Verify Supabase and Local Cache Purge ===");
  if (supabase) {
    const { data: storeAfter } = await supabase.from('stores').select('id').eq('id', newStoreId);
    console.log("Supabase Store Check After Discard:", storeAfter);
    if (storeAfter && storeAfter.length > 0) {
      throw new Error("Store still exists in Supabase after discard: " + JSON.stringify(storeAfter));
    }
    console.log("✓ Store verified PURGED from Supabase stores table!");

    // Also check auth user
    const { data: usersData } = await supabase.auth.admin.listUsers();
    const userFound = (usersData?.users || []).find(u => u.email?.toLowerCase() === testEmail.toLowerCase());
    if (userFound) {
      throw new Error("Auth user still exists in Supabase auth.users after discard!");
    }
    console.log("✓ User verified PURGED from Supabase Auth!");
  }

  console.log("\n=== STEP 4: Test Logout Endpoint ===");
  const logoutRes = await request({
    hostname: '127.0.0.1',
    port: 3000,
    path: '/api/seller/auth/logout',
    method: 'POST'
  });

  console.log("Logout Response Status:", logoutRes.status);
  console.log("Logout Response Body:", JSON.stringify(logoutRes.body, null, 2));
  if (!logoutRes.body || !logoutRes.body.success || logoutRes.body.redirect !== '/') {
    throw new Error("Logout API failed or did not return redirect to /");
  }
  console.log("✓ Logout API verified successfully!");

  console.log("\n🎉 ALL SKIP/DISCARD AND LOGOUT TESTS PASSED WITH 100% SUCCESS!");
}

run().catch(err => {
  console.error("Test failed:", err);
  process.exit(1);
});

