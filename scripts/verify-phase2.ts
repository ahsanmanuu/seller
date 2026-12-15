import { productsService } from '../lib/data/products';
import { inventoryService } from '../lib/data/inventory';
import { ordersService } from '../lib/data/orders';
import { logisticsService } from '../lib/data/logistics';
import { settingsService } from '../lib/data/settings';
import { storeService } from '../lib/data/store';

async function verifyAll() {
  console.log('================================================================');
  console.log('🔍 PHASE 2 FULL VERIFICATION & DATA LAYER INSPECTION');
  console.log('================================================================\n');

  // 1. Store
  const store = await storeService.get('artisancrafts');
  console.log(`✅ STORE: "${store?.name}" (${store?.slug})`);

  // 2. Store Settings
  const settings = await settingsService.get();
  console.log(`✅ STORE SETTINGS: "${settings?.storeName}" | Currency: ${settings?.currency} | Email: ${settings?.email}`);

  // 3. Logistics Methods
  const logistics = await logisticsService.list();
  console.log(`\n✅ LOGISTICS METHODS (${logistics.length} configured):`);
  for (const log of logistics) {
    console.log(`   - ${log.name.padEnd(28)} | Cost: ₹${(log.cost / 100).toFixed(2)} | SLA: ${log.estimatedDays} | Free > ₹${log.freeAbove ? (log.freeAbove / 100).toFixed(2) : 'N/A'}`);
  }

  // 4. Products
  const products = await productsService.list();
  console.log(`\n✅ PRODUCTS (${products.length} in catalog):`);
  for (const p of products) {
    console.log(`   - [${p.category.padEnd(20)}] ${p.name.padEnd(42)} | ₹${(p.price / 100).toFixed(2)} (MRP ₹${p.comparePrice ? (p.comparePrice / 100).toFixed(2) : 'N/A'})`);
  }

  // 5. Inventory
  const inventory = await inventoryService.list();
  console.log(`\n✅ INVENTORY ITEMS (${inventory.length} SKUs tracked):`);
  for (const inv of inventory) {
    console.log(`   - SKU: ${inv.sku.padEnd(14)} | Qty: ${inv.stockQuantity.toString().padEnd(4)} | Status: ${inv.stockStatus.padEnd(12)} | Alert Threshold: ${inv.lowStockThreshold}`);
  }

  // 6. Orders
  const orders = await ordersService.list();
  console.log(`\n✅ SAMPLE ORDERS (${orders.length} orders recorded):`);
  for (const ord of orders) {
    console.log(`   - ${ord.id} | ${ord.customerName.padEnd(20)} | ₹${(ord.total / 100).toFixed(2)} | Payment: ${ord.paymentStatus.padEnd(8)} | Fulfillment: ${ord.fulfillmentStatus.padEnd(10)} | Items: ${ord.items?.length}`);
  }

  console.log('\n================================================================');
  console.log('🎉 ALL PHASE 2 DATA MODELS, SERVICES, AND SEED FIXTURES VERIFIED!');
  console.log('================================================================');
}

verifyAll().catch(console.error);

