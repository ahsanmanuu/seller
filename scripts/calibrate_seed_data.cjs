const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../src/db/productSeedData.ts');
let code = fs.readFileSync(filePath, 'utf8');

// 1. prod_blue_pottery_01: complaintCount: 6 -> 2
code = code.replace(/(id:\s*"prod_blue_pottery_01"[\s\S]*?)complaintCount:\s*6/, '$1complaintCount: 2');

// 2. prod_terracotta_01: complaintCount: 5 -> 3
code = code.replace(/(id:\s*"prod_terracotta_01"[\s\S]*?)complaintCount:\s*5/, '$1complaintCount: 3');

// 3. prod_brass_bell_01: rtoRate: 18.7 -> 14.5
code = code.replace(/(id:\s*"prod_brass_bell_01"[\s\S]*?)rtoRate:\s*18\.7/, '$1rtoRate: 14.5');

// 4. prod_muga_silk_01: isHotSelling: true -> false, isPopular: true -> false
code = code.replace(/(id:\s*"prod_muga_silk_01"[\s\S]*?)isHotSelling:\s*true/, '$1isHotSelling: false');
code = code.replace(/(id:\s*"prod_muga_silk_01"[\s\S]*?)isPopular:\s*true/, '$1isPopular: false');

// 5. prod_sandalwood_01: stockQuantity: 18 -> 4, lowStockThreshold: 4 -> 5, isPopular: true -> false
code = code.replace(/(id:\s*"prod_sandalwood_01"[\s\S]*?)stockQuantity:\s*18/, '$1stockQuantity: 4');
code = code.replace(/(id:\s*"prod_sandalwood_01"[\s\S]*?)lowStockThreshold:\s*4/, '$1lowStockThreshold: 5');
code = code.replace(/(id:\s*"prod_sandalwood_01"[\s\S]*?)isPopular:\s*true/, '$1isPopular: false');

// 6. Turn off isPopular for other items
const nonPopularIds = [
  'prod_dhokra_01',
  'prod_nilavilakku_01',
  'prod_walnut_box_01',
  'prod_bidriware_01',
  'prod_copper_urn_01',
  'prod_bamboo_lamp_01',
  'prod_mirrorwork_01'
];

nonPopularIds.forEach(id => {
  const reg = new RegExp('(id:\\s*"' + id + '"[\\s\\S]*?)isPopular:\\s*true');
  code = code.replace(reg, '$1isPopular: false');
});

fs.writeFileSync(filePath, code, 'utf8');
console.log('Successfully calibrated src/db/productSeedData.ts');

