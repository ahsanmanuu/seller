/**
 * External Data Sync Service (Flow 13)
 *
 * Supported Resources:
 *   - store details
 *   - products
 *   - categories
 *   - collections
 *   - customers
 *   - orders
 *   - transactions
 *   - shipments
 *
 * Sync Modes:
 *   - Push: External page calls API/webhook
 *   - Pull: Platform fetches external API on schedule
 *   - File Import: CSV/JSON upload
 *
 * Algorithm per incoming record:
 *   1. Validate schema against Zod resource schema
 *   2. Find external source
 *   3. Find mapping by external_id
 *   4. Compute payload hash (canonical SHA-256)
 *   5. If unchanged: skip
 *   6. Check conflicts:
 *      - If manual conflict strategy: store in sync_conflicts, emit sync.conflict_detected
 *      - Else: last-write-wins (default)
 *   7. Upsert internal table
 *   8. Update mapping
 *   9. Emit resource events
 *   10. Log sync run summary & emit sync.completed
 */

import crypto from 'crypto';
import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';
import { CustomerService } from './customerService.js';
import { TransactionService } from './transactionService.js';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { logger } from '../observability/logger.js';
import {
  ExternalResource,
  SyncMode,
  ConflictStrategy,
  ExternalSourceRecord,
  ExternalMappingRecord,
  SyncRunRecord,
  SyncConflictRecord,
} from '../db/schema.js';
import {
  externalStoreSchema,
  externalProductSchema,
  externalCategorySchema,
  externalCollectionSchema,
  externalCustomerSchema,
  externalOrderSchema,
  externalTransactionSchema,
  externalShipmentSchema,
} from '../schemas/externalSyncSchemas.js';

export interface ExecuteSyncOptions {
  storeId: string;
  sourceName?: string;
  sourceId?: string;
  resource: ExternalResource;
  records: any[];
  mode: SyncMode;
  idempotencyKey?: string;
  conflictStrategy?: ConflictStrategy;
  hmacSignature?: string;
  rawBody?: string;
}

export class ExternalSyncService {
  /**
   * Resource Schema Mapping
   */
  private static getValidator(resource: ExternalResource) {
    switch (resource) {
      case 'store-details':
        return externalStoreSchema;
      case 'products':
        return externalProductSchema;
      case 'categories':
        return externalCategorySchema;
      case 'collections':
        return externalCollectionSchema;
      case 'customers':
        return externalCustomerSchema;
      case 'orders':
        return externalOrderSchema;
      case 'transactions':
        return externalTransactionSchema;
      case 'shipments':
        return externalShipmentSchema;
      default:
        throw new Error(`Unsupported sync resource: ${resource}`);
    }
  }

  /**
   * Compute a deterministic canonical SHA-256 hash of any payload.
   * Recursively sorts object keys so {a:1, b:2} and {b:2, a:1} produce identical hashes.
   */
  public static computePayloadHash(payload: any): string {
    const canonicalize = (obj: any): any => {
      if (obj === null || typeof obj !== 'object') return obj;
      if (Array.isArray(obj)) return obj.map(canonicalize);
      const sortedKeys = Object.keys(obj).sort();
      const result: Record<string, any> = {};
      for (const k of sortedKeys) {
        // Exclude transient timestamp/id fields that change without content modification
        if (k === 'updated_at' || k === 'last_synced_at' || k === 'synced_at') continue;
        result[k] = canonicalize(obj[k]);
      }
      return result;
    };

    const canonicalJson = JSON.stringify(canonicalize(payload));
    return crypto.createHash('sha256').update(canonicalJson).digest('hex');
  }

  /**
   * Validate HMAC signature (hex digest of HMAC-SHA256(secret, rawBody)).
   */
  public static validateHmac(secret: string, body: string, signature: string | undefined): boolean {
    if (!secret || !signature) return false;
    try {
      const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
      return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
    } catch {
      return false;
    }
  }

  /**
   * Find or create external source definition.
   */
  public static async resolveExternalSource(
    storeId: string,
    sourceName: string,
    options: Partial<ExternalSourceRecord> = {}
  ): Promise<ExternalSourceRecord> {
    let source = db.externalSources.find(
      (s: any) => s.storeId === storeId && s.name.toLowerCase() === sourceName.toLowerCase()
    );

    const now = new Date().toISOString();
    if (!source) {
      const sourceId = `src_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
      source = {
        id: sourceId,
        storeId,
        name: sourceName,
        type: options.type || 'push',
        endpointUrl: options.endpointUrl,
        pullSchedule: options.pullSchedule,
        hmacSecret: options.hmacSecret || '',
        apiKey: options.apiKey,
        headers: options.headers || {},
        conflictStrategy: options.conflictStrategy || 'last_write_wins',
        isActive: options.isActive !== false,
        createdAt: now,
        updatedAt: now,
      };
      db.externalSources.push(source);
      db.save();
    } else if (options.hmacSecret || options.endpointUrl || options.conflictStrategy) {
      if (options.hmacSecret) source.hmacSecret = options.hmacSecret;
      if (options.endpointUrl) source.endpointUrl = options.endpointUrl;
      if (options.conflictStrategy) source.conflictStrategy = options.conflictStrategy;
      source.updatedAt = now;
      db.save();
    }

    return source;
  }

  /**
   * Core Sync Engine: Runs the exact required algorithm for each record.
   */
  public static async executeSync(options: ExecuteSyncOptions): Promise<SyncRunRecord> {
    const {
      storeId,
      resource,
      records,
      mode,
      idempotencyKey,
      hmacSignature,
      rawBody,
    } = options;

    const startTime = Date.now();
    const now = new Date().toISOString();

    // 1. Resolve External Source
    const sourceName = options.sourceName || 'external_system';
    const source = options.sourceId
      ? db.externalSources.find((s: any) => s.id === options.sourceId && s.storeId === storeId) ||
        (await this.resolveExternalSource(storeId, sourceName))
      : await this.resolveExternalSource(storeId, sourceName);

    // 2. Validate HMAC if secret is configured
    if (source.hmacSecret && rawBody && hmacSignature) {
      const isValid = this.validateHmac(source.hmacSecret, rawBody, hmacSignature);
      if (!isValid) {
        throw new Error('Invalid HMAC signature for external source');
      }
    }

    // 3. Idempotency Check: return existing completed run if already processed
    if (idempotencyKey) {
      const existingRun = db.externalSyncRuns.find(
        (r: any) =>
          r.storeId === storeId &&
          r.sourceId === source.id &&
          r.idempotencyKey === idempotencyKey &&
          r.status === 'completed'
      );
      if (existingRun) {
        return existingRun;
      }
    }

    // 4. Initialize Sync Run
    const runId = `sync_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const effectiveConflictStrategy =
      options.conflictStrategy || source.conflictStrategy || 'last_write_wins';

    await emit('sync.started', {
      runId,
      storeId,
      sourceId: source.id,
      sourceName: source.name,
      resource,
      mode,
      totalRecords: records.length,
    });

    let imported = 0;
    let updated = 0;
    let skipped = 0;
    let conflicts = 0;
    const errors: string[] = [];
    const results: SyncRunRecord['results'] = [];

    const validator = this.getValidator(resource);

    // 5. Algorithm: for each incoming record
    for (const rawRecord of records) {
      const extId = String(rawRecord?.external_id || rawRecord?.id || '');

      try {
        // Step A: validate schema
        const parseResult = validator.safeParse(rawRecord);
        if (!parseResult.success) {
          const errDetail = parseResult.error.issues
            .map((i: any) => `${i.path.join('.')}: ${i.message}`)
            .join('; ');
          const errMsg = `Record #${extId || '?'}: ${errDetail}`;
          errors.push(errMsg);
          results.push({ externalId: extId, action: 'error', error: errMsg });
          continue;
        }

        const validRecord = parseResult.data as any;
        const externalId = validRecord.external_id;

        // Step B: find mapping by external_id
        const mapping = db.externalRecords.find(
          (m: any) =>
            m.storeId === storeId &&
            m.sourceId === source.id &&
            m.resource === resource &&
            m.externalId === externalId
        );

        // Step C: compute payload hash
        const checksum = this.computePayloadHash(validRecord);

        // Step D: if unchanged -> skip
        if (mapping && mapping.checksum === checksum) {
          skipped++;
          results.push({
            externalId,
            internalId: mapping.internalId,
            action: 'skipped',
          });
          continue;
        }

        // Step E: Conflict handling
        let internalId = mapping?.internalId;
        const currentInternal = internalId ? this.findInternalEntity(storeId, resource, internalId) : null;

        if (mapping && currentInternal && effectiveConflictStrategy === 'manual') {
          // Detect if internal entity was independently modified
          const currentHash = this.computePayloadHash(currentInternal);
          if (currentHash !== mapping.checksum) {
            // Conflicting change detected! Store in sync_conflicts and await manual review
            conflicts++;
            const conflictId = `conf_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
            const conflictRecord: SyncConflictRecord = {
              id: conflictId,
              storeId,
              sourceId: source.id,
              resource,
              externalId,
              internalId,
              incomingPayload: validRecord,
              currentPayload: currentInternal,
              status: 'pending',
              createdAt: now,
            };
            db.syncConflicts.push(conflictRecord);
            db.save();

            await emit('sync.conflict_detected', {
              conflictId,
              storeId,
              resource,
              externalId,
              internalId,
            });

            results.push({
              externalId,
              internalId,
              action: 'conflict',
              error: 'Conflict detected: manual resolution required',
            });
            continue;
          }
        }

        // Step F: upsert internal table
        const upsertResult = await this.upsertResource({
          storeId,
          resource,
          record: validRecord,
          existingInternalId: internalId,
          sourceName: source.name,
        });

        internalId = upsertResult.internalId;
        const isUpdate = Boolean(mapping);

        // Step G: update mapping
        if (mapping) {
          mapping.checksum = checksum;
          mapping.lastSyncedAt = now;
          mapping.updatedAt = now;
          mapping.internalId = internalId;
        } else {
          const mappingId = `map_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
          const newMapping: ExternalMappingRecord = {
            id: mappingId,
            storeId,
            sourceId: source.id,
            resource,
            externalId,
            internalId,
            checksum,
            lastSyncedAt: now,
            createdAt: now,
            updatedAt: now,
          };
          db.externalRecords.push(newMapping);
        }
        db.save();

        if (isUpdate) {
          updated++;
          results.push({ externalId, internalId, action: 'updated' });
        } else {
          imported++;
          results.push({ externalId, internalId, action: 'imported' });
        }

        // Step H: emit resource event
        const eventName = isUpdate ? `${resource}.updated` : `${resource}.imported`;
        await emit(eventName as any, {
          storeId,
          resource,
          externalId,
          internalId,
          source: source.name,
        });
      } catch (err: any) {
        errors.push(`Record ${extId}: ${err.message}`);
        results.push({ externalId: extId, action: 'error', error: err.message });
      }
    }

    // 6. Log Sync Run Summary
    const durationMs = Date.now() - startTime;
    const finalStatus: SyncRunRecord['status'] =
      errors.length > 0 && imported === 0 && updated === 0
        ? 'failed'
        : errors.length > 0
        ? 'partial'
        : 'completed';

    const syncRun: SyncRunRecord = {
      id: runId,
      storeId,
      sourceId: source.id,
      resource,
      mode,
      status: finalStatus,
      idempotencyKey,
      totalRecords: records.length,
      imported,
      updated,
      skipped,
      conflicts,
      errors,
      results,
      startedAt: now,
      finishedAt: new Date().toISOString(),
      durationMs,
    };

    db.externalSyncRuns.push(syncRun);
    source.lastSyncedAt = new Date().toISOString();
    db.save();

    // Supabase sync
    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('external_sync_runs').insert({
          id: syncRun.id,
          store_id: syncRun.storeId,
          source_id: syncRun.sourceId,
          resource: syncRun.resource,
          mode: syncRun.mode,
          status: syncRun.status,
          idempotency_key: syncRun.idempotencyKey,
          total_records: syncRun.totalRecords,
          imported: syncRun.imported,
          updated: syncRun.updated,
          skipped: syncRun.skipped,
          conflicts: syncRun.conflicts,
          errors: syncRun.errors,
          started_at: syncRun.startedAt,
          finished_at: syncRun.finishedAt,
          duration_ms: syncRun.durationMs,
        });
      } catch (err: any) {
        logger.warn('Failed to persist sync run to Supabase', { error: err?.message });
      }
    }

    const completedEvent = finalStatus === 'failed' ? 'sync.failed' : 'sync.completed';
    await emit(completedEvent as any, {
      runId,
      storeId,
      sourceId: source.id,
      resource,
      mode,
      status: finalStatus,
      imported,
      updated,
      skipped,
      conflicts,
      durationMs,
    });

    return syncRun;
  }

  /**
   * Helper: Find internal entity for conflict checking
   */
  private static findInternalEntity(storeId: string, resource: ExternalResource, internalId: string): any {
    switch (resource) {
      case 'store-details':
        return db.stores.find((s: any) => s.id === internalId);
      case 'products':
        return db.products.find((p: any) => p.id === internalId && p.storeId === storeId);
      case 'categories':
        return (db.categories || []).find((c: any) => c.id === internalId);
      case 'collections':
        return (db.collections || []).find((c: any) => c.id === internalId && c.storeId === storeId);
      case 'customers':
        return db.customers.find((c: any) => c.id === internalId && c.storeId === storeId);
      case 'orders':
        return db.orders.find((o: any) => o.id === internalId && o.storeId === storeId);
      case 'transactions':
        return db.transactions.find((t: any) => t.id === internalId && t.storeId === storeId);
      case 'shipments':
        return db.shipments.find((s: any) => s.id === internalId && s.storeId === storeId);
      default:
        return null;
    }
  }

  /**
   * Internal entity upsert dispatch for all 8 supported resources.
   */
  private static async upsertResource(params: {
    storeId: string;
    resource: ExternalResource;
    record: any;
    existingInternalId?: string;
    sourceName: string;
  }): Promise<{ internalId: string }> {
    const { storeId, resource, record, existingInternalId, sourceName } = params;
    const now = new Date().toISOString();

    switch (resource) {
      // 1. Store Details
      case 'store-details': {
        const targetId = existingInternalId || storeId;
        let store: any = db.stores.find((s: any) => s.id === targetId || s.slug === record.slug);
        if (store) {
          Object.assign(store, {
            name: record.name,
            slug: record.slug || store.slug,
            category: record.category || store.category,
            categorySlug: record.categorySlug || store.categorySlug,
            description: record.description ?? store.description,
            customDomain: record.customDomain ?? store.customDomain,
            gstin: record.gstin ?? store.gstin,
            pan: record.pan ?? store.pan,
            status: record.status || store.status,
            themeId: record.themeId || store.themeId,
            settings: { ...(store.settings || {}), ...(record.settings || {}) },
            updatedAt: now,
          });
        } else {
          store = {
            id: targetId,
            name: record.name,
            slug: record.slug || `store-${Date.now().toString(36)}`,
            category: record.category || 'General',
            categorySlug: record.categorySlug || 'general',
            status: record.status || 'ACTIVE',
            ownerId: 'seller_master',
            bankAccountVerified: true,
            customDomain: record.customDomain,
            gstin: record.gstin || '',
            pan: record.pan || '',
            themeId: record.themeId || 'royal-jaipur',
            settings: record.settings || {},
            createdAt: now,
            updatedAt: now,
          };
          db.stores.push(store);
        }
        db.save();
        return { internalId: store.id };
      }

      // 2. Products
      case 'products': {
        const handle =
          record.handle ||
          record.title
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-');

        let product: any = existingInternalId
          ? db.products.find((p: any) => p.id === existingInternalId)
          : db.products.find((p: any) => p.storeId === storeId && p.handle === handle);

        const variants = (record.variants || []).map((v: any, i: number) => ({
          id: v.external_id ? `var_${v.external_id}` : `var_${Date.now().toString(36)}_${i}`,
          externalId: v.external_id,
          sku: v.sku || `SKU-${Date.now()}-${i}`,
          name: v.name || 'Default Variant',
          price: v.price ?? (record.pricing?.base_price || 0),
          stockQuantity: v.stock_quantity ?? (record.inventory || 0),
          options: v.options || {},
        }));

        const media = (record.images || []).map((img: any) => img.url);

        if (product) {
          Object.assign(product, {
            title: record.title,
            handle,
            description: record.description ?? product.description,
            category: record.category ?? product.category,
            collections: record.collections ?? product.collections,
            media: media.length > 0 ? media : product.media,
            pricing: {
              basePrice: record.pricing?.base_price ?? product.pricing?.basePrice ?? 0,
              salePrice: record.pricing?.sale_price ?? product.pricing?.salePrice ?? null,
            },
            variants: variants.length > 0 ? variants : product.variants,
            inventory: record.inventory ?? product.inventory,
            seo: record.seo ?? product.seo,
            status: record.status ?? product.status,
            updatedAt: now,
          });
        } else {
          const productId = `prod_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
          product = {
            id: productId,
            storeId,
            title: record.title,
            handle,
            description: record.description || '',
            category: record.category || 'General',
            collections: record.collections || [],
            media,
            pricing: {
              basePrice: record.pricing?.base_price || 0,
              salePrice: record.pricing?.sale_price || null,
            },
            variants,
            inventory: record.inventory || 0,
            seo: record.seo || { title: record.title, description: (record.description || '').slice(0, 160) },
            status: record.status || 'ACTIVE',
            importedFrom: sourceName.toUpperCase(),
            orderCount: 0,
            totalRevenueInr: 0,
            createdAt: now,
            updatedAt: now,
          };
          db.products.push(product);
        }
        db.save();
        return { internalId: product.id };
      }

      // 3. Categories
      case 'categories': {
        if (!db.categories) db.categories = [];
        const slug =
          record.slug ||
          record.name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-');

        let category: any = existingInternalId
          ? db.categories.find((c: any) => c.id === existingInternalId)
          : db.categories.find((c: any) => c.slug === slug);

        if (category) {
          Object.assign(category, {
            name: record.name,
            slug,
            description: record.description ?? category.description,
            parentId: record.parent_id ?? category.parentId,
            imageUrl: record.image_url ?? category.imageUrl,
            isActive: record.is_active ?? category.isActive,
            updatedAt: now,
          });
        } else {
          const catId = `cat_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
          category = {
            id: catId,
            name: record.name,
            slug,
            icon: 'folder',
            description: record.description || '',
            storeCount: 0,
            featuredStoreSlugs: [],
            parentId: record.parent_id,
            imageUrl: record.image_url,
            isActive: record.is_active !== false,
            createdAt: now,
            updatedAt: now,
          };
          db.categories.push(category);
        }
        db.save();
        return { internalId: category.id };
      }

      // 4. Collections
      case 'collections': {
        if (!db.collections) db.collections = [];
        const slug =
          record.slug ||
          record.name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-');

        let collection = existingInternalId
          ? db.collections.find((c: any) => c.id === existingInternalId)
          : db.collections.find((c: any) => c.storeId === storeId && c.slug === slug);

        if (collection) {
          Object.assign(collection, {
            name: record.name,
            slug,
            description: record.description ?? collection.description,
            productIds: record.product_ids ?? collection.productIds,
            imageUrl: record.image_url ?? collection.imageUrl,
            isPublished: record.is_published ?? collection.isPublished,
            updatedAt: now,
          });
        } else {
          const colId = `col_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
          collection = {
            id: colId,
            storeId,
            name: record.name,
            slug,
            description: record.description || '',
            productIds: record.product_ids || [],
            imageUrl: record.image_url,
            isPublished: record.is_published !== false,
            createdAt: now,
            updatedAt: now,
          };
          db.collections.push(collection);
        }
        db.save();
        return { internalId: collection.id };
      }

      // 5. Customers (delegates to CustomerService for CRM, LTV, GDPR)
      case 'customers': {
        const result = await CustomerService.upsertIngestedCustomer(storeId, {
          name: record.name,
          email: record.email,
          phone: record.phone,
          city: record.city,
          state: record.state,
          pincode: record.pincode,
          address: record.address,
          addresses: record.addresses,
          notes: record.notes,
          tags: record.tags,
          marketingConsent: record.marketingConsent,
          totalSpent: record.lifetimeValue,
        });
        return { internalId: result.customer.id };
      }

      // 6. Orders
      case 'orders': {
        let order: any = existingInternalId
          ? db.orders.find((o: any) => o.id === existingInternalId)
          : db.orders.find(
              (o: any) =>
                o.storeId === storeId &&
                ((record.order_number && o.orderNumber === record.order_number) || o.id === record.external_id)
            );

        const items = record.items.map((it: any, i: number) => ({
          id: `item_${Date.now()}_${i}`,
          title: it.title,
          sku: it.sku || `SKU-${i}`,
          quantity: it.quantity,
          unitPrice: it.unit_price,
          totalPrice: Number((it.quantity * it.unit_price).toFixed(2)),
        }));

        if (order) {
          Object.assign(order, {
            customer: record.customer,
            items,
            totalAmount: record.total,
            total: record.total,
            subtotal: record.subtotal ?? record.total,
            taxAmount: record.tax || 0,
            shippingFee: record.shipping || 0,
            discount: record.discount || 0,
            paymentMethod: record.payment_method || order.paymentMethod,
            paymentStatus: record.payment_status || order.paymentStatus,
            orderStatus: record.order_status || order.orderStatus,
            updatedAt: now,
          });
        } else {
          const orderId = `ord_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
          order = {
            id: orderId,
            orderNumber: record.order_number || `ORD-${Date.now().toString().slice(-6)}`,
            storeId,
            customer: record.customer,
            customerEmail: record.customer?.email,
            items,
            totalAmount: record.total,
            total: record.total,
            subtotal: record.subtotal || record.total,
            taxAmount: record.tax || 0,
            shippingFee: record.shipping || 0,
            discount: record.discount || 0,
            paymentMethod: record.payment_method || 'UPI',
            paymentStatus: record.payment_status || 'paid',
            orderStatus: record.order_status || 'CONFIRMED',
            fraudScore: { score: 0, reasons: [], isApproved: true },
            createdAt: now,
            updatedAt: now,
          };
          db.orders.push(order);
        }
        db.save();
        return { internalId: order.id };
      }

      // 7. Transactions
      case 'transactions': {
        let txn = existingInternalId
          ? db.transactions.find((t: any) => t.id === existingInternalId)
          : null;

        if (txn) {
          Object.assign(txn, {
            amount: record.amount,
            status: record.status || txn.status,
            description: record.description || txn.description,
            metadata: record.metadata || txn.metadata,
          });
          db.save();
          return { internalId: txn.id };
        } else {
          const newTxn = await TransactionService.recordTransaction({
            storeId,
            orderId: record.order_id,
            type: (record.type || 'payment').toLowerCase(),
            amount: record.amount,
            currency: record.currency || 'INR',
            description: record.description || `Synced transaction ${record.external_id}`,
            status: (record.status || 'completed').toLowerCase(),
            metadata: record.metadata || {},
          });
          return { internalId: newTxn.id };
        }
      }

      // 8. Shipments
      case 'shipments': {
        let shipment = existingInternalId
          ? db.shipments.find((s: any) => s.id === existingInternalId)
          : db.shipments.find(
              (s: any) => s.storeId === storeId && s.trackingNumber === record.tracking_number
            );

        if (shipment) {
          Object.assign(shipment, {
            carrier: record.carrier,
            trackingNumber: record.tracking_number,
            trackingUrl: record.tracking_url ?? shipment.trackingUrl,
            status: record.status,
            estimatedDelivery: record.estimated_delivery ?? shipment.estimatedDelivery,
            actualDelivery: record.actual_delivery ?? shipment.actualDelivery,
            events: record.events || shipment.events,
            updatedAt: now,
          });
        } else {
          const shipId = `shp_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
          shipment = {
            id: shipId,
            storeId,
            orderId: record.order_id,
            carrier: record.carrier,
            trackingNumber: record.tracking_number,
            trackingUrl: record.tracking_url,
            status: record.status || 'SHIPPED',
            estimatedDelivery: record.estimated_delivery,
            actualDelivery: record.actual_delivery,
            events: record.events || [
              { status: record.status || 'SHIPPED', timestamp: now, notes: 'Shipment ingested from external system' },
            ],
            createdAt: now,
            updatedAt: now,
          };
          db.shipments.push(shipment);
        }
        db.save();
        return { internalId: shipment.id };
      }

      default:
        throw new Error(`Unsupported resource type: ${resource}`);
    }
  }

  // =========================================================================
  // SYNC MODES
  // =========================================================================

  /**
   * PUSH Sync: External page or webhook delivers records.
   */
  public static async syncPush(params: {
    storeId: string;
    sourceName: string;
    resource: ExternalResource;
    records: any[];
    idempotencyKey?: string;
    conflictStrategy?: ConflictStrategy;
    hmacSignature?: string;
    rawBody?: string;
  }): Promise<SyncRunRecord> {
    return this.executeSync({
      storeId: params.storeId,
      sourceName: params.sourceName,
      resource: params.resource,
      records: params.records,
      mode: 'push',
      idempotencyKey: params.idempotencyKey,
      conflictStrategy: params.conflictStrategy,
      hmacSignature: params.hmacSignature,
      rawBody: params.rawBody,
    });
  }

  /**
   * PULL Sync: Platform fetches external API on schedule or manual trigger.
   */
  public static async syncPull(params: {
    storeId: string;
    sourceId: string;
    resource?: ExternalResource;
    overrideUrl?: string;
  }): Promise<SyncRunRecord> {
    const { storeId, sourceId, overrideUrl } = params;

    const source = db.externalSources.find(
      (s: any) => s.id === sourceId && s.storeId === storeId
    );
    if (!source) {
      throw new Error(`External source "${sourceId}" not found for store "${storeId}".`);
    }

    const endpoint = overrideUrl || source.endpointUrl;
    if (!endpoint) {
      throw new Error(`External source "${source.name}" has no endpointUrl configured for pull sync.`);
    }

    const targetResource = params.resource || 'products';

    // Fetch external data from API endpoint
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(source.headers || {}),
    };
    if (source.apiKey) {
      headers['Authorization'] = `Bearer ${source.apiKey}`;
      headers['x-api-key'] = source.apiKey;
    }

    const res = await fetch(endpoint, { headers });
    if (!res.ok) {
      throw new Error(`External pull API responded with HTTP ${res.status}: ${res.statusText}`);
    }

    const body = await res.json();
    const records = Array.isArray(body)
      ? body
      : Array.isArray(body.items)
      ? body.items
      : Array.isArray(body.data)
      ? body.data
      : Array.isArray(body[targetResource])
      ? body[targetResource]
      : [body];

    return this.executeSync({
      storeId,
      sourceId: source.id,
      sourceName: source.name,
      resource: targetResource,
      records,
      mode: 'pull',
    });
  }

  /**
   * FILE IMPORT Sync: Upload and parse CSV or JSON data.
   */
  public static async syncFileImport(params: {
    storeId: string;
    sourceName: string;
    resource: ExternalResource;
    fileContent: string;
    fileFormat: 'csv' | 'json';
    idempotencyKey?: string;
    conflictStrategy?: ConflictStrategy;
  }): Promise<SyncRunRecord> {
    const { storeId, sourceName, resource, fileContent, fileFormat } = params;

    let records: any[];
    if (fileFormat === 'json') {
      try {
        const parsed = JSON.parse(fileContent);
        records = Array.isArray(parsed) ? parsed : [parsed];
      } catch (err: any) {
        throw new Error(`Invalid JSON file content: ${err.message}`);
      }
    } else {
      records = this.parseCsv(fileContent);
    }

    return this.executeSync({
      storeId,
      sourceName,
      resource,
      records,
      mode: 'file_import',
      idempotencyKey: params.idempotencyKey,
      conflictStrategy: params.conflictStrategy,
    });
  }

  /**
   * In-Memory Robust CSV Parser
   * Handles quoted commas, escaped quotes, newlines inside cells, typed values.
   */
  public static parseCsv(csvText: string): any[] {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < csvText.length; i++) {
      const char = csvText[i];
      const nextChar = csvText[i + 1];

      if (char === '"' && inQuotes && nextChar === '"') {
        currentCell += '"';
        i++; // skip escaped quote
      } else if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if ((char === '\r' || char === '\n') && !inQuotes) {
        if (char === '\r' && nextChar === '\n') i++; // CRLF
        currentRow.push(currentCell.trim());
        currentCell = '';
        if (currentRow.some((c) => c !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
      } else {
        currentCell += char;
      }
    }

    if (currentCell.length > 0 || currentRow.length > 0) {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== '')) {
        rows.push(currentRow);
      }
    }

    if (rows.length < 2) return [];

    const headers = rows[0].map((h) => h.replace(/^"|"$/g, '').trim());
    const records: any[] = [];

    for (let i = 1; i < rows.length; i++) {
      const values = rows[i];
      const record: Record<string, any> = {};
      headers.forEach((header, idx) => {
        const raw = values[idx] ?? '';
        // Try type coercion
        if (raw.toLowerCase() === 'true') record[header] = true;
        else if (raw.toLowerCase() === 'false') record[header] = false;
        else if (raw !== '' && !isNaN(Number(raw)) && !/^0\d+/.test(raw)) {
          record[header] = Number(raw);
        } else if (raw.startsWith('{') || raw.startsWith('[')) {
          try {
            record[header] = JSON.parse(raw);
          } catch {
            record[header] = raw;
          }
        } else {
          record[header] = raw;
        }
      });
      records.push(record);
    }

    return records;
  }

  // =========================================================================
  // CONFLICT RESOLUTION
  // =========================================================================

  public static listConflicts(storeId: string, filters: { status?: 'pending' | 'resolved'; resource?: string } = {}) {
    let list = db.syncConflicts.filter((c: any) => c.storeId === storeId);
    if (filters.status) list = list.filter((c: any) => c.status === filters.status);
    if (filters.resource) list = list.filter((c: any) => c.resource === filters.resource);
    return list;
  }

  public static async resolveConflict(params: {
    conflictId: string;
    storeId: string;
    resolution: 'last_write_wins' | 'keep_current' | 'custom_merge';
    mergedPayload?: any;
    resolvedBy?: string;
  }): Promise<SyncConflictRecord> {
    const { conflictId, storeId, resolution, mergedPayload, resolvedBy } = params;
    const conflict = db.syncConflicts.find(
      (c: any) => c.id === conflictId && c.storeId === storeId
    );
    if (!conflict) {
      throw new Error(`Sync conflict "${conflictId}" not found for store "${storeId}".`);
    }

    const now = new Date().toISOString();
    const effectivePayload =
      resolution === 'last_write_wins'
        ? conflict.incomingPayload
        : resolution === 'custom_merge' && mergedPayload
        ? mergedPayload
        : conflict.currentPayload;

    if (resolution !== 'keep_current') {
      // Apply the chosen payload
      await this.upsertResource({
        storeId,
        resource: conflict.resource,
        record: effectivePayload,
        existingInternalId: conflict.internalId,
        sourceName: 'conflict_resolver',
      });

      // Update mapping checksum
      const mapping = db.externalRecords.find(
        (m: any) =>
          m.storeId === storeId &&
          m.resource === conflict.resource &&
          m.externalId === conflict.externalId
      );
      if (mapping) {
        mapping.checksum = this.computePayloadHash(effectivePayload);
        mapping.lastSyncedAt = now;
        mapping.updatedAt = now;
      }
    }

    conflict.status = 'resolved';
    conflict.resolutionStrategy = resolution;
    conflict.resolvedAt = now;
    conflict.resolvedBy = resolvedBy || 'seller_admin';
    db.save();

    await emit('sync.conflict_resolved', {
      conflictId,
      storeId,
      resource: conflict.resource,
      resolution,
    });

    return conflict;
  }

  // =========================================================================
  // QUERIES & SOURCES
  // =========================================================================

  public static listSources(storeId: string) {
    return db.externalSources.filter((s: any) => s.storeId === storeId);
  }

  public static listSyncRuns(storeId: string, limit = 50) {
    return db.externalSyncRuns
      .filter((r: any) => r.storeId === storeId)
      .slice(-limit)
      .reverse();
  }

  public static listMappings(storeId: string, resource?: ExternalResource) {
    let list = db.externalRecords.filter((m: any) => m.storeId === storeId);
    if (resource) list = list.filter((m: any) => m.resource === resource);
    return list;
  }
}
