const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../src/db/database.ts');
let code = fs.readFileSync(filePath, 'utf8');

const search = `      // Upsert products
      for (const p of this.products as any[]) {
        try {
          await supabaseAdmin.from('products').upsert({
            id: p.id, store_id: p.storeId, name: p.title, slug: p.handle,
            description: p.description, category: p.category,
            price: p.pricing?.basePrice, sale_price: p.pricing?.salePrice,
            stock: p.inventory, status: p.status, seo: p.seo,
            media: p.media, variants: p.variants,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {}
      }`;

const replacement = `      // Upsert products
      for (const p of this.products as any[]) {
        try {
          await supabaseAdmin.from('products').upsert({
            id: p.id,
            store_id: p.storeId || 'store_artisan_01',
            title: p.title || p.name || 'Untitled Product',
            sku: p.sku || \`SKU-\${p.id}\`,
            base_price: p.basePrice || p.price || 0,
            base_mrp: p.baseMrp || p.comparePrice || null,
            stock_quantity: p.stockQuantity !== undefined ? p.stockQuantity : (p.inventory || 0),
            low_stock_threshold: p.lowStockThreshold || 5,
            category: p.category || 'General',
            tags: Array.isArray(p.tags) ? p.tags : [],
            images: Array.isArray(p.images) ? p.images : (p.media ? [p.media] : []),
            video_url: p.videoUrl || null,
            status: p.status || 'ACTIVE',
            rto_count: p.rtoCount || 0,
            units_sold: p.orderCount || 0,
            description: p.description || '',
            specifications: p.specifications || {},
            cost_price: p.costPrice || null,
            margin_percent: p.marginPercent || null,
            hsn_code: p.hsnCode || null,
            gst_rate: p.gstRate || null,
            source_url: p.sourceUrl || null,
            source_domain: p.sourceDomain || null,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
        } catch {
          try {
            await supabaseAdmin.from('products').upsert({
              id: p.id,
              store_id: p.storeId || 'store_artisan_01',
              title: p.title || p.name || 'Untitled Product',
              sku: p.sku || \`SKU-\${p.id}\`,
              base_price: p.basePrice || p.price || 0,
              base_mrp: p.baseMrp || p.comparePrice || null,
              stock_quantity: p.stockQuantity !== undefined ? p.stockQuantity : (p.inventory || 0),
              low_stock_threshold: p.lowStockThreshold || 5,
              category: p.category || 'General',
              tags: Array.isArray(p.tags) ? p.tags : [],
              images: Array.isArray(p.images) ? p.images : (p.media ? [p.media] : []),
              video_url: p.videoUrl || null,
              status: p.status || 'ACTIVE',
            }, { onConflict: 'id' });
          } catch {}
        }
      }`;

const normalizedCode = code.replace(/\r\n/g, '\n');
const normalizedSearch = search.replace(/\r\n/g, '\n');

if (normalizedCode.includes(normalizedSearch)) {
  const newCode = normalizedCode.replace(normalizedSearch, replacement);
  fs.writeFileSync(filePath, newCode, 'utf8');
  console.log('Successfully updated src/db/database.ts!');
} else {
  console.error('Target block not found in src/db/database.ts');
  process.exit(1);
}

