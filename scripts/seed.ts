import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Sovereign Commerce SQLite Database for Phase 2...');

  // 1. Read fallback seed fixtures
  const fallbackDir = path.join(process.cwd(), 'lib/data/fallback');
  const storeData = JSON.parse(fs.readFileSync(path.join(fallbackDir, 'store.json'), 'utf-8'));
  const settingsData = JSON.parse(fs.readFileSync(path.join(fallbackDir, 'settings.json'), 'utf-8'));
  const logisticsData = JSON.parse(fs.readFileSync(path.join(fallbackDir, 'logistics.json'), 'utf-8'));
  const productsData = JSON.parse(fs.readFileSync(path.join(fallbackDir, 'products.json'), 'utf-8'));
  const inventoryData = JSON.parse(fs.readFileSync(path.join(fallbackDir, 'inventory.json'), 'utf-8'));
  const ordersData = JSON.parse(fs.readFileSync(path.join(fallbackDir, 'orders.json'), 'utf-8'));

  // 2. Clean existing records in correct foreign key cascade order
  console.log('🧹 Purging existing SQLite tables...');
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.product.deleteMany();
  await prisma.logisticsMethod.deleteMany();
  await prisma.storeSettings.deleteMany();
  await prisma.blueprintRecord.deleteMany();
  await prisma.publishedDeployment.deleteMany();
  await prisma.store.deleteMany();

  // 3. Seed Store
  console.log(`🏪 Seeding Store: "${storeData.name}"...`);
  const store = await prisma.store.create({
    data: {
      id: storeData.id,
      name: storeData.name,
      slug: storeData.slug,
      description: storeData.description,
      category: storeData.category,
    },
  });

  // 4. Seed Store Settings
  console.log('⚙️ Seeding Store Settings...');
  await prisma.storeSettings.create({
    data: {
      id: settingsData.id,
      storeName: settingsData.storeName,
      logoUrl: settingsData.logoUrl,
      faviconUrl: settingsData.faviconUrl,
      currency: settingsData.currency,
      locale: settingsData.locale,
      email: settingsData.email,
      phone: settingsData.phone,
      address: settingsData.address,
      socialLinks: settingsData.socialLinks,
      paymentMethods: settingsData.paymentMethods,
      policies: settingsData.policies,
    },
  });

  // 5. Seed Logistics Methods
  console.log(`🚚 Seeding ${logisticsData.length} Logistics Methods...`);
  for (const log of logisticsData) {
    await prisma.logisticsMethod.create({
      data: {
        id: log.id,
        name: log.name,
        cost: log.cost,
        estimatedDays: log.estimatedDays,
        freeAbove: log.freeAbove,
        zones: log.zones,
        codAvailable: log.codAvailable,
        pickupAvailable: log.pickupAvailable,
        active: log.active,
      },
    });
  }

  // 6. Seed Products
  console.log(`📦 Seeding ${productsData.length} Products...`);
  for (const prod of productsData) {
    await prisma.product.create({
      data: {
        id: prod.id,
        name: prod.name,
        slug: prod.slug,
        description: prod.description,
        price: prod.price,
        comparePrice: prod.comparePrice,
        currency: prod.currency,
        images: prod.images,
        category: prod.category,
        tags: prod.tags,
        featured: prod.featured,
        active: prod.active,
      },
    });
  }

  // 7. Seed Inventory
  console.log(`📊 Seeding ${inventoryData.length} Inventory Records...`);
  for (const inv of inventoryData) {
    await prisma.inventoryItem.create({
      data: {
        id: inv.id,
        productId: inv.productId,
        sku: inv.sku,
        stockQuantity: inv.stockQuantity,
        stockStatus: inv.stockStatus,
        lowStockThreshold: inv.lowStockThreshold,
      },
    });
  }

  // 8. Seed Orders and OrderItems
  console.log(`🛒 Seeding ${ordersData.length} Orders with OrderItems...`);
  for (const ord of ordersData) {
    const { items, ...orderFields } = ord;
    const createdOrder = await prisma.order.create({
      data: {
        id: orderFields.id,
        customerName: orderFields.customerName,
        email: orderFields.email,
        status: orderFields.status,
        paymentStatus: orderFields.paymentStatus,
        fulfillmentStatus: orderFields.fulfillmentStatus,
        total: orderFields.total,
        currency: orderFields.currency,
      },
    });

    for (const it of items) {
      await prisma.orderItem.create({
        data: {
          id: it.id,
          orderId: createdOrder.id,
          productId: it.productId,
          quantity: it.quantity,
          price: it.price,
        },
      });
    }
  }

  // 9. Seed Canonical Blueprint Record
  console.log('📐 Seeding Baseline Blueprint Record...');
  const baselineBlueprint = {
    version: 1,
    theme: {
      preset: 'royal-heritage-dark',
      colors: {
        primary: '#10B981',
        secondary: '#F59E0B',
        background: '#090D16',
        surface: '#0F172A',
        text: '#F8FAFC',
        muted: '#94A3B8',
        border: '#1E293B',
      },
      typography: {
        fontHeading: "'Cinzel', serif",
        fontBody: "'Plus Jakarta Sans', sans-serif",
      },
    },
    pages: [
      {
        id: 'page_home',
        title: 'Home',
        slug: '/',
        sections: [
          { id: 'sec_announcement', type: 'announcement-bar' },
          { id: 'sec_header', type: 'header' },
          { id: 'sec_hero', type: 'hero' },
          { id: 'sec_product_grid', type: 'product-grid' },
          { id: 'sec_footer', type: 'footer' },
        ],
      },
    ],
  };

  await prisma.blueprintRecord.create({
    data: {
      id: 'blueprint_default_01',
      storeId: store.id,
      version: 1,
      blueprintJson: JSON.stringify(baselineBlueprint),
    },
  });

  console.log('\n🎉 PHASE 2 DATABASE SEED COMPLETED SUCCESSFULLY!');
  console.log(`- 1 Store: ${store.name}`);
  console.log(`- 1 StoreSettings: ${settingsData.storeName}`);
  console.log(`- ${logisticsData.length} Logistics Methods`);
  console.log(`- ${productsData.length} Products`);
  console.log(`- ${inventoryData.length} Inventory Records`);
  console.log(`- ${ordersData.length} Orders with OrderItems`);
  console.log('- 1 Blueprint Record');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
