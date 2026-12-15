import { db } from '../src/db/database.js';
db.seedOrdersFleet();
db.save();
console.log('Saved to db.json. Cancelled count:', db.orders.filter(o => o.orderStatus === 'CANCELLED').length);
console.log('Total orders:', db.orders.length);

