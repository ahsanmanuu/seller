import { z } from 'zod';
import { Database } from '../db/database.js';
import { CustomerService } from '../services/customerService.js';
import { createStoreSchema } from '../lib/validationSchemas.js';

// Minimal inline schemas for ingestion (validationSchemas.ts only exports store/auth schemas)
const productSchema = z.object({
  id: z.string().optional(),
  title: z.string().optional(),
  price: z.number().optional(),
  storeId: z.string().optional()
});

const buyerAccountSchema = z.object({
  id: z.string().optional(),
  email: z.string().email(),
  name: z.string().optional(),
  role: z.string().optional()
});

const orderSchema = z.object({
  id: z.string().optional(),
  orderNumber: z.string().optional(),
  storeId: z.string().optional(),
  customer: z.record(z.string(), z.any()).optional(),
  total: z.number().optional(),
  orderStatus: z.string().optional()
});

const transactionSchema = z.object({
  id: z.string().optional(),
  orderId: z.string().optional(),
  type: z.string(),
  amount: z.number().default(0),
  status: z.string().default('COMPLETED')
});

const couponSchema = z.object({
  id: z.string().optional(),
  code: z.string().optional(),
  storeId: z.string().optional(),
  discountPercent: z.number().default(0)
});

export interface IngestPayload {
  source: 'store-details' | 'products' | 'categories' | 'collections' | 'customers' | 'orders' | 'transactions';
  data: any[];
  metadata?: any;
}

export async function ingestData(payload: IngestPayload) {
  const db = new Database();
  const { source, data } = payload;
  let inserted = 0;
  let errors: string[] = [];

  const validateRecord = (record: any, schema: z.ZodTypeAny): { ok: boolean; error?: string } => {
    try {
      schema.parse(record);
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e.errors?.map((err: any) => err.message).join(', ') };
    }
  };

  switch (source) {
    case 'store-details': {
      for (const rec of data) {
        const { ok, error } = validateRecord(rec, createStoreSchema);
        if (!ok) {
          errors.push(`store-detail #${rec.id || rec.slug || '?'}: ${error}`);
          continue;
        }
        const exists = db.stores.find((s: any) => s.slug === rec.slug);
        if (!exists) {
          const newStore: any = {
            id: rec.id || rec.slug,
            name: rec.name,
            slug: rec.slug,
            category: rec.category,
            categorySlug: rec.categorySlug,
            categoryDisplayName: rec.categoryDisplayName,
            isPopular: rec.isPopular,
            isTrending: rec.isTrending,
            customDomain: rec.customDomain,
            gstin: rec.gstin,
            pan: rec.pan,
            status: 'ACTIVE',
            ownerId: rec.ownerId,
            bankAccountVerified: true,
            themeId: rec.themeId,
            themeConfig: rec.themeConfig,
            metrics: rec.metrics,
            feedback: rec.feedback,
            createdAt: new Date().toISOString()
          };
          db.stores.push(newStore);
        }
        inserted++;
      }
      db.syncCategoriesFromStores();
      db.save();
      break;
    }

    case 'products': {
      for (const rec of data) {
        const { ok, error } = validateRecord(rec, productSchema);
        if (!ok) {
          errors.push(`product #${rec.id || '?'}: ${error}`);
          continue;
        }
        const exists = db.products.find((p: any) => p.id === rec.id);
        if (!exists) {
          db.products.push({ ...rec, createdAt: new Date().toISOString() });
        } else {
          Object.assign(exists, rec);
        }
        inserted++;
      }
      db.save();
      break;
    }

    case 'categories': {
      db.syncCategoriesFromStores();
      db.save();
      inserted = data.length;
      break;
    }

    case 'customers': {
      for (const rec of data) {
        const { ok, error } = validateRecord(rec, buyerAccountSchema);
        if (!ok) {
          errors.push(`customer #${rec.email || '?'}: ${error}`);
          continue;
        }
        const storeId = rec.storeId || payload.metadata?.storeId || 'store_artisan_01';
        try {
          await CustomerService.upsertIngestedCustomer(storeId, rec);
        } catch (e: any) {
          errors.push(`customer #${rec.email || '?'}: ${e.message}`);
          continue;
        }
        const exists = db.buyerAccounts.find((a: any) => a.email === rec.email);
        if (!exists) {
          db.buyerAccounts.push({ ...rec, id: rec.id || `buyer_${Date.now()}`, createdAt: new Date().toISOString() });
        } else {
          Object.assign(exists, rec);
        }
        inserted++;
      }
      db.save();
      break;
    }

    case 'orders': {
      for (const rec of data) {
        const { ok, error } = validateRecord(rec, orderSchema);
        if (!ok) {
          errors.push(`order #${rec.orderNumber || '?'}: ${error}`);
          continue;
        }
        const exists = db.orders.find((o: any) => o.id === rec.id);
        if (!exists) {
          db.orders.push({ ...rec, createdAt: new Date().toISOString() });
        } else {
          Object.assign(exists, rec);
        }
        inserted++;
      }
      db.save();
      break;
    }

    case 'transactions': {
      for (const rec of data) {
        const { ok, error } = validateRecord(rec, transactionSchema);
        if (!ok) {
          errors.push(`transaction #${rec.id || '?'}: ${error}`);
          continue;
        }
        const exists = db.walletTransactions.find((t: any) => t.id === rec.id);
        if (!exists) {
          db.walletTransactions.push({ ...rec, createdAt: new Date().toISOString() });
        } else {
          Object.assign(exists, rec);
        }
        inserted++;
      }
      db.save();
      break;
    }

    default:
      throw new Error(`Unsupported ingestion source: ${source}`);
  }

  return {
    success: errors.length === 0,
    inserted,
    errors,
    source
  };
}

export {};