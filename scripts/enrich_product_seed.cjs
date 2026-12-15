const fs = require('fs');
let content = fs.readFileSync('src/db/productSeedData.ts', 'utf8');

// Check if burnRatePerDay is already present
if (!content.includes('burnRatePerDay:')) {
  // Add defaults to each product
  content = content.replace(/(inventoryTurnoverDays:\s*\d+,)/g, `$1\n    burnRatePerDay: 1.4,\n    daysOfStockRemaining: 14,\n    suggestedReorderQuantity: 25,\n    supplierInfo: { name: "Artisan Craft Guild", leadTimeDays: 4, minOrderQty: 10, contactPhone: "+919829012345" },`);
  // Now fine-tune the 3 low-stock products
  content = content.replace(/(id:\s*"prod_tanjore_01"[\s\S]*?burnRatePerDay:\s*)1\.4/g, '$10.8');
  content = content.replace(/(id:\s*"prod_tanjore_01"[\s\S]*?daysOfStockRemaining:\s*)14/g, '$12');
  content = content.replace(/(id:\s*"prod_muga_silk_01"[\s\S]*?burnRatePerDay:\s*)1\.4/g, '$11.2');
  content = content.replace(/(id:\s*"prod_muga_silk_01"[\s\S]*?daysOfStockRemaining:\s*)14/g, '$12');
  content = content.replace(/(id:\s*"prod_sandalwood_01"[\s\S]*?burnRatePerDay:\s*)1\.4/g, '$11.0');
  content = content.replace(/(id:\s*"prod_sandalwood_01"[\s\S]*?daysOfStockRemaining:\s*)14/g, '$14');
  
  fs.writeFileSync('src/db/productSeedData.ts', content, 'utf8');
  console.log('Successfully enriched productSeedData.ts with burn rate, stock days, and supplier info!');
} else {
  console.log('productSeedData.ts already has burnRatePerDay');
}

