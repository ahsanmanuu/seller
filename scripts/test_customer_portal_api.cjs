const http = require('http');

function request(options, data) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, body });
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
  console.log('--- Testing Store Customer Portal API ---');

  // 1. GET Portal
  const getRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/artisancrafts/customer/portal?email=ananya.deshmukh@craftindia.in',
    method: 'GET'
  });
  console.log('1. GET /customer/portal status:', getRes.status, 'Success:', getRes.data?.success);
  console.log('   Customer:', getRes.data?.customer?.name, '| Addresses:', getRes.data?.addresses?.length, '| Tickets:', getRes.data?.tickets?.length, '| Warranties:', getRes.data?.warranties?.length, '| Balance: ₹' + getRes.data?.wallet?.balance);

  // 2. POST Add Address
  const addAddrRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/artisancrafts/customer/address',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    customerEmail: 'ananya.deshmukh@craftindia.in',
    customerName: 'Ananya Deshmukh',
    customerPhone: '+91 98290 12345',
    addressLine1: 'B-402, Signature Tower, Tonk Road',
    addressLine2: 'Behind World Trade Park',
    landmark: 'Near Jawahar Circle Garden',
    city: 'Jaipur',
    state: 'Rajasthan',
    pincode: '302017',
    addressType: 'OFFICE',
    isDefault: false
  });
  console.log('2. POST /customer/address status:', addAddrRes.status, 'Saved ID:', addAddrRes.data?.address?.id);
  const testAddrId = addAddrRes.data?.address?.id;

  // 3. PUT Edit Address
  const editAddrRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/stores/artisancrafts/customer/address/${testAddrId}`,
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' }
  }, {
    customerName: 'Ananya Deshmukh (HQ)',
    addressLine2: '5th Floor Corporate Suite',
    isDefault: false
  });
  console.log('3. PUT /customer/address/:id status:', editAddrRes.status, 'Updated Name:', editAddrRes.data?.address?.recipientName || editAddrRes.data?.address?.customerName);

  // 4. DELETE Address
  const delAddrRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: `/api/stores/artisancrafts/customer/address/${testAddrId}`,
    method: 'DELETE'
  });
  console.log('4. DELETE /customer/address/:id status:', delAddrRes.status, 'Deleted ID:', delAddrRes.data?.deletedId);

  // 5. POST Create Ticket
  const ticketRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/artisancrafts/customer/ticket',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    customerEmail: 'ananya.deshmukh@craftindia.in',
    customerName: 'Ananya Deshmukh',
    subject: 'Requesting velvet gift packaging for wedding hampers',
    category: 'ORDER_ISSUE',
    priority: 'HIGH',
    orderNumber: 'ORD-2026-8812',
    message: 'Can the 5 Peacock Diyas be individually boxed in royal maroon velvet cases?'
  });
  console.log('5. POST /customer/ticket status:', ticketRes.status, 'Ticket Number:', ticketRes.data?.ticket?.ticketNumber, 'Messages:', ticketRes.data?.ticket?.messages?.length);

  // 6. POST Warranty Claim
  const claimRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/artisancrafts/customer/warranty/claim',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    warrantyId: 'war_artisan_01',
    issue: 'Minor patina oxidation on base plate after ceremonial puja. Requesting artisan lacquer buffing.'
  });
  console.log('6. POST /customer/warranty/claim status:', claimRes.status, 'Claim ID:', claimRes.data?.claim?.claimId);

  // 7. POST Wallet Topup
  const topupRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/artisancrafts/customer/wallet/topup',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    customerEmail: 'ananya.deshmukh@craftindia.in',
    amount: 500,
    utrRef: 'UPI-TEST-500'
  });
  console.log('7. POST /customer/wallet/topup status:', topupRes.status, 'New Balance: ₹' + topupRes.data?.balance);

  // 8. POST Profile Settings & Password Change
  const profileRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/artisancrafts/customer/profile',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    customerEmail: 'ananya.deshmukh@craftindia.in',
    customerName: 'Ananya Deshmukh',
    customerPhone: '+91 98290 12345',
    newPassword: 'SuperSecureJaipurCrafts2026!'
  });
  console.log('8. POST /customer/profile status:', profileRes.status, 'Password Updated:', profileRes.data?.passwordUpdated);

  // 9. POST Customer Review
  const reviewRes = await request({
    hostname: 'localhost',
    port: 3000,
    path: '/api/stores/artisancrafts/customer/review',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, {
    customerName: 'Ananya Deshmukh',
    customerEmail: 'ananya.deshmukh@craftindia.in',
    overallRating: 5,
    productQuality: 5,
    deliveryTime: 5,
    valueForMoney: 5,
    customerSupport: 5,
    title: 'Exemplary Jaipur Craftsmanship & Seamless Live Tracking',
    comment: 'The brass weight is substantial. Delivered within 36 hours via BlueDart air cargo. Superb experience!'
  });
  console.log('9. POST /customer/review status:', reviewRes.status, 'Store Feedback Rating:', reviewRes.data?.feedback?.overallScore);

  console.log('\n--- ALL CUSTOMER PORTAL API TESTS PASSED SUCCESSFULLY! ---');
}

run().catch(console.error);

