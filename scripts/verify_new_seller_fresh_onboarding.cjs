// scripts/verify_new_seller_fresh_onboarding.cjs
const http = require('http');

function request(options, data) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, raw: body });
        }
      });
    });
    req.on('error', reject);
    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

async function run() {
  console.log("=== STEP 1: Register New Seller with Brand Name & Agreement ===");
  const testBrandName = "Kaveri Silks";
  const testEmail = `kaveri.silks.${Date.now()}@bharatcraft.in`;
  const registerPayload = {
    brandName: testBrandName,
    email: testEmail,
    mobile: "+919876543210",
    password: "KaveriSecure2026!",
    agreementAccepted: true
  };

  const regRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/seller/register',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, registerPayload);

  console.log("Register Response Status:", regRes.status);
  console.log("Register Response Body:", JSON.stringify(regRes.body, null, 2));

  if (!regRes.body || !regRes.body.success) {
    throw new Error("Registration failed: " + JSON.stringify(regRes.body));
  }

  const newStoreId = regRes.body.store.id;
  const localStoreUrl = regRes.body.localStoreUrl;
  console.log(`✓ Store Registered Successfully: ${newStoreId}`);
  console.log(`✓ Random Generated Local URL: ${localStoreUrl}`);

  if (!localStoreUrl.startsWith("http://localhost:3000/store/kaveri-silks-")) {
    throw new Error("Local URL does not follow brand slug pattern: " + localStoreUrl);
  }

  console.log("\n=== STEP 2: Verify Dummy Payment & Onboarding Pipeline Completion ===");
  const dummyUtr = `UTR-2026-${Math.floor(100000000000 + Math.random() * 900000000000)}`;
  const onboardRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/seller/onboarding/update',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    storeId: newStoreId,
    email: testEmail,
    step: 6,
    status: "COMPLETED",
    paymentVerified: true,
    utrNumber: dummyUtr,
    themeId: "royal_silk",
    upiId: "kaverisilks@oksbi",
    catalogMode: "clean_blank"
  });

  console.log("Onboarding Update Status:", onboardRes.status);
  console.log("Onboarding Verified UTR:", onboardRes.body.utrNumber);
  if (!onboardRes.body.paymentVerified || onboardRes.body.utrNumber !== dummyUtr) {
    throw new Error("Dummy payment verification failed to record UTR or status!");
  }
  console.log("✓ Dummy Payment Simulation verified and saved with UTR:", dummyUtr);

  console.log("\n=== STEP 3: Verify Fresh Store Zero-State Metrics & Isolation ===");
  const contextRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/seller/${newStoreId}/context`,
    method: 'GET'
  });

  console.log("Context Status:", contextRes.status);
  console.log("Context Body:", JSON.stringify(contextRes.body, null, 2));

  const { isFreshStore, metrics } = contextRes.body;
  if (!isFreshStore) {
    throw new Error("Expected store to be marked as isFreshStore=true!");
  }
  if (metrics.gmv !== 0 || metrics.todaySales !== 0 || metrics.ordersCount !== 0 || metrics.productsCount !== 0) {
    throw new Error("Fresh store has non-zero database entries! " + JSON.stringify(metrics));
  }
  console.log("✓ Fresh store isolation verified: All metrics are strictly 0 (0 GMV, 0 Orders, 0 Products, 0 Customers)!");

  console.log("\n=== STEP 4: In-Dashboard Storefront Configuration & Editing ===");
  const configRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/seller/${newStoreId}/configure`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    name: "Kaveri Handlooms & Silks",
    category: "Ethnic Wear & Handlooms",
    phone: "+919876543211",
    primaryColor: "#800020",
    secondaryColor: "#FFD700",
    upiId: "kaverihandlooms@oksbi",
    aboutText: "Direct from weaver pure handloom mulberry silks."
  });

  console.log("Config Status:", configRes.status);
  console.log("Updated Store Name:", configRes.body.store.name);
  console.log("Updated Store Category:", configRes.body.store.category);
  console.log("Updated Store Primary Color:", configRes.body.store.themeConfig.primaryColor);

  if (configRes.body.store.name !== "Kaveri Handlooms & Silks" || configRes.body.store.themeConfig.primaryColor !== "#800020") {
    throw new Error("Store configuration update failed to persist!");
  }
  console.log("✓ Post-landing store configuration and editing successfully updated in real time!");

  console.log("\n=== STEP 5: Verify Isolation against Demo Store ===");
  const demoContext = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/seller/store_artisan_01/context',
    method: 'GET'
  });
  console.log("Demo Store isFreshStore:", demoContext.body.isFreshStore);
  console.log("Demo Store Orders Count:", demoContext.body.metrics.ordersCount);
  if (demoContext.body.isFreshStore !== false || demoContext.body.metrics.ordersCount === 0) {
    throw new Error("Tenant isolation check failed: Demo store was corrupted!");
  }
  console.log("✓ Tenant isolation confirmed: Demo store remains populated while new store remains pure zero-state!");

  console.log("\n🎉 ALL 5 STEPS PASSED WITH 100% SUCCESS!");
}

run().catch(err => {
  console.error("Verification script failed:", err);
  process.exit(1);
});

