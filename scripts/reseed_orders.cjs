const { db } = require('./dist/db/database.js');
db.seedOrdersFleet();
db.save();
console.log('Seeded orders fleet with cancelled orders. Total orders:', db.orders.length);
const cancelled = db.orders.filter(o => o.orderStatus === 'CANCELLED');
console.log('Cancelled count:', cancelled.length);
cancelled.forEach(o => console.log(' - ' + o.orderNumber + ': ' + o.cancellationDetails?.reason + ' (₹' + o.totalAmount + ')'));

