import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { Database } from '../db/database.js';

/**
 * Dual-write helper: writes to local JSON (db.json) always, and to Supabase
 * Postgres when credentials are configured. Falls back gracefully when Supabase
 * is unavailable so the brown-field local-first behaviour is preserved.
 */

export const supabaseSync = {
  async upsertStore(store: any) {
    db.stores.push(store);
    db.save();
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('stores')
          .upsert({
            id: store.id,
            name: store.name,
            slug: store.slug,
            owner_email: store.owner_email || store.ownerId,
            gstin: store.gstin,
            custom_domain: store.customDomain,
            status: store.status,
            theme_id: store.themeId,
            theme_config: store.themeConfig,
            metrics: store.metrics,
            preferences: store.preferences,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
      } catch (e) {
        console.warn('[supabaseSync.upsertStore] Supabase write warning:', e);
      }
    }
  },

  async upsertProduct(product: any) {
    db.products.push(product);
    db.save();
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('products')
          .upsert({
            id: product.id,
            store_id: product.storeId,
            name: product.title,
            slug: product.handle,
            description: product.description,
            category: product.category,
            price: product.pricing?.basePrice,
            sale_price: product.pricing?.salePrice,
            stock: product.inventory,
            status: product.status,
            seo: product.seo,
            media: product.media,
            variants: product.variants,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
      } catch (e) {
        console.warn('[supabaseSync.upsertProduct] Supabase write warning:', e);
      }
    }
  },

  async upsertOrder(order: any) {
    db.orders.push(order);
    db.save();
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('orders')
          .upsert({
            id: order.id,
            order_number: order.orderNumber,
            store_id: order.storeId,
            customer_id: order.customerId,
            total_amount: order.total,
            status: order.orderStatus,
            currency: order.currency || 'INR',
            created_at: new Date().toISOString(),
          }, { onConflict: 'id' });
      } catch (e) {
        console.warn('[supabaseSync.upsertOrder] Supabase write warning:', e);
      }
    }
  },

  async upsertBuyerAccount(buyer: any) {
    db.buyerAccounts.push(buyer);
    db.save();
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('buyer_accounts')
          .upsert({
            id: buyer.id,
            email: buyer.email,
            name: buyer.name,
            role: buyer.role,
            is_active: buyer.isActive,
            store_id: buyer.storeId,
            created_at: new Date().toISOString(),
          }, { onConflict: 'email' });
      } catch (e) {
        console.warn('[supabaseSync.upsertBuyerAccount] Supabase write warning:', e);
      }
    }
  },

  async upsertCollection(collection: any) {
    if (!db.collections) db.collections = [];
    db.collections.push(collection);
    db.save();
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('collections')
          .upsert({
            id: collection.id,
            store_id: collection.storeId,
            name: collection.name,
            slug: collection.slug,
            type: collection.type,
            rules: collection.rules,
            product_ids: collection.productIds,
            featured: collection.featured,
            is_published: collection.isPublished,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' });
      } catch (e) {
        console.warn('[supabaseSync.upsertCollection] Supabase write warning:', e);
      }
    }
  },

  async insertAnalyticsEvent(storeId: string, event: string, payload: any = {}) {
    if (!db.analyticsEvents) db.analyticsEvents = [];
    const now = new Date().toISOString();
    db.analyticsEvents.push({
      id: `evt_${Date.now()}`,
      storeId,
      store_id: storeId,
      eventType: (event as any) || 'page_view',
      event,
      sessionId: payload?.sessionId || `sess_${Date.now()}`,
      metadata: payload || {},
      payload: payload || {},
      createdAt: now,
      created_at: now,
    });
    db.save();
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('analytics_events')
          .insert({ store_id: storeId, event, payload });
      } catch (e) {
        console.warn('[supabaseSync.insertAnalyticsEvent] Supabase write warning:', e);
      }
    }
  },
};

export const db = new Database();
