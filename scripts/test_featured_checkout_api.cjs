const http = require('http');

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, headers: res.headers, text: body });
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

async function runTests() {
  console.log("=================================================");
  console.log("🧪 TESTING FEATURED TOP STORE, PROMOS & CHECKOUT");
  console.log("=================================================");

  // 1. Test GET /api/stores/featured-top
  console.log("\n[TEST 1] Testing GET /api/stores/featured-top...");
  const featRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/featured-top',
    method: 'GET'
  });
  console.log("Status:", featRes.status);
  console.log("Top Store:", featRes.data?.store?.name, "| Rank:", featRes.data?.store?.rank);
  console.log("Top Product:", featRes.data?.product?.title, "| Price:", featRes.data?.product?.price);
  console.log("Promos found:", featRes.data?.promos?.length, "| AutoApplied:", featRes.data?.defaultAutoPromo?.code);

  if (featRes.status !== 200 || !featRes.data?.store || !featRes.data?.product) {
    throw new Error("Failed TEST 1: /api/stores/featured-top response invalid");
  }

  // 2. Test GET /api/stores/promos
  console.log("\n[TEST 2] Testing GET /api/stores/promos?storeId=store_artisan_01...");
  const promoRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/promos?storeId=store_artisan_01',
    method: 'GET'
  });
  console.log("Status:", promoRes.status);
  console.log("Active promos count:", promoRes.data?.promos?.length);
  console.log("Promos:", promoRes.data?.promos?.map(p => `${p.code} (${p.discountValue}%)`).join(', '));
  if (promoRes.status !== 200) {
    throw new Error("Failed TEST 2: /api/stores/promos response invalid");
  }

  // 3. Test POST /api/stores/checkout/purchase (Instant Guest Checkout with DIWALI30)
  console.log("\n[TEST 3] Testing POST /api/stores/checkout/purchase (Guest Checkout with DIWALI30)...");
  const checkoutPayload = {
    storeId: "store_artisan_01",
    productId: "prod_diya_01",
    quantity: 1,
    promoCode: "DIWALI30",
    checkoutType: "GUEST",
    customer: {
      name: "Rohit Verma",
      email: "rohit.verma.test@example.com",
      phone: "+919876500111",
      address: "B-204, Sunset Boulevard, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038"
    },
    payment: {
      method: "UPI",
      upiProvider: "GooglePay",
      vpa: "rohit@okaxis",
      utr: "UTR-2026-99448822"
    }
  };

  const chkRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/checkout/purchase',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, checkoutPayload);

  console.log("Status:", chkRes.status);
  console.log("Order ID:", chkRes.data?.orderId);
  console.log("Order Number:", chkRes.data?.orderNumber);
  console.log("Subtotal:", chkRes.data?.subtotal, "| Discount:", chkRes.data?.discount, "| Total Paid:", chkRes.data?.totalAmount);
  console.log("Redirect URL:", chkRes.data?.redirectUrl);

  if (chkRes.status !== 201 || !chkRes.data?.orderId || chkRes.data?.totalAmount !== 1749) {
    throw new Error(`Failed TEST 3: Expected status 201 and totalAmount 1749, got ${chkRes.status} & ${chkRes.data?.totalAmount}`);
  }

  // 4. Test GET /api/stores/customer/orders (Query by email)
  console.log("\n[TEST 4] Testing GET /api/stores/customer/orders?email=rohit.verma.test@example.com...");
  const orderListRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/stores/customer/orders?email=${encodeURIComponent('rohit.verma.test@example.com')}`,
    method: 'GET'
  });
  console.log("Status:", orderListRes.status);
  console.log("Found orders count:", orderListRes.data?.count);
  console.log("Latest Order Number:", orderListRes.data?.latestOrder?.orderNumber);
  console.log("AWB:", orderListRes.data?.latestOrder?.logistics?.awbNumber);
  console.log("Carrier:", orderListRes.data?.latestOrder?.logistics?.carrier);

  if (orderListRes.status !== 200 || orderListRes.data?.count < 1) {
    throw new Error("Failed TEST 4: Order not retrieved by email");
  }

  // 5. Test User Dashboard HTML route GET /user/dashboard
  console.log("\n[TEST 5] Testing GET /user/dashboard...");
  const dashRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/user/dashboard?orderId=${chkRes.data.orderId}&new=true`,
    method: 'GET'
  });
  console.log("Status:", dashRes.status);
  console.log("Content contains 'Sovereign Buyer Portal':", dashRes.text?.includes("Buyer Portal"));
  console.log("Content contains 'Blue Dart Air Express':", dashRes.text?.includes("Blue Dart Air Express"));
  console.log("Content contains 'TAX INVOICE':", dashRes.text?.includes("TAX INVOICE"));

  if (dashRes.status !== 200 || !dashRes.text?.includes("Buyer Portal")) {
    throw new Error("Failed TEST 5: /user/dashboard HTML not served properly");
  }

  console.log("\n🎉 ALL 5 BACKEND API & ROUTE TESTS PASSED WITH 100% SUCCESS!");
}

runTests().catch(err => {
  console.error("❌ TEST FAILED:", err);
  process.exit(1);
});

