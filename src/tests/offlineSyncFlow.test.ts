/**
 * Step 10 — Flow 22: Offline Editor + Sync Test Suite
 *
 * Verifies:
 *   1. Network Connectivity & Offline Detection:
 *        - Detect offline status
 *        - Prevents pushing queued mutations while offline
 *   2. Local DB Persistence & sync_queue Addition across ALL 11 Local Entities:
 *        1. stores
 *        2. pages
 *        3. themes
 *        4. routes
 *        5. navigation
 *        6. content_types
 *        7. content_entries
 *        8. functions
 *        9. hooks
 *       10. flows
 *       11. assets
 *   3. When Online: Push Queued Changes in FIFO order
 *   4. Conflict Algorithm:
 *        if (local.base_version == server.version) {
 *          apply patch
 *          increment server version
 *          mark status = 'synced'
 *        } else {
 *          create conflict
 *          show local vs server
 *          user chooses resolution
 *        }
 *   5. User Chooses Resolution (Conflict UI):
 *        - 'use_local': overrides server with local edits
 *        - 'use_server': discards local changes and reverts to server state
 *        - 'custom_merge': applies merged payload to both server and client
 *   6. Multi-Tenant Scoping & FIFO Queue Execution
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { EditorOfflineSyncService } from '../services/editorOfflineSyncService.js';
import { db } from '../db/database.js';

describe('Flow 22: Offline Editor + Sync', () => {
  const storeId = `store_offline_${Date.now()}`;
  const otherStoreId = `store_other_${Date.now()}`;
  const clientId = 'client_macbook_pro_01';

  beforeEach(() => {
    // Reset database arrays
    if (!db.stores) db.stores = [];
    if (!db.pages) db.pages = [];
    if (!db.themeVersions) db.themeVersions = [];
    if (!db.customRoutes) db.customRoutes = [];
    if (!db.navigations) db.navigations = [];
    if (!db.customSchemas) db.customSchemas = [];
    if (!db.contentEntries) db.contentEntries = [];
    if (!db.storeFunctions) db.storeFunctions = [];
    if (!db.storeHooks) db.storeHooks = [];
    if (!db.flows) db.flows = [];
    if (!db.assets) db.assets = [];
    EditorOfflineSyncService.clearLocalSync();

    // Seed test store
    db.stores.push({
      id: storeId,
      name: 'Artisan Treasures Offline',
      slug: storeId,
      ownerId: 'usr_admin',
      themeId: 'theme_default',
      themeConfig: {
        primaryColor: '#D97706',
        secondaryColor: '#4338CA',
        fontFamily: 'Cinzel',
        whatsappNumber: '919876543210',
      },
      metrics: { totalSales: 10000, totalOrders: 5, rating: 5, reviewCount: 10 },
      createdAt: new Date().toISOString(),
    } as any);
  });

  // =========================================================================
  // 1. NETWORK STATUS & OFFLINE DETECTION
  // =========================================================================

  it('Step 1: Detects offline state and blocks remote push until connectivity is restored', async () => {
    // Initially online
    assert.equal(EditorOfflineSyncService.isOnline(storeId), true);
    assert.equal(EditorOfflineSyncService.detectOffline(storeId), false);

    // Switch to offline
    EditorOfflineSyncService.setNetworkStatus(storeId, false);
    assert.equal(EditorOfflineSyncService.isOnline(storeId), false);
    assert.equal(EditorOfflineSyncService.detectOffline(storeId), true);

    // Record an offline change
    await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'stores',
      entityId: storeId,
      action: 'update',
      payload: { name: 'Artisan Treasures (Offline Draft)' },
      baseVersion: 1,
    });

    // Pushing while offline should be blocked
    const pushRes = await EditorOfflineSyncService.pushQueuedChanges(storeId);
    assert.equal(pushRes.success, false);
    assert.equal(pushRes.synced, 0);

    // Verify mutation is still in queue
    const queue = await EditorOfflineSyncService.getSyncQueue(storeId, 'queued');
    assert.equal(queue.length, 1);

    // Restore online connectivity
    EditorOfflineSyncService.setNetworkStatus(storeId, true);
    assert.equal(EditorOfflineSyncService.isOnline(storeId), true);
  });

  // =========================================================================
  // 2. ALL 11 LOCAL ENTITIES PERSIST TO LOCAL DB & QUEUE MUTATION
  // =========================================================================

  it('Step 2 & 3: Saves changes to local DB and queues mutations across ALL 11 entities', async () => {
    EditorOfflineSyncService.setNetworkStatus(storeId, false); // Offline mode

    // 1. stores
    const resStore = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'stores',
      entityId: storeId,
      action: 'update',
      payload: { description: 'Updated offline store description' },
      baseVersion: 1,
    });
    assert.equal(resStore.mutation.entityType, 'stores');
    assert.equal(db.stores.find((s) => s.id === storeId)?.description, 'Updated offline store description');

    // 2. pages
    const pageId = `page_about_${storeId}`;
    const resPage = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'pages',
      entityId: pageId,
      action: 'create',
      payload: { title: 'About Us', slug: 'about-us', blocks: [{ id: 'b1', type: 'text' }] },
      baseVersion: 0,
    });
    assert.equal(resPage.mutation.entityType, 'pages');
    assert.ok(db.pages.some((p: any) => p.id === pageId));

    // 3. themes
    const themeVersionId = `thv_autumn_${storeId}`;
    const resTheme = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'themes',
      entityId: themeVersionId,
      action: 'create',
      payload: { name: 'Autumn Royal', tokens: { colors: { primary: '#B45309' } } },
      baseVersion: 0,
    });
    assert.equal(resTheme.mutation.entityType, 'themes');
    assert.ok(db.themeVersions.some((t: any) => t.id === themeVersionId));

    // 4. routes
    const routeId = `route_contact_${storeId}`;
    const resRoute = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'routes',
      entityId: routeId,
      action: 'create',
      payload: { pattern: '/support', targetType: 'page', target: 'page_support' },
      baseVersion: 0,
    });
    assert.equal(resRoute.mutation.entityType, 'routes');
    assert.ok(db.customRoutes.some((r: any) => r.id === routeId));

    // 5. navigation
    const navId = `nav_header_${storeId}`;
    const resNav = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'navigation',
      entityId: navId,
      action: 'create',
      payload: { handle: 'main-menu', title: 'Main Navigation', items: [{ label: 'Home', url: '/' }] },
      baseVersion: 0,
    });
    assert.equal(resNav.mutation.entityType, 'navigation');
    assert.ok(db.navigations.some((n: any) => n.id === navId));

    // 6. content_types
    const schemaId = `schema_warranty_${storeId}`;
    const resSchema = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'content_types',
      entityId: schemaId,
      action: 'create',
      payload: { name: 'Warranties', slug: 'warranties', fields: [{ name: 'claimId', type: 'text' }] },
      baseVersion: 0,
    });
    assert.equal(resSchema.mutation.entityType, 'content_types');
    assert.ok(db.customSchemas.some((s: any) => s.id === schemaId));

    // 7. content_entries
    const entryId = `entry_w1_${storeId}`;
    const resEntry = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'content_entries',
      entityId: entryId,
      action: 'create',
      payload: { schemaId, data: { claimId: 'CLM-9099' } },
      baseVersion: 0,
    });
    assert.equal(resEntry.mutation.entityType, 'content_entries');
    assert.ok(db.contentEntries.some((e: any) => e.id === entryId));

    // 8. functions
    const fnId = `fn_discount_${storeId}`;
    const resFn = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'functions',
      entityId: fnId,
      action: 'create',
      payload: { name: 'calculateDiscount', slug: 'calc-disc', code: 'return { discount: 10 };' },
      baseVersion: 0,
    });
    assert.equal(resFn.mutation.entityType, 'functions');
    assert.ok(db.storeFunctions.some((f: any) => f.id === fnId));

    // 9. hooks
    const hookId = `hook_order_paid_${storeId}`;
    const resHook = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'hooks',
      entityId: hookId,
      action: 'create',
      payload: { name: 'Order Paid CRM', eventType: 'order.paid', targetType: 'webhook', target: 'https://api.crm.com' },
      baseVersion: 0,
    });
    assert.equal(resHook.mutation.entityType, 'hooks');
    assert.ok(db.storeHooks.some((h: any) => h.id === hookId));

    // 10. flows
    const flowId = `flow_vip_${storeId}`;
    const resFlow = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'flows',
      entityId: flowId,
      action: 'create',
      payload: { name: 'VIP Onboarding', triggerType: 'event', nodes: [{ id: 'n1', type: 'trigger' }] },
      baseVersion: 0,
    });
    assert.equal(resFlow.mutation.entityType, 'flows');
    assert.ok(db.flows.some((f: any) => f.id === flowId));

    // 11. assets
    const assetId = `asset_logo_${storeId}`;
    const resAsset = await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'assets',
      entityId: assetId,
      action: 'create',
      payload: { name: 'store-logo.png', url: 'https://cdn.example.com/logo.png', mimeType: 'image/png', sizeBytes: 10240 },
      baseVersion: 0,
    });
    assert.equal(resAsset.mutation.entityType, 'assets');
    assert.ok(db.assets.some((a: any) => a.id === assetId));

    // Verify all 11 mutations are queued in FIFO order
    const queued = await EditorOfflineSyncService.getSyncQueue(storeId, 'queued');
    assert.equal(queued.length, 11);
  });

  // =========================================================================
  // 3. CONFLICT ALGORITHM — HAPPY PATH (local.base_version == server.version)
  // =========================================================================

  it('Step 4 Happy Path: Applies clean patch when local.base_version == server.version', async () => {
    EditorOfflineSyncService.setNetworkStatus(storeId, true); // Online
    const pageId = `page_home_${storeId}`;

    // Establish initial server entity at version 1
    EditorOfflineSyncService.setServerEntity(storeId, 'pages', pageId, {
      id: pageId,
      title: 'Home Page',
      slug: 'home',
      version: 1,
    });

    // Seller branches from version 1 and makes offline changes
    await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'pages',
      entityId: pageId,
      action: 'update',
      payload: { title: 'Handcrafted Heritage Treasures (Updated Title)' },
      baseVersion: 1,
    });

    // Push changes
    const pushResult = await EditorOfflineSyncService.pushQueuedChanges(storeId);

    assert.equal(pushResult.success, true);
    assert.equal(pushResult.total, 1);
    assert.equal(pushResult.synced, 1);
    assert.equal(pushResult.conflicts, 0);

    // Verify server version was incremented to 2
    const serverVer = EditorOfflineSyncService.getServerEntityVersion(storeId, 'pages', pageId);
    assert.equal(serverVer, 2);

    // Verify server payload received patch
    const serverEntity = EditorOfflineSyncService.getServerEntity(storeId, 'pages', pageId);
    assert.equal(serverEntity.title, 'Handcrafted Heritage Treasures (Updated Title)');

    // Verify mutation status marked 'synced'
    const queue = await EditorOfflineSyncService.getSyncQueue(storeId);
    assert.equal(queue[0].status, 'synced');
    assert.equal(queue[0].serverVersion, 2);
    assert.ok(queue[0].appliedAt);
  });

  // =========================================================================
  // 4. CONFLICT ALGORITHM — CONFLICT PATH (local.base_version != server.version)
  // =========================================================================

  it('Step 4 Conflict Path: Detects conflict when local.base_version != server.version and creates diff', async () => {
    EditorOfflineSyncService.setNetworkStatus(storeId, true);
    const pageId = `page_contact_${storeId}`;

    // Server entity is initialized at version 1
    EditorOfflineSyncService.setServerEntity(storeId, 'pages', pageId, {
      id: pageId,
      title: 'Contact Concierge',
      supportPhone: '+91 11 22334455',
      supportEmail: 'care@artisan.com',
      version: 1,
    });

    // Client A branches at version 1 and edits offline
    await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'pages',
      entityId: pageId,
      action: 'update',
      payload: { supportPhone: '+91 99 88776655', footerNote: 'Offline Client A Note' },
      baseVersion: 1,
    });

    // Meanwhile, concurrent edit happens on server advancing it to version 2
    EditorOfflineSyncService.simulateServerUpdate(storeId, 'pages', pageId, {
      supportPhone: '+91 80 12345678',
      supportEmail: 'concierge@artisan.com',
    }, 2);

    assert.equal(EditorOfflineSyncService.getServerEntityVersion(storeId, 'pages', pageId), 2);

    // Client A comes online and pushes queued changes (baseVersion = 1 !== serverVersion = 2)
    const pushResult = await EditorOfflineSyncService.pushQueuedChanges(storeId);

    assert.equal(pushResult.success, false);
    assert.equal(pushResult.total, 1);
    assert.equal(pushResult.synced, 0);
    assert.equal(pushResult.conflicts, 1);

    // Verify conflict record created with local vs server diff
    const conflicts = await EditorOfflineSyncService.listConflicts(storeId, 'pending');
    assert.equal(conflicts.length, 1);

    const conflict = conflicts[0];
    assert.equal(conflict.entityType, 'pages');
    assert.equal(conflict.entityId, pageId);
    assert.equal(conflict.localBaseVersion, 1);
    assert.equal(conflict.serverVersion, 2);

    // Verify diff highlights conflicting fields
    assert.ok(conflict.diff.conflictingFields.includes('supportPhone'));
    assert.equal(conflict.diff.localChanges.supportPhone, '+91 99 88776655');
    assert.equal(conflict.diff.serverChanges.supportPhone, '+91 80 12345678');
  });

  // =========================================================================
  // 5. USER CHOOSES RESOLUTION (Conflict UI: use_local, use_server, custom_merge)
  // =========================================================================

  it('Step 5 Resolution 1: "use_local" overrides server with local edits', async () => {
    const pageId = `page_conf_local_${storeId}`;
    EditorOfflineSyncService.setServerEntity(storeId, 'pages', pageId, { title: 'Server V1', version: 1 });

    // Client offline edit
    await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'pages',
      entityId: pageId,
      action: 'update',
      payload: { title: 'Local Winning Title' },
      baseVersion: 1,
    });

    // Concurrent server update to V2
    EditorOfflineSyncService.simulateServerUpdate(storeId, 'pages', pageId, { title: 'Server V2 Title' }, 2);

    // Push creates conflict
    await EditorOfflineSyncService.pushQueuedChanges(storeId);
    const [conflict] = await EditorOfflineSyncService.listConflicts(storeId, 'pending');
    assert.ok(conflict);

    // User chooses 'use_local'
    const res = await EditorOfflineSyncService.resolveConflict(
      storeId,
      conflict.id,
      'use_local',
      undefined,
      'usr_lead_merchant'
    );

    assert.equal(res.success, true);
    assert.equal(res.conflict.status, 'resolved');
    assert.equal(res.conflict.resolution, 'use_local');

    // Server entity has taken local edits and version incremented to 3
    const serverEntity = EditorOfflineSyncService.getServerEntity(storeId, 'pages', pageId);
    assert.equal(serverEntity.title, 'Local Winning Title');
    assert.equal(serverEntity.version, 3);
  });

  it('Step 5 Resolution 2: "use_server" reverts local DB to server state', async () => {
    const pageId = `page_conf_server_${storeId}`;
    EditorOfflineSyncService.setServerEntity(storeId, 'pages', pageId, { title: 'Server Authoritative Title', version: 1 });

    // Client offline edit
    await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'pages',
      entityId: pageId,
      action: 'update',
      payload: { title: 'Discarded Local Title' },
      baseVersion: 1,
    });

    // Concurrent server update to V2
    EditorOfflineSyncService.simulateServerUpdate(storeId, 'pages', pageId, { title: 'Server Authoritative Title' }, 2);

    // Push creates conflict
    await EditorOfflineSyncService.pushQueuedChanges(storeId);
    const [conflict] = await EditorOfflineSyncService.listConflicts(storeId, 'pending');

    // User chooses 'use_server'
    const res = await EditorOfflineSyncService.resolveConflict(storeId, conflict.id, 'use_server');

    assert.equal(res.success, true);
    assert.equal(res.conflict.resolution, 'use_server');

    // Local DB is reverted to match server
    const localEntity = EditorOfflineSyncService.findLocalEntity(storeId, 'pages', pageId);
    assert.equal(localEntity.title, 'Server Authoritative Title');
  });

  it('Step 5 Resolution 3: "custom_merge" reconciles both server and client with custom payload', async () => {
    const pageId = `page_conf_merge_${storeId}`;
    EditorOfflineSyncService.setServerEntity(storeId, 'pages', pageId, {
      title: 'Original Title',
      bannerUrl: 'https://cdn.com/server.png',
      headline: 'Server Headline',
      version: 1,
    });

    // Client offline edit
    await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'pages',
      entityId: pageId,
      action: 'update',
      payload: { title: 'Local Edited Title', headline: 'Local Headline' },
      baseVersion: 1,
    });

    // Server concurrent edit to V2
    EditorOfflineSyncService.simulateServerUpdate(storeId, 'pages', pageId, {
      bannerUrl: 'https://cdn.com/server_updated.png',
      headline: 'Server Concurrent Headline',
    }, 2);

    // Push creates conflict
    await EditorOfflineSyncService.pushQueuedChanges(storeId);
    const [conflict] = await EditorOfflineSyncService.listConflicts(storeId, 'pending');

    // User provides custom merge combining best of both
    const customMerged = {
      title: 'Local Edited Title',
      headline: 'Server Concurrent Headline',
      bannerUrl: 'https://cdn.com/merged_banner.png',
    };

    const res = await EditorOfflineSyncService.resolveConflict(
      storeId,
      conflict.id,
      'custom_merge',
      customMerged,
      'usr_store_owner'
    );

    assert.equal(res.success, true);
    assert.equal(res.conflict.resolution, 'custom_merge');
    assert.deepEqual(res.conflict.resolvedPayload, customMerged);

    // Both server and local entities reflect custom merge
    const serverEntity = EditorOfflineSyncService.getServerEntity(storeId, 'pages', pageId);
    assert.equal(serverEntity.title, 'Local Edited Title');
    assert.equal(serverEntity.headline, 'Server Concurrent Headline');
    assert.equal(serverEntity.bannerUrl, 'https://cdn.com/merged_banner.png');
    assert.equal(serverEntity.version, 3);

    const localEntity = EditorOfflineSyncService.findLocalEntity(storeId, 'pages', pageId);
    assert.equal(localEntity.title, 'Local Edited Title');
    assert.equal(localEntity.headline, 'Server Concurrent Headline');
  });

  // =========================================================================
  // 6. MULTI-TENANT ISOLATION & FIFO EXECUTION
  // =========================================================================

  it('maintains strict store scoping and executes queued mutations in FIFO order', async () => {
    EditorOfflineSyncService.setNetworkStatus(storeId, true);
    EditorOfflineSyncService.setNetworkStatus(otherStoreId, true);

    const page1 = `page_fifo_1_${storeId}`;
    const page2 = `page_fifo_2_${storeId}`;

    EditorOfflineSyncService.setServerEntity(storeId, 'pages', page1, { id: page1, step: 0, version: 1 });
    EditorOfflineSyncService.setServerEntity(storeId, 'pages', page2, { id: page2, step: 0, version: 1 });

    // Mutation 1
    await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'pages',
      entityId: page1,
      action: 'update',
      payload: { step: 1 },
      baseVersion: 1,
    });

    // Mutation 2 (different store)
    await EditorOfflineSyncService.recordOfflineChange(otherStoreId, {
      clientId: 'client_other',
      entityType: 'pages',
      entityId: `page_other_${otherStoreId}`,
      action: 'create',
      payload: { title: 'Other Store Page' },
      baseVersion: 0,
    });

    // Mutation 3
    await EditorOfflineSyncService.recordOfflineChange(storeId, {
      clientId,
      entityType: 'pages',
      entityId: page2,
      action: 'update',
      payload: { step: 2 },
      baseVersion: 1,
    });

    // Store 1 queue should only hold its 2 mutations
    const store1Queue = await EditorOfflineSyncService.getSyncQueue(storeId, 'queued');
    assert.equal(store1Queue.length, 2);
    assert.equal(store1Queue[0].entityId, page1);
    assert.equal(store1Queue[1].entityId, page2);

    // Other store queue is isolated
    const otherQueue = await EditorOfflineSyncService.getSyncQueue(otherStoreId, 'queued');
    assert.equal(otherQueue.length, 1);

    // Push store 1 changes
    const pushRes = await EditorOfflineSyncService.pushQueuedChanges(storeId);
    assert.equal(pushRes.synced, 2);

    // Verify other store is untouched
    const otherRemaining = await EditorOfflineSyncService.getSyncQueue(otherStoreId, 'queued');
    assert.equal(otherRemaining.length, 1);
  });
});

