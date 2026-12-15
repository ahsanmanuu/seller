const http = require('http');

function post(urlPath, payload) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payload);
    const req = http.request({
      hostname: 'localhost',
      port: 3000,
      path: urlPath,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    }, res => {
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
    req.write(data);
    req.end();
  });
}

async function run() {
  console.log('--- TEST 1: LOGIN ---');
  const loginRes = await post('/api/buyer/auth/login', {
    email: 'ananya.deshmukh@craftindia.in',
    password: 'password123'
  });
  console.log('Login result:', loginRes.status, JSON.stringify(loginRes.data, null, 2));

  console.log('\n--- TEST 2: REGISTER NEW BUYER ---');
  const regEmail = `test.buyer.${Date.now()}@example.com`;
  const regRes = await post('/api/buyer/auth/register', {
    name: 'Kabir Mehta',
    email: regEmail,
    phone: '+91 98111 88990',
    password: 'securePass123',
    address: {
      addressLine1: 'Villa 12, Palm Meadows',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560066',
      country: 'India'
    }
  });
  console.log('Register result:', regRes.status, JSON.stringify(regRes.data, null, 2));
}

run().catch(console.error);

