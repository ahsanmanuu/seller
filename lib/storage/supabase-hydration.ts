import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { DATA_DIR, atomicWriteJsonFile } from '@/lib/data/runtime-paths';
import { normalizeTenantStoreId } from '@/lib/security/tenant';

const HYDRATION_TTL_MS = 30_000;
let lastHydratedAt = 0;
let inFlightHydration: Promise<boolean> | null = null;

function withTimeout<T>(promise: PromiseLike<T>, ms = 4000): Promise<T | null> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

function readJsonSafe<T = any>(fileName: string, fallback: T): T {
  try {
    const filePath = path.join(DATA_DIR, fileName);
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(fileName: string, value: unknown): void {
  try {
    atomicWriteJsonFile(path.join(DATA_DIR, fileName), value);
  } catch {}
}

/**
 * Hydrates ephemeral local runtime storage (Prisma SQLite + data/*.json) from
 * live Supabase PostgreSQL after Render sleep/restart.
 * Safe, idempotent, and bounded: never overwrites newer local mutations.
 */
export async function ensureHydratedFromSupabase(force = false): Promise<boolean> {
  if (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') return false;
  if (!isSupabaseConfigured() || !supabaseAdmin) return false;
  if (!force && lastHydratedAt > 0 && Date.now() - lastHydratedAt < HYDRATION_TTL_MS) {
    return true;
  }
  if (inFlightHydration) return inFlightHydration;

  inFlightHydration = (async () => {
    try {
      const [
        storesRes,
        settingsRes,
        buyersRes,
        ordersRes,
        orderItemsRes,
        walletsRes,
        walletTxRes,
        reviewsRes,
        addressesRes,
        ticketsRes,
        warrantiesRes,
        productsRes,
      ] = await Promise.all([
        withTimeout(supabaseAdmin!.from('stores').select('*')),
        withTimeout(supabaseAdmin!.from('store_settings').select('*')),
        withTimeout(supabaseAdmin!.from('buyer_accounts').select('*')),
        withTimeout(supabaseAdmin!.from('orders').select('*').order('created_at', { ascending: false }).limit(500)),
        withTimeout(supabaseAdmin!.from('order_items').select('*').limit(1500)),
        withTimeout(supabaseAdmin!.from('customer_wallets').select('*')),
        withTimeout(supabaseAdmin!.from('wallet_transactions').select('*').order('created_at', { ascending: false }).limit(1000)),
        withTimeout(supabaseAdmin!.from('customer_reviews').select('*').order('created_at', { ascending: false }).limit(500)),
        withTimeout(supabaseAdmin!.from('customer_addresses').select('*').limit(1000)),
        withTimeout(supabaseAdmin!.from('customer_tickets').select('*').limit(500)),
        withTimeout(supabaseAdmin!.from('customer_warranties').select('*').limit(500)),
        withTimeout(supabaseAdmin!.from('products').select('*').limit(1000)),
      ]);

      // 1. Hydrate Stores -> Prisma Store
      const cloudStores = Array.isArray(storesRes?.data) ? storesRes!.data : [];
      for (const s of cloudStores) {
        if (!s?.id || !s?.slug) continue;
        try {
          await prisma.store.upsert({
            where: { id: String(s.id) },
            create: {
              id: String(s.id),
              name: String(s.name || s.slug),
              slug: String(s.slug),
              ownerId: s.owner_id ? String(s.owner_id) : null,
              ownerEmail: s.owner_email ? String(s.owner_email) : null,
              category: s.category ? String(s.category) : null,
            },
            update: {
              name: String(s.name || s.slug),
              ...(s.owner_email ? { ownerEmail: String(s.owner_email) } : {}),
              ...(s.category ? { category: String(s.category) } : {}),
            },
          });
        } catch {}
      }

      // 2. Hydrate Store Settings + Seller Domain JSONs + Order Deliveries + Platform Admin KV
      const cloudSettings = Array.isArray(settingsRes?.data) ? settingsRes!.data : [];
      const domainFileMap: Array<[string, string]> = [
        ['aiAgents', 'seller-ai-agents.json'],
        ['finance', 'seller-finance-settings.json'],
        ['inventory', 'seller-inventory-settings.json'],
        ['invoice', 'seller-invoice-settings.json'],
        ['leads', 'seller-leads.json'],
        ['logistics', 'seller-logistics-aggregators.json'],
        ['notifications', 'seller-notifications.json'],
        ['offers', 'seller-offer-settings.json'],
        ['security', 'seller-security-settings.json'],
        ['socialMedia', 'seller-social-media.json'],
        ['support', 'seller-support-settings.json'],
        ['paymentGateways', 'seller-payment-gateways.json'],
        ['domains', 'seller-domains.json'],
        ['promotions', 'promotions.json'],
      ];
      const domainCache = new Map<string, Record<string, any>>();
      for (const [domainKey, fileName] of domainFileMap) {
        domainCache.set(domainKey, readJsonSafe<Record<string, any>>(fileName, {}));
      }
      const deliveryAll = readJsonSafe<Record<string, any>>('order-delivery.json', {});
      let deliveryChanged = false;
      const runtimeKv = readJsonSafe<Record<string, string>>('runtime-kv.json', {});
      let kvChanged = false;

      for (const row of cloudSettings) {
        const sid = String(row?.store_id || '').trim();
        const sObj = row?.settings && typeof row.settings === 'object' ? row.settings : {};
        if (!sid) continue;

        const adminBlock = sid === 'store_artisan_01' && sObj._platformAdmin ? sObj._platformAdmin : (sid === '__platform_admin__' ? sObj : null);
        if (adminBlock) {
          if (adminBlock.userBlocks && typeof adminBlock.userBlocks === 'object') {
            for (const [k, v] of Object.entries(adminBlock.userBlocks)) {
              const kvKey = `admin:user-block:${k}`;
              if (!runtimeKv[kvKey]) {
                runtimeKv[kvKey] = JSON.stringify(v);
                kvChanged = true;
              }
            }
          }
          if (adminBlock.storeStatusOverrides && typeof adminBlock.storeStatusOverrides === 'object') {
            for (const [k, v] of Object.entries(adminBlock.storeStatusOverrides)) {
              const kvKey = `admin:store-status:${k}`;
              if (!runtimeKv[kvKey]) {
                runtimeKv[kvKey] = JSON.stringify(v);
                kvChanged = true;
              }
            }
          }
          if (adminBlock.adminEscrow && !fs.existsSync(path.join(DATA_DIR, 'admin-escrow-config.json'))) {
            writeJsonSafe('admin-escrow-config.json', adminBlock.adminEscrow);
          }
          if (adminBlock.adminPrivacy && !fs.existsSync(path.join(DATA_DIR, 'privacy-settings.json'))) {
            writeJsonSafe('privacy-settings.json', adminBlock.adminPrivacy);
          }
          if (sid === '__platform_admin__') continue;
        }

        // Hydrate Prisma StoreSettings
        try {
          const matchedStore = cloudStores.find((st: any) => st.id === sid || st.slug === sid);
          const existing = await prisma.storeSettings.findFirst({ where: { storeId: sid } });
          if (!existing) {
            await prisma.storeSettings.create({
              data: {
                id: `settings_${sid}`,
                storeId: sid,
                storeName: String(sObj.storeName || matchedStore?.name || sid),
                logoUrl: sObj.logoUrl || sObj.theme?.logoUrl || '',
                faviconUrl: sObj.faviconUrl || '',
                email: String(sObj.email || matchedStore?.owner_email || ''),
                phone: String(sObj.phone || matchedStore?.phone || ''),
                address: String(sObj.address || ''),
                currency: String(sObj.currency || 'INR'),
                locale: String(sObj.locale || 'en-IN'),
                socialLinks: JSON.stringify(sObj.socialLinks || sObj._sellerAuth ? { ...(sObj.socialLinks || {}), ...(sObj._sellerAuth ? { _sellerAuth: sObj._sellerAuth } : {}) } : {}),
                paymentMethods: JSON.stringify(sObj.paymentMethods || []),
                policies: JSON.stringify(sObj.policies || {}),
              },
            });
          }
        } catch {}

        // Hydrate blueprint if present in settings
        if (sObj.blueprint && typeof sObj.blueprint === 'object') {
          try {
            const bpFile = path.join(DATA_DIR, 'blueprints', `${sid}.json`);
            if (!fs.existsSync(bpFile)) {
              const bpDir = path.dirname(bpFile);
              if (!fs.existsSync(bpDir)) fs.mkdirSync(bpDir, { recursive: true });
              fs.writeFileSync(bpFile, JSON.stringify(sObj.blueprint, null, 2), 'utf-8');
            }
          } catch {}
        }

        // Hydrate seller domain configs
        for (const [domainKey] of domainFileMap) {
          if (sObj[domainKey] && typeof sObj[domainKey] === 'object') {
            const map = domainCache.get(domainKey)!;
            if (!map[sid]) {
              map[sid] = sObj[domainKey];
            }
          }
        }

        // Hydrate order deliveries
        if (sObj.orderDeliveries && typeof sObj.orderDeliveries === 'object') {
          for (const [oid, meta] of Object.entries<any>(sObj.orderDeliveries)) {
            if (oid && meta && !deliveryAll[oid]) {
              deliveryAll[oid] = meta;
              deliveryChanged = true;
            }
          }
        }
      }

      for (const [domainKey, fileName] of domainFileMap) {
        const map = domainCache.get(domainKey)!;
        if (Object.keys(map).length > 0) {
          writeJsonSafe(fileName, map);
        }
      }
      if (deliveryChanged) writeJsonSafe('order-delivery.json', deliveryAll);
      if (kvChanged) writeJsonSafe('runtime-kv.json', runtimeKv);

      // 3. Hydrate Buyers -> data/buyers.json & Prisma BuyerAccount
      const cloudBuyers = Array.isArray(buyersRes?.data) ? buyersRes!.data : [];
      if (cloudBuyers.length > 0) {
        const diskBuyers = readJsonSafe<any[]>('buyers.json', []);
        const byEmail = new Map<string, any>();
        for (const b of diskBuyers) if (b?.email) byEmail.set(String(b.email).toLowerCase(), b);
        let buyersChanged = false;
        for (const b of cloudBuyers) {
          const email = String(b?.email || '').trim().toLowerCase();
          if (!email) continue;
          const rawHash = String(b.password_hash || '');
          const parts = rawHash.startsWith('pbkdf2$') ? rawHash.split('$') : [];
          const salt = parts.length === 3 ? parts[1] : '';
          const hash = parts.length === 3 ? parts[2] : rawHash;
          if (!byEmail.has(email)) {
            byEmail.set(email, {
              id: b.id,
              email,
              name: b.full_name || 'Buyer',
              phone: b.phone || '',
              avatar: b.avatar_url || '',
              storeId: 'artisancrafts',
              passwordHash: hash,
              salt,
              createdAt: b.created_at || new Date().toISOString(),
            });
            buyersChanged = true;
          }
          try {
            await prisma.buyerAccount.upsert({
              where: { email },
              create: {
                id: String(b.id),
                email,
                name: String(b.full_name || 'Buyer'),
                phone: b.phone || null,
                avatar: b.avatar_url || null,
                storeId: 'artisancrafts',
                passwordHash: hash,
                salt,
                isVerified: Boolean(b.is_verified ?? true),
              },
              update: {
                name: String(b.full_name || 'Buyer'),
                ...(b.avatar_url ? { avatar: b.avatar_url } : {}),
                ...(b.phone ? { phone: b.phone } : {}),
              },
            });
          } catch {}
        }
        if (buyersChanged) writeJsonSafe('buyers.json', Array.from(byEmail.values()));
      }

      // 4. Hydrate Orders -> data/orders.json & Prisma Order
      const cloudOrders = Array.isArray(ordersRes?.data) ? ordersRes!.data : [];
      const cloudOrderItems = Array.isArray(orderItemsRes?.data) ? orderItemsRes!.data : [];
      if (cloudOrders.length > 0) {
        const itemsByOrder = new Map<string, any[]>();
        for (const it of cloudOrderItems) {
          const oid = String(it.order_id || '');
          if (!oid) continue;
          if (!itemsByOrder.has(oid)) itemsByOrder.set(oid, []);
          itemsByOrder.get(oid)!.push({
            id: String(it.id),
            orderId: oid,
            productId: String(it.product_id || it.sku || 'item'),
            quantity: Number(it.quantity || 1),
            price: Number(it.unit_price || 0),
            product: {
              id: String(it.product_id || it.sku || 'item'),
              name: String(it.title || 'Product'),
              price: Number(it.unit_price || 0),
              category: 'General',
            },
          });
        }
        const diskOrders = readJsonSafe<any[]>('orders.json', []);
        const byOrderId = new Map<string, any>();
        for (const o of diskOrders) if (o?.id) byOrderId.set(String(o.id), o);
        let ordersChanged = false;
        for (const o of cloudOrders) {
          if (!o?.id) continue;
          if (!byOrderId.has(String(o.id))) {
            byOrderId.set(String(o.id), {
              id: String(o.id),
              storeId: normalizeTenantStoreId(o.store_id, 'artisancrafts'),
              orderNumber: String(o.order_number || o.id),
              awb: o.awb_number || undefined,
              customerName: String(o.customer_name || 'Customer'),
              email: String(o.customer_email || ''),
              phone: String(o.customer_phone || ''),
              status: String(o.status || 'CONFIRMED').toLowerCase(),
              paymentStatus: String(o.payment_status || 'PAID').toLowerCase(),
              fulfillmentStatus: String(o.sla_adherence || 'processing').toLowerCase(),
              total: Number(o.total_amount || 0),
              currency: String(o.currency || 'INR'),
              shippingAddress: {
                recipientName: o.customer_name || '',
                phone: o.customer_phone || '',
                city: o.customer_city || '',
                state: o.customer_state || '',
                postalCode: o.customer_pincode || '',
                country: 'India',
              },
              items: itemsByOrder.get(String(o.id)) || [],
              createdAt: o.created_at || new Date().toISOString(),
              updatedAt: o.created_at || new Date().toISOString(),
            });
            ordersChanged = true;
          }
        }
        if (ordersChanged) {
          writeJsonSafe('orders.json', Array.from(byOrderId.values()));
        }
      }

      // 5. Hydrate Customer Wallets & Wallet Transactions -> data/wallets.json
      const cloudWallets = Array.isArray(walletsRes?.data) ? walletsRes!.data : [];
      const cloudWalletTxs = Array.isArray(walletTxRes?.data) ? walletTxRes!.data : [];
      if (cloudWallets.length > 0 || cloudWalletTxs.length > 0) {
        const walletStore = readJsonSafe<{ customerWallets: any[]; walletTransactions: any[] }>('wallets.json', {
          customerWallets: [],
          walletTransactions: [],
        });
        const wMap = new Map<string, any>(walletStore.customerWallets.map((w) => [String(w.id), w]));
        const tMap = new Map<string, any>(walletStore.walletTransactions.map((t) => [String(t.id), t]));
        let wChanged = false;
        for (const w of cloudWallets) {
          if (w?.id && !wMap.has(String(w.id))) {
            wMap.set(String(w.id), {
              id: String(w.id),
              customerEmail: String(w.customer_email || '').toLowerCase(),
              storeId: normalizeTenantStoreId(w.store_id, 'artisancrafts'),
              balance: Number(w.balance || 0),
              cashbackEarned: Number(w.cashback_earned || 0),
              loyaltyTier: String(w.loyalty_tier || 'BRONZE_USER'),
              spendingHistory: Array.isArray(w.spending_history) ? w.spending_history : [],
              createdAt: w.created_at || new Date().toISOString(),
              updatedAt: w.updated_at || new Date().toISOString(),
            });
            wChanged = true;
          }
        }
        for (const t of cloudWalletTxs) {
          if (t?.id && !tMap.has(String(t.id))) {
            tMap.set(String(t.id), {
              id: String(t.id),
              walletId: String(t.wallet_id || ''),
              customerEmail: String(t.customer_email || '').toLowerCase(),
              storeId: normalizeTenantStoreId(t.store_id, 'artisancrafts'),
              type: String(t.type || 'CREDIT'),
              amount: Number(t.amount || 0),
              description: String(t.description || ''),
              orderId: t.order_id || undefined,
              utrRef: t.utr_ref || undefined,
              status: 'Completed',
              createdAt: t.created_at || new Date().toISOString(),
            });
            wChanged = true;
          }
        }
        if (wChanged) {
          writeJsonSafe('wallets.json', {
            customerWallets: Array.from(wMap.values()),
            walletTransactions: Array.from(tMap.values()),
          });
        }
      }

      // 6. Hydrate Addresses -> data/addresses.json & Prisma BuyerAddress
      const cloudAddresses = Array.isArray(addressesRes?.data) ? addressesRes!.data : [];
      if (cloudAddresses.length > 0) {
        const diskAddrs = readJsonSafe<any[]>('addresses.json', []);
        const addrMap = new Map<string, any>(diskAddrs.map((a) => [String(a.id), a]));
        let addrChanged = false;
        for (const a of cloudAddresses) {
          if (!a?.id) continue;
          if (!addrMap.has(String(a.id))) {
            addrMap.set(String(a.id), {
              id: String(a.id),
              customerEmail: String(a.customer_email || '').toLowerCase(),
              storeId: normalizeTenantStoreId(a.store_id, 'artisancrafts'),
              label: String(a.label || 'Home'),
              recipientName: String(a.recipient_name || ''),
              phone: String(a.phone || ''),
              addressLine1: String(a.address_line1 || ''),
              addressLine2: String(a.address_line2 || ''),
              landmark: String(a.landmark || ''),
              city: String(a.city || ''),
              state: String(a.state || ''),
              postalCode: String(a.pincode || ''),
              country: 'India',
              isDefault: Boolean(a.is_default),
              createdAt: a.created_at || new Date().toISOString(),
              updatedAt: a.updated_at || new Date().toISOString(),
            });
            addrChanged = true;
          }
        }
        if (addrChanged) writeJsonSafe('addresses.json', Array.from(addrMap.values()));
      }

      // 7. Hydrate Customer Reviews -> data/seller-feedback.json
      const cloudReviews = Array.isArray(reviewsRes?.data) ? reviewsRes!.data : [];
      if (cloudReviews.length > 0) {
        const fbAll = readJsonSafe<Record<string, any>>('seller-feedback.json', {});
        let fbChanged = false;
        for (const r of cloudReviews) {
          const sid = normalizeTenantStoreId(r.store_id, 'artisancrafts');
          if (!fbAll[sid]) {
            fbAll[sid] = {
              storeId: sid,
              reviews: [],
              reminders: [],
              customerPoints: {},
              settings: {
                autoRemindOnDelivery: true,
                reminderDelayHours: 24,
                channelsEnabled: { notification: true, email: true, mobile: true },
                bonusPointsPerReview: 50,
                verifiedBonusPoints: 25,
                autoApproveMinRating: 4,
              },
              updatedAt: new Date().toISOString(),
            };
          }
          if (!fbAll[sid].reviews.some((existing: any) => existing.id === r.id)) {
            fbAll[sid].reviews.push({
              id: String(r.id),
              storeId: sid,
              productId: r.product_id || undefined,
              productTitle: String(r.title || 'Verified Product'),
              orderNumber: r.order_id || undefined,
              customerName: String(r.customer_name || 'Customer'),
              customerEmail: String(r.customer_email || '').toLowerCase(),
              rating: Number(r.overall_rating || 5),
              title: String(r.title || ''),
              comment: String(r.comment || ''),
              verifiedPurchase: Boolean(r.verified_purchase),
              status: String(r.status || 'APPROVED') === 'APPROVED' ? 'PUBLISHED' : 'PENDING',
              bonusPointsAwarded: 50,
              createdAt: r.created_at || new Date().toISOString(),
              updatedAt: r.created_at || new Date().toISOString(),
            });
            fbChanged = true;
          }
        }
        if (fbChanged) writeJsonSafe('seller-feedback.json', fbAll);
      }

      // 8. Hydrate Support Tickets & Warranties
      const cloudTickets = Array.isArray(ticketsRes?.data) ? ticketsRes!.data : [];
      if (cloudTickets.length > 0) {
        const supAll = readJsonSafe<Record<string, any>>('seller-support.json', {});
        let supChanged = false;
        for (const t of cloudTickets) {
          const sid = normalizeTenantStoreId(t.store_id, 'artisancrafts');
          if (!supAll[sid]) supAll[sid] = { storeId: sid, conversations: [], updatedAt: new Date().toISOString() };
          if (!supAll[sid].conversations.some((c: any) => c.id === t.id)) {
            supAll[sid].conversations.push({
              id: String(t.id),
              ticketNumber: String(t.ticket_number || t.id),
              storeId: sid,
              customerEmail: String(t.customer_email || '').toLowerCase(),
              customerName: String(t.customer_name || ''),
              customerPhone: t.customer_phone || '',
              category: t.category || 'GENERAL',
              orderId: t.order_id || undefined,
              orderNumber: t.order_number || undefined,
              subject: String(t.subject || ''),
              description: String(t.description || ''),
              status: t.status || 'OPEN',
              priority: t.priority || 'NORMAL',
              slaHours: Number(t.sla_hours || 24),
              aiHandled: Boolean(t.ai_handled),
              messages: Array.isArray(t.messages) ? t.messages : [],
              createdAt: t.created_at || new Date().toISOString(),
              updatedAt: t.updated_at || new Date().toISOString(),
            });
            supChanged = true;
          }
        }
        if (supChanged) writeJsonSafe('seller-support.json', supAll);
      }

      const cloudWarranties = Array.isArray(warrantiesRes?.data) ? warrantiesRes!.data : [];
      if (cloudWarranties.length > 0) {
        const warList = readJsonSafe<any[]>('warranties.json', []);
        const wMap = new Map<string, any>(warList.map((w) => [String(w.id), w]));
        let wChanged = false;
        for (const w of cloudWarranties) {
          if (w?.id && !wMap.has(String(w.id))) {
            wMap.set(String(w.id), {
              id: String(w.id),
              warrantyCode: String(w.warranty_code || w.id),
              storeId: normalizeTenantStoreId(w.store_id, 'artisancrafts'),
              orderId: w.order_id || '',
              orderNumber: String(w.order_number || ''),
              productId: w.product_id || '',
              productTitle: String(w.product_title || ''),
              customerEmail: String(w.customer_email || '').toLowerCase(),
              customerName: String(w.customer_name || ''),
              giCertified: Boolean(w.gi_certified),
              giCertificateNumber: w.gi_certificate_number || '',
              coverageMonths: Number(w.coverage_months || 24),
              validUntil: w.valid_until || new Date(Date.now() + 365 * 86400000).toISOString(),
              status: w.status || 'ACTIVE',
              claimsCount: Number(w.claims_count || 0),
              claimsHistory: Array.isArray(w.claims_history) ? w.claims_history : [],
              createdAt: w.created_at || new Date().toISOString(),
              updatedAt: w.created_at || new Date().toISOString(),
            });
            wChanged = true;
          }
        }
        if (wChanged) writeJsonSafe('warranties.json', Array.from(wMap.values()));
      }

      // 9. Hydrate Products -> Prisma Product & data/db.json
      const cloudProducts = Array.isArray(productsRes?.data) ? productsRes!.data : [];
      if (cloudProducts.length > 0) {
        const dbJson = readJsonSafe<any>('db.json', {});
        const diskProds = Array.isArray(dbJson.products) ? dbJson.products : [];
        const byProdId = new Map<string, any>(diskProds.map((p: any) => [String(p.id), p]));
        let prodChanged = false;
        for (const p of cloudProducts) {
          if (!p?.id) continue;
          const sid = normalizeTenantStoreId(p.store_id, 'artisancrafts');
          if (!byProdId.has(String(p.id))) {
            byProdId.set(String(p.id), {
              id: String(p.id),
              storeId: sid,
              title: String(p.title || 'Product'),
              sku: String(p.sku || `SKU-${p.id}`),
              basePrice: Number(p.base_price || 0),
              baseMrp: p.base_mrp ? Number(p.base_mrp) : undefined,
              stockQuantity: Number(p.stock_quantity ?? 0),
              lowStockThreshold: Number(p.low_stock_threshold ?? 5),
              category: String(p.category || 'General'),
              tags: Array.isArray(p.tags) ? p.tags : [],
              images: Array.isArray(p.images) ? p.images : [],
              videoUrl: p.video_url || undefined,
              status: p.status || 'ACTIVE',
              createdAt: p.created_at || new Date().toISOString(),
            });
            prodChanged = true;
          }
          try {
            const existingP = await prisma.product.findUnique({ where: { id: String(p.id) } });
            if (!existingP) {
              const slugVal = `${String(p.title || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${String(p.id).slice(-6)}`;
              await prisma.product.create({
                data: {
                  id: String(p.id),
                  storeId: sid,
                  name: String(p.title || 'Product'),
                  slug: slugVal,
                  description: '',
                  price: Math.round(Number(p.base_price || 0) * 100),
                  comparePrice: p.base_mrp ? Math.round(Number(p.base_mrp) * 100) : null,
                  images: JSON.stringify(Array.isArray(p.images) ? p.images : []),
                  category: String(p.category || 'General'),
                  tags: JSON.stringify(Array.isArray(p.tags) ? p.tags : []),
                  active: p.status !== 'BLOCKED',
                },
              });
            }
          } catch {}
        }
        if (prodChanged) {
          dbJson.products = Array.from(byProdId.values());
          writeJsonSafe('db.json', dbJson);
        }
      }

      lastHydratedAt = Date.now();
      return true;
    } catch (err) {
      console.warn('[SupabaseHydration] Hydration warning:', err);
      return false;
    } finally {
      inFlightHydration = null;
    }
  })();

  return inFlightHydration;
}

/**
 * Persists SuperAdmin KV overrides (user blocks, store status, escrow, privacy)
 * into Supabase `store_settings` under `store_id = '__platform_admin__'`.
 */
export async function syncPlatformAdminStateToSupabase(
  sectionKey: string,
  entryKey: string,
  entryValue: unknown
): Promise<void> {
  if (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') return;
  if (!isSupabaseConfigured() || !supabaseAdmin) return;
  try {
    const { data: existing } = await supabaseAdmin
      .from('store_settings')
      .select('settings')
      .eq('store_id', 'store_artisan_01')
      .maybeSingle();
    const prev = (existing?.settings && typeof existing.settings === 'object' ? existing.settings : {}) as Record<string, any>;
    const prevAdmin = (prev._platformAdmin && typeof prev._platformAdmin === 'object' ? prev._platformAdmin : {}) as Record<string, any>;
    const nextSection =
      entryKey === '__replace__'
        ? entryValue
        : {
            ...(prevAdmin[sectionKey] && typeof prevAdmin[sectionKey] === 'object' ? prevAdmin[sectionKey] : {}),
            [entryKey]: entryValue,
          };
    const { error } = await supabaseAdmin.from('store_settings').upsert(
      {
        store_id: 'store_artisan_01',
        settings: {
          ...prev,
          _platformAdmin: {
            ...prevAdmin,
            [sectionKey]: nextSection,
            updatedAt: new Date().toISOString(),
          },
          updatedAt: new Date().toISOString(),
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'store_id' }
    );
    if (error) console.warn('[PlatformAdminSync] store_settings upsert notice:', error.message);
  } catch (err) {
    console.warn('[PlatformAdminSync] warning:', err);
  }
}
