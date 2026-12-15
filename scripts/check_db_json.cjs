const fs = require('fs');
const db = JSON.parse(fs.readFileSync('data/db.json', 'utf8'));
console.log('Orders in db.json:', db.orders ? db.orders.length : 0);
const cancelled = (db.orders || []).filter(o => o.orderStatus === 'CANCELLED');
console.log('Cancelled in db.json:', cancelled.length);

