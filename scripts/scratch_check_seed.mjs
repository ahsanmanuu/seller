import { artisanStoreProductsSeed } from '../src/db/productSeedData.js';
console.log('Seeded products count:', artisanStoreProductsSeed.length);
artisanStoreProductsSeed.forEach(p => {
  console.log(p.id, p.stockQuantity, p.lowStockThreshold, p.status, p.title.substring(0, 30));
});

