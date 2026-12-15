import fs from 'fs';
import path from 'path';

const filePath = path.join(process.cwd(), 'src', 'routes', 'storeRoutes.ts');
let code = fs.readFileSync(filePath, 'utf8');

// Extract the rankings and analytics routes
const targetBlock = `// GET /api/stores/rankings - Sovereign Leaderboard with full telemetry
storeRouter.get(["/rankings", "/stores/rankings"], (req, res) => {
  const { category, sort } = req.query;

  let ranked = db.stores.map(s => {
    db.enrichStoreMetadata(s);
    return {
      id: s.id,
      name: s.name,
      slug: s.slug,
      category: s.category || s.categorySlug || 'general',
      categorySlug: s.categorySlug || s.category || 'general',
      categoryDisplayName: s.categoryDisplayName || s.category || 'D2C Merchant',
      customDomain: s.customDomain,
      storeSince: s.storeSince || 'Oct 2021',
      isActive: s.isActive !== false,
      status: s.status,
      owner: s.owner ? { name: s.owner.name, businessType: s.owner.businessType } : undefined,
      address: s.address ? { city: s.address.city, state: s.address.state } : undefined,
      feedback: s.feedback,
      stats: s.stats,
      isTrending: s.isTrending || false,
      isPopular: s.isPopular || false
    };
  });

  if (category && category !== 'all') {
    ranked = ranked.filter(s => s.categorySlug === category || s.category === category);
  }

  // Sort logic
  if (sort === 'rating') {
    ranked.sort((a, b) => (b.feedback?.overallScore || 0) - (a.feedback?.overallScore || 0));
  } else if (sort === 'sales') {
    ranked.sort((a, b) => (b.stats?.totalRevenue || 0) - (a.stats?.totalRevenue || 0));
  } else if (sort === 'growth') {
    ranked.sort((a, b) => (b.stats?.revenueGrowthPercent || 0) - (a.stats?.revenueGrowthPercent || 0));
  } else if (sort === 'delivery') {
    ranked.sort((a, b) => parseFloat(a.feedback?.avgDeliveryDays || '99') - parseFloat(b.feedback?.avgDeliveryDays || '99'));
  } else if (sort === 'popular') {
    ranked.sort((a, b) => (b.stats?.popularityScore || 0) - (a.stats?.popularityScore || 0));
  } else {
    // Default rank by rankingPosition
    ranked.sort((a, b) => (a.stats?.rankingPosition || 99) - (b.stats?.rankingPosition || 99));
  }

  res.json({
    success: true,
    count: ranked.length,
    rankings: ranked,
    timestamp: new Date().toISOString()
  });
});

// GET /api/stores/:id/analytics - Detailed Store Analytics & Interactive Chart Telemetry
storeRouter.get(["/:id/analytics", "/stores/:id/analytics"], (req, res) => {
  const store = db.stores.find(s => s.id === req.params.id || s.slug === req.params.id);
  if (!store) {
    return res.status(404).json({ error: "Store not found" });
  }

  db.enrichStoreMetadata(store);

  const months = ["Nov 25", "Dec 25", "Jan 26", "Feb 26", "Mar 26", "Apr 26", "May 26", "Jun 26", "Jul 26", "Aug 26", "Sep 26", "Oct 26"];
  const sales = store.stats?.monthlySales || [280000, 310000, 340000, 390000, 420000, 450000, 410000, 470000, 520000, 560000, 610000, 680000];
  const orders = store.stats?.monthlyOrders || [95, 105, 115, 130, 140, 150, 135, 160, 175, 190, 205, 230];

  res.json({
    success: true,
    store: {
      id: store.id,
      name: store.name,
      slug: store.slug,
      category: store.category,
      categoryDisplayName: store.categoryDisplayName,
      customDomain: store.customDomain,
      storeSince: store.storeSince,
      status: store.status,
      isActive: store.isActive !== false,
      owner: store.owner,
      address: store.address,
      feedback: store.feedback,
      stats: store.stats,
      charts: {
        labels: months,
        salesSeries: sales,
        ordersSeries: orders
      }
    },
    timestamp: new Date().toISOString()
  });
});`;

// Remove targetBlock from end
if (code.includes(targetBlock)) {
  code = code.replace(targetBlock, '');
  console.log('✓ Removed block from end of file');
} else {
  console.error('Target block not found in storeRoutes.ts');
}

// Insert before `// CONSUMER STOREFRONT & PRODUCT ROUTES`
const insertionPoint = `// =========================================================================\n// CONSUMER STOREFRONT & PRODUCT ROUTES (Parameterized)`;

if (code.includes(insertionPoint)) {
  code = code.replace(insertionPoint, targetBlock + '\n\n' + insertionPoint);
  console.log('✓ Successfully moved /rankings and /:id/analytics BEFORE /:slug');
} else {
  console.error('Insertion point not found');
}

fs.writeFileSync(filePath, code, 'utf8');
console.log('storeRoutes.ts re-ordered successfully.');

