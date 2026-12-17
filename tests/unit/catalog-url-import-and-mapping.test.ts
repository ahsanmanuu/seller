import { describe, it, expect } from 'vitest';
import { extractProductFromUrl, classifyProduct, cleanHighResImageUrl, cleanHtmlText, parsePrice } from '@/lib/scraper/product-extractor';
import { getCatalogProducts, saveCatalogProduct, updateCatalogProduct, deleteCatalogProduct, toggleBlockCatalogProduct, computeCatalogSummary, readDbJsonProducts } from '@/lib/data/catalog-service';

describe('1-Click E-Commerce Product Extraction & Attribute Mapping Engine', () => {
  it('correctly classifies Indian artisan products with HSN codes and GST rates', () => {
    const brassClass = classifyProduct('Royal Brass Peacock Diya', 'Handcrafted solid brass lamp', { Material: 'Brass' });
    expect(brassClass.category).toBe('Brass Sculptures & Diyas');
    expect(brassClass.hsnCode).toBe('74199990');
    expect(brassClass.gstRate).toBe(12);

    const sareeClass = classifyProduct('Pure Katan Silk Banarasi Saree', 'Handwoven pitloom saree with zari', { Weave: 'Handloom' });
    expect(sareeClass.category).toBe('Handloom Textiles & Sarees');
    expect(sareeClass.hsnCode).toBe('50072010');
    expect(sareeClass.gstRate).toBe(5);

    const woodClass = classifyProduct('Sheesham Wood Spice Box', 'Hand-inlaid natural wooden box', { Material: 'Wood' });
    expect(woodClass.category).toBe('Woodcraft & Carvings');
    expect(woodClass.hsnCode).toBe('44209090');
    expect(woodClass.gstRate).toBe(12);

    const wellnessClass = classifyProduct('Organic Ayurvedic Herbal Rasayan', 'Generational botanical formulation', {});
    expect(wellnessClass.category).toBe('Ayurvedic & Herbal Wellness');
    expect(wellnessClass.hsnCode).toBe('30049011');
    expect(wellnessClass.gstRate).toBe(12);
  });

  it('cleans thumbnail URLs into high-resolution gallery image URLs', () => {
    const amzThumbnail = 'https://m.media-amazon.com/images/I/71xyz._AC_US40_.jpg';
    expect(cleanHighResImageUrl(amzThumbnail)).toBe('https://m.media-amazon.com/images/I/71xyz.jpg');

    const shopifyThumb = 'https://cdn.shopify.com/s/files/1/prod_100x100.jpg?v=123';
    expect(cleanHighResImageUrl(shopifyThumb)).toBe('https://cdn.shopify.com/s/files/1/prod.jpg?v=123');

    const etsyThumb = 'https://i.etsystatic.com/123/r/il/il_340x270.123456.jpg';
    expect(cleanHighResImageUrl(etsyThumb)).toBe('https://i.etsystatic.com/123/r/il/il_1588xN.123456.jpg');
  });

  it('parses price values and currency strings into clean numbers', () => {
    expect(parsePrice('₹2,499.00')).toBe(2499);
    expect(parsePrice('$34.99')).toBe(35);
    expect(parsePrice(1850)).toBe(1850);
    expect(parsePrice('INR 12,500')).toBe(12500);
    expect(parsePrice('')).toBe(0);
  });

  it('extracts full Schema.org JSON-LD product data, photos, and specifications', async () => {
    const mockHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Handcrafted Sheesham Wood Spice Box (9 Containers) | Etsy</title>
        <meta property="og:title" content="Handcrafted Sheesham Wood Spice Box">
        <meta property="og:description" content="Authentic handcrafted wooden masala dabba with glass lid.">
        <script type="application/ld+json">
        {
          "@context": "https://schema.org/",
          "@type": "Product",
          "name": "Artisan Sheesham Wood Masala Dabba",
          "image": [
            "https://images.unsplash.com/photo-1544816155-12df9643f363._AC_US40_.jpg",
            "https://images.unsplash.com/photo-1513519245088-0e12902e5a38._AC_US40_.jpg"
          ],
          "description": "Premium seasoned sheesham spice container handcrafted by Saharanpur woodworkers.",
          "sku": "WOOD-BOX-09",
          "brand": { "@type": "Brand", "name": "Saharanpur Guild" },
          "offers": {
            "@type": "Offer",
            "priceCurrency": "INR",
            "price": 1850
          },
          "additionalProperty": [
            { "@type": "PropertyValue", "name": "Material", "value": "Natural Sheesham Wood" },
            { "@type": "PropertyValue", "name": "Dimensions", "value": "22 x 22 x 6 cm" },
            { "@type": "PropertyValue", "name": "Capacity", "value": "9 Spice Jars" }
          ]
        }
        </script>
      </head>
      <body>
        <table>
          <tr><th>Country of Origin</th><td>India</td></tr>
          <tr><th>Finish</th><td>Hand-buffed Natural Wax</td></tr>
        </table>
      </body>
      </html>
    `;

    const product = await extractProductFromUrl('https://www.etsy.com/listing/wooden-spice-box', {
      htmlOverride: mockHtml,
      autoMirrorImages: false,
    });

    expect(product.title).toBe('Artisan Sheesham Wood Masala Dabba');
    expect(product.category).toBe('Woodcraft & Carvings');
    expect(product.basePrice).toBe(1850);
    expect(product.baseMrp).toBeGreaterThan(1850);
    expect(product.hsnCode).toBe('44209090');
    expect(product.gstRate).toBe(12);
    expect(product.images.length).toBeGreaterThanOrEqual(2);
    expect(product.images[0]).not.toContain('_AC_US40_');
    expect(product.specifications['Material']).toBe('Natural Sheesham Wood');
    expect(product.specifications['Dimensions']).toBe('22 x 22 x 6 cm');
    expect(product.specifications['Country of Origin']).toBe('India');
    expect(product.specifications['Finish']).toBe('Hand-buffed Natural Wax');
    expect(product.description).toContain('Saharanpur woodworkers');
  });
});

describe('Catalog Data Service & Multi-Database Synchronizer', () => {
  const testProdId = `test_imp_${Date.now()}`;

  it('saves an imported product with full specifications, images, and prices', async () => {
    const saved = await saveCatalogProduct(
      {
        id: testProdId,
        title: 'Bespoke Blue Studio Pottery Vase',
        category: 'Ceramics & Pottery',
        basePrice: 1650,
        baseMrp: 2450,
        description: 'Hand-thrown studio pottery vase with quartz crystal glaze.',
        specifications: {
          Material: 'Stoneware Clay',
          Dimensions: '20 x 12 x 12 cm',
          Origin: 'Khurja, Uttar Pradesh',
        },
        images: ['https://images.unsplash.com/photo-1578749556568-bc2c40e68b61.jpg'],
        stockQuantity: 15,
        sku: 'TEST-VASE-01',
      },
      'store_artisan_01'
    );

    expect(saved.id).toBe(testProdId);
    expect(saved.title).toBe('Bespoke Blue Studio Pottery Vase');
    expect(saved.basePrice).toBe(1650);
    expect(saved.specifications?.['Material']).toBe('Stoneware Clay');
    expect(saved.specifications?.['Country of Origin'] ?? saved.specifications?.['Origin']).toBe('Khurja, Uttar Pradesh');

    // Verify it is queryable in getCatalogProducts
    const list = getCatalogProducts({ storeId: 'store_artisan_01', search: 'Bespoke Blue' });
    expect(list.products.some((p) => p.id === testProdId)).toBe(true);
  });

  it('computes catalog summary KPIs correctly', () => {
    const products = readDbJsonProducts();
    const summary = computeCatalogSummary(products);

    expect(summary.totalProducts).toBeGreaterThan(0);
    expect(summary.totalInventoryValuationInr).toBeGreaterThan(0);
    expect(summary.avgMarginPercent).toBeGreaterThan(0);
    expect(summary.activeProducts).toBeGreaterThanOrEqual(0);
  });

  it('updates an existing product specifications and price', async () => {
    const updated = await updateCatalogProduct(
      testProdId,
      {
        basePrice: 1750,
        specifications: {
          Material: 'High-Fire Stoneware Ceramic',
          Dimensions: '22 x 12 x 12 cm',
          Origin: 'Khurja, Uttar Pradesh',
          Finish: 'Matte Indigo Glaze',
        },
      },
      'store_artisan_01'
    );

    expect(updated).not.toBeNull();
    expect(updated?.basePrice).toBe(1750);
    expect(updated?.specifications?.['Finish']).toBe('Matte Indigo Glaze');
  });

  it('toggles product block status', async () => {
    const blocked = await toggleBlockCatalogProduct(testProdId, 'store_artisan_01');
    expect(blocked?.status).toBe('BLOCKED');

    const unblocked = await toggleBlockCatalogProduct(testProdId, 'store_artisan_01');
    expect(unblocked?.status).toBe('ACTIVE');
  });

  it('cleans up test product cleanly', async () => {
    const deleted = await deleteCatalogProduct(testProdId, 'store_artisan_01');
    expect(deleted).toBe(true);

    const list = getCatalogProducts({ storeId: 'store_artisan_01', search: testProdId });
    expect(list.products.length).toBe(0);
  });
});

