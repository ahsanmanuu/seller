/**
 * Flow 22: Offline Editor + Sync Service
 *
 * Responsibilities:
 * - Detect offline status & track network connectivity per store/client
 * - Save all editor changes to local DB immediately so seller can continue editing
 * - Append every change as a mutation record to sync_queue
 * - When online:
 *     Push queued changes in FIFO order
 *     Compare base_version with server.version
 *     Conflict algorithm:
 *       if (local.base_version == server.version) {
 *         apply patch
 *         increment server version
 *         mark status = 'synced'
 *       } else {
 *         create conflict record
 *         show local vs server in conflict UI
 *         user chooses resolution: 'use_local' | 'use_server' | 'custom_merge'
 *       }
 * - Supports all 11 local editor entities:
 *     1. stores
 *     2. pages
 *     3. themes
 *     4. routes
 *     5. navigation
 *     6. content_types
 *     7. content_entries
 *     8. functions
 *     9. hooks
 *    10. flows
 *    11. assets
 */

import { db } from '../db/database.js';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import {
  OfflineEntityType,
  SyncMutationAction,
  SyncMutationStatus,
  SyncQueueMutation,
  EditorSyncConflict,
  SyncConflictResolution,
  SyncBatchResult,
  EditorAsset,
} from '../db/schema.js';

export interface RecordMutationInput {
  clientId?: string;
  entityType: OfflineEntityType;
  entityId: string;
  action: SyncMutationAction;
  payload: Record<string, any>;
  baseVersion?: number;
}

export interface PushOptions {
  clientId?: string;
  batchLimit?: number;
}

export class EditorOfflineSyncService {
  // Network connectivity state: storeId -> isOnline (default true)
  private static networkState = new Map<string, boolean>();

  // Server version tracking: `${storeId}:${entityType}:${entityId}` -> version number
  private static serverVersions = new Map<string, number>();

  // Server state snapshots (to track server state independently of local offline client edits)
  private static serverSnapshots = new Map<string, any>();

  /**
   * Resets local queue, conflicts, and memory maps for test isolation.
   */
  public static clearLocalSync(storeId?: string): void {
    if (storeId) {
      db.syncQueue = (db.syncQueue || []).filter((m) => m.storeId !== storeId);
      db.editorSyncConflicts = (db.editorSyncConflicts || []).filter((c) => c.storeId !== storeId);
      this.networkState.delete(storeId);
      for (const key of Array.from(this.serverVersions.keys())) {
        if (key.startsWith(`${storeId}:`)) this.serverVersions.delete(key);
      }
      for (const key of Array.from(this.serverSnapshots.keys())) {
        if (key.startsWith(`${storeId}:`)) this.serverSnapshots.delete(key);
      }
    } else {
      db.syncQueue = [];
      db.editorSyncConflicts = [];
      this.networkState.clear();
      this.serverVersions.clear();
      this.serverSnapshots.clear();
    }
  }

  // =========================================================================
  // 1. NETWORK STATUS & OFFLINE DETECTION
  // =========================================================================

  public static isOnline(storeId: string): boolean {
    if (!this.networkState.has(storeId)) {
      return true; // Default online
    }
    return !!this.networkState.get(storeId);
  }

  public static setNetworkStatus(storeId: string, isOnline: boolean): void {
    this.networkState.set(storeId, isOnline);
  }

  public static detectOffline(storeId: string): boolean {
    return !this.isOnline(storeId);
  }

  // =========================================================================
  // 2. SERVER STATE & VERSION REGISTRY
  // =========================================================================

  private static makeKey(storeId: string, entityType: OfflineEntityType, entityId: string): string {
    return `${storeId}:${entityType}:${entityId}`;
  }

  public static getServerEntityVersion(
    storeId: string,
    entityType: OfflineEntityType,
    entityId: string
  ): number {
    const key = this.makeKey(storeId, entityType, entityId);
    if (this.serverVersions.has(key)) {
      return this.serverVersions.get(key)!;
    }

    // Fall back to server snapshot or DB entity version
    const snapshot = this.serverSnapshots.get(key);
    if (snapshot && typeof snapshot.version === 'number') {
      return snapshot.version;
    }

    const localEntity = this.findLocalEntity(storeId, entityType, entityId);
    if (localEntity && typeof localEntity.version === 'number') {
      return localEntity.version;
    }

    return 1; // Default initial version
  }

  public static setServerEntityVersion(
    storeId: string,
    entityType: OfflineEntityType,
    entityId: string,
    version: number
  ): void {
    const key = this.makeKey(storeId, entityType, entityId);
    this.serverVersions.set(key, version);
  }

  public static getServerEntity(
    storeId: string,
    entityType: OfflineEntityType,
    entityId: string
  ): any {
    const key = this.makeKey(storeId, entityType, entityId);
    if (this.serverSnapshots.has(key)) {
      return JSON.parse(JSON.stringify(this.serverSnapshots.get(key)));
    }
    const local = this.findLocalEntity(storeId, entityType, entityId);
    return local ? JSON.parse(JSON.stringify(local)) : null;
  }

  public static setServerEntity(
    storeId: string,
    entityType: OfflineEntityType,
    entityId: string,
    payload: any,
    version?: number
  ): void {
    const key = this.makeKey(storeId, entityType, entityId);
    const resolvedVersion = version ?? ((payload && payload.version) || 1);
    const snapshot = { ...payload, id: entityId, storeId, version: resolvedVersion };
    this.serverSnapshots.set(key, snapshot);
    this.serverVersions.set(key, resolvedVersion);
  }

  /**
   * Helper to simulate a concurrent edit on the server (advances server version and data)
   */
  public static simulateServerUpdate(
    storeId: string,
    entityType: OfflineEntityType,
    entityId: string,
    serverUpdates: Record<string, any>,
    newVersion?: number
  ): any {
    const current = this.getServerEntity(storeId, entityType, entityId) || { id: entityId, storeId };
    const currentVer = this.getServerEntityVersion(storeId, entityType, entityId);
    const resolvedVer = newVersion ?? currentVer + 1;
    const updated = { ...current, ...serverUpdates, version: resolvedVer, updatedAt: new Date().toISOString() };
    this.setServerEntity(storeId, entityType, entityId, updated, resolvedVer);
    return updated;
  }

  // =========================================================================
  // 3. STEP 2 & 3: SAVE TO LOCAL DB & QUEUE MUTATION
  // =========================================================================

  /**
   * Saves changes to local DB immediately and appends mutation to sync_queue.
   */
  public static async recordOfflineChange(
    storeId: string,
    mutationInput: RecordMutationInput
  ): Promise<{ mutation: SyncQueueMutation; localEntity: any }> {
    const clientId = mutationInput.clientId || 'client_default';
    const { entityType, entityId, action, payload } = mutationInput;

    // 1. Immediately apply to local in-memory DB
    const localEntity = this.applyLocalMutation(storeId, entityType, entityId, action, payload);

    // 2. Base version: version of entity before this edit (or provided by client)
    const baseVersion =
      mutationInput.baseVersion !== undefined
        ? mutationInput.baseVersion
        : this.getServerEntityVersion(storeId, entityType, entityId);

    // 3. Create mutation record in sync_queue
    const now = new Date().toISOString();
    const mutation: SyncQueueMutation = {
      id: `mut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      storeId,
      clientId,
      entityType,
      entityId,
      action,
      payload,
      baseVersion,
      clientVersion: localEntity?.version,
      status: 'queued',
      timestamp: now,
    };

    if (!db.syncQueue) db.syncQueue = [];
    db.syncQueue.push(mutation);
    db.save();

    // 4. Supabase sync queue write if configured
    if (isSupabaseConfigured() && supabaseAdmin) {
      Promise.resolve(
        supabaseAdmin.from('editor_offline_sync_queue').insert({
          id: mutation.id,
          store_id: storeId,
          client_id: clientId,
          entity_type: entityType,
          entity_id: entityId,
          action,
          payload,
          base_version: baseVersion,
          status: 'queued',
          created_at: now,
        })
      ).catch((e: any) => console.warn('Supabase sync queue insert error:', e?.message));
    }

    return { mutation, localEntity };
  }

  // =========================================================================
  // 4. STEP 4: PUSH QUEUED CHANGES & CONFLICT ALGORITHM
  // =========================================================================

  /**
   * When online, pushes queued mutations in FIFO order, compares versions,
   * applies patches or records conflicts.
   *
   * Conflict Algorithm:
   *   if local.base_version == server.version:
   *     apply patch
   *   else:
   *     create conflict
   *     show local vs server
   *     user chooses resolution
   */
  public static async pushQueuedChanges(
    storeId: string,
    options?: PushOptions
  ): Promise<SyncBatchResult> {
    if (this.detectOffline(storeId)) {
      return {
        success: false,
        total: 0,
        synced: 0,
        conflicts: 0,
        failed: 0,
        results: [],
      };
    }

    const clientId = options?.clientId;
    const batchLimit = options?.batchLimit || 100;

    // Filter queued mutations FIFO
    const queuedMutations = (db.syncQueue || [])
      .filter((m) => m.storeId === storeId && m.status === 'queued')
      .filter((m) => !clientId || m.clientId === clientId)
      .slice(0, batchLimit);

    const results: SyncBatchResult['results'] = [];
    let synced = 0;
    let conflicts = 0;
    let failed = 0;

    for (const mutation of queuedMutations) {
      const serverVersion = this.getServerEntityVersion(
        storeId,
        mutation.entityType,
        mutation.entityId
      );
      const serverEntity = this.getServerEntity(
        storeId,
        mutation.entityType,
        mutation.entityId
      );

      // Conflict Algorithm Evaluation
      if (mutation.baseVersion === serverVersion) {
        // MATCH: Apply patch to server entity
        try {
          const patchedServerEntity = this.applyPatchToServer(
            storeId,
            mutation.entityType,
            mutation.entityId,
            mutation.action,
            mutation.payload,
            serverVersion
          );

          const nextServerVersion = serverVersion + 1;
          this.setServerEntityVersion(
            storeId,
            mutation.entityType,
            mutation.entityId,
            nextServerVersion
          );

          mutation.status = 'synced';
          mutation.serverVersion = nextServerVersion;
          mutation.appliedAt = new Date().toISOString();
          synced++;

          results.push({
            mutationId: mutation.id,
            entityType: mutation.entityType,
            entityId: mutation.entityId,
            action: mutation.action,
            status: 'synced',
            serverVersion: nextServerVersion,
          });

          if (isSupabaseConfigured() && supabaseAdmin) {
            Promise.resolve(
              supabaseAdmin
                .from('editor_offline_sync_queue')
                .update({
                  status: 'synced',
                  server_version: nextServerVersion,
                  applied_at: mutation.appliedAt,
                })
                .eq('id', mutation.id)
            ).catch((e: any) => console.warn('Supabase sync queue update error:', e?.message));
          }
        } catch (err: any) {
          mutation.status = 'failed';
          mutation.error = err.message;
          failed++;
          results.push({
            mutationId: mutation.id,
            entityType: mutation.entityType,
            entityId: mutation.entityId,
            action: mutation.action,
            status: 'failed',
            error: err.message,
          });
        }
      } else {
        // MISMATCH: Concurrency conflict detected!
        mutation.status = 'conflict';
        mutation.serverVersion = serverVersion;
        conflicts++;

        // Compute local vs server diff and create conflict record
        const conflict = this.recordConflict(
          storeId,
          mutation,
          serverEntity,
          serverVersion
        );

        results.push({
          mutationId: mutation.id,
          entityType: mutation.entityType,
          entityId: mutation.entityId,
          action: mutation.action,
          status: 'conflict',
          serverVersion,
          conflictId: conflict.id,
        });

        if (isSupabaseConfigured() && supabaseAdmin) {
          Promise.resolve(
            supabaseAdmin
              .from('editor_offline_sync_queue')
              .update({
                status: 'conflict',
                server_version: serverVersion,
              })
              .eq('id', mutation.id)
          ).catch((e: any) => console.warn('Supabase sync conflict update error:', e?.message));
        }
      }
    }

    db.save();

    return {
      success: conflicts === 0 && failed === 0,
      total: queuedMutations.length,
      synced,
      conflicts,
      failed,
      results,
    };
  }

  // =========================================================================
  // 5. STEP 5: CONFLICT UI & USER CHOOSES RESOLUTION
  // =========================================================================

  /**
   * Creates an EditorSyncConflict record with structured diff showing local vs server changes.
   */
  private static recordConflict(
    storeId: string,
    mutation: SyncQueueMutation,
    serverEntity: any,
    serverVersion: number
  ): EditorSyncConflict {
    const diff = this.computeFieldDiff(mutation.payload, serverEntity || {});

    const conflict: EditorSyncConflict = {
      id: `conf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      storeId,
      clientId: mutation.clientId,
      mutationId: mutation.id,
      entityType: mutation.entityType,
      entityId: mutation.entityId,
      localBaseVersion: mutation.baseVersion,
      serverVersion,
      localPayload: mutation.payload,
      serverPayload: serverEntity || {},
      diff,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    if (!db.editorSyncConflicts) db.editorSyncConflicts = [];
    db.editorSyncConflicts.push(conflict);
    db.save();

    if (isSupabaseConfigured() && supabaseAdmin) {
      Promise.resolve(
        supabaseAdmin.from('editor_sync_conflicts').insert({
          id: conflict.id,
          store_id: storeId,
          client_id: conflict.clientId,
          mutation_id: conflict.mutationId,
          entity_type: conflict.entityType,
          entity_id: conflict.entityId,
          local_base_version: conflict.localBaseVersion,
          server_version: conflict.serverVersion,
          local_payload: conflict.localPayload,
          server_payload: conflict.serverPayload,
          diff: conflict.diff,
          status: 'pending',
          created_at: conflict.createdAt,
        })
      ).catch((e: any) => console.warn('Supabase conflict insert error:', e?.message));
    }

    return conflict;
  }

  /**
   * User chooses resolution for a sync conflict:
   *   - 'use_local': applies localPayload to server, increments server version.
   *   - 'use_server': discards local mutation, reconciles local DB to serverPayload.
   *   - 'custom_merge': applies user-defined customPayload to both server and local DB.
   */
  public static async resolveConflict(
    storeId: string,
    conflictId: string,
    resolution: SyncConflictResolution,
    customPayload?: Record<string, any>,
    resolvedBy: string = 'seller'
  ): Promise<{ success: boolean; conflict: EditorSyncConflict; reconciledEntity: any }> {
    const conflict = (db.editorSyncConflicts || []).find(
      (c) => c.id === conflictId && c.storeId === storeId
    );
    if (!conflict) {
      throw new Error(`Sync conflict "${conflictId}" not found for store "${storeId}".`);
    }

    if (conflict.status === 'resolved') {
      throw new Error(`Sync conflict "${conflictId}" is already resolved.`);
    }

    let finalPayload: any;
    let newServerVersion = conflict.serverVersion + 1;

    switch (resolution) {
      case 'use_local': {
        // Seller chose to force local changes onto server
        finalPayload = conflict.localPayload;
        this.applyPatchToServer(
          storeId,
          conflict.entityType,
          conflict.entityId,
          'update',
          finalPayload,
          conflict.serverVersion
        );
        this.setServerEntityVersion(storeId, conflict.entityType, conflict.entityId, newServerVersion);
        this.applyLocalMutation(storeId, conflict.entityType, conflict.entityId, 'update', finalPayload);
        break;
      }

      case 'use_server': {
        // Seller chose to discard local edits and revert to server state
        finalPayload = conflict.serverPayload;
        this.applyLocalMutation(storeId, conflict.entityType, conflict.entityId, 'update', finalPayload);
        newServerVersion = conflict.serverVersion; // stays at server version
        break;
      }

      case 'custom_merge': {
        // Seller crafted a custom merge resolution
        if (!customPayload || Object.keys(customPayload).length === 0) {
          throw new Error('A customPayload is required when resolving with "custom_merge".');
        }
        finalPayload = customPayload;
        this.applyPatchToServer(
          storeId,
          conflict.entityType,
          conflict.entityId,
          'update',
          finalPayload,
          conflict.serverVersion
        );
        this.setServerEntityVersion(storeId, conflict.entityType, conflict.entityId, newServerVersion);
        this.applyLocalMutation(storeId, conflict.entityType, conflict.entityId, 'update', finalPayload);
        break;
      }

      default:
        throw new Error(`Unsupported resolution strategy: ${resolution}`);
    }

    // Update Conflict Record
    const now = new Date().toISOString();
    conflict.status = 'resolved';
    conflict.resolution = resolution;
    conflict.resolvedPayload = finalPayload;
    conflict.resolvedBy = resolvedBy;
    conflict.resolvedAt = now;

    // Mark corresponding mutation as synced
    const matchingMutation = (db.syncQueue || []).find((m) => m.id === conflict.mutationId);
    if (matchingMutation) {
      matchingMutation.status = 'synced';
      matchingMutation.serverVersion = newServerVersion;
      matchingMutation.appliedAt = now;
    }

    db.save();

    if (isSupabaseConfigured() && supabaseAdmin) {
      Promise.resolve(
        supabaseAdmin
          .from('editor_sync_conflicts')
          .update({
            status: 'resolved',
            resolution,
            resolved_payload: finalPayload,
            resolved_by: resolvedBy,
            resolved_at: now,
          })
          .eq('id', conflict.id)
      ).catch((e: any) => console.warn('Supabase conflict update error:', e?.message));
    }

    const reconciledEntity = this.findLocalEntity(storeId, conflict.entityType, conflict.entityId);

    return {
      success: true,
      conflict,
      reconciledEntity,
    };
  }

  // =========================================================================
  // 6. QUERIES
  // =========================================================================

  public static async getSyncQueue(
    storeId: string,
    status?: SyncMutationStatus
  ): Promise<SyncQueueMutation[]> {
    const list = (db.syncQueue || []).filter((m) => m.storeId === storeId);
    if (status) return list.filter((m) => m.status === status);
    return list;
  }

  public static async listConflicts(
    storeId: string,
    status?: 'pending' | 'resolved'
  ): Promise<EditorSyncConflict[]> {
    const list = (db.editorSyncConflicts || []).filter((c) => c.storeId === storeId);
    if (status) return list.filter((c) => c.status === status);
    return list;
  }

  public static async getConflict(
    storeId: string,
    conflictId: string
  ): Promise<EditorSyncConflict | null> {
    return (
      (db.editorSyncConflicts || []).find(
        (c) => c.id === conflictId && c.storeId === storeId
      ) || null
    );
  }

  // =========================================================================
  // 7. INTERNAL HELPERS FOR 11 LOCAL ENTITIES
  // =========================================================================

  /**
   * Returns array collection from db matching the entity type.
   */
  private static getCollection(entityType: OfflineEntityType): any[] {
    switch (entityType) {
      case 'stores':
        if (!db.stores) db.stores = [];
        return db.stores;
      case 'pages':
        if (!db.pages) db.pages = [];
        return db.pages;
      case 'themes':
        if (!db.themeVersions) db.themeVersions = [];
        return db.themeVersions;
      case 'routes':
        if (!db.customRoutes) db.customRoutes = [];
        return db.customRoutes;
      case 'navigation':
        if (!db.navigations) db.navigations = [];
        return db.navigations;
      case 'content_types':
        if (!db.customSchemas) db.customSchemas = [];
        return db.customSchemas;
      case 'content_entries':
        if (!db.contentEntries) db.contentEntries = [];
        return db.contentEntries;
      case 'functions':
        if (!db.storeFunctions) db.storeFunctions = [];
        return db.storeFunctions;
      case 'hooks':
        if (!db.storeHooks) db.storeHooks = [];
        return db.storeHooks;
      case 'flows':
        if (!db.flows) db.flows = [];
        return db.flows;
      case 'assets':
        if (!db.assets) db.assets = [];
        return db.assets;
    }
  }

  /**
   * Finds local entity in database.
   */
  public static findLocalEntity(
    storeId: string,
    entityType: OfflineEntityType,
    entityId: string
  ): any | null {
    const col = this.getCollection(entityType);
    return (
      col.find(
        (item: any) =>
          (item.id === entityId || (entityType === 'stores' && item.slug === entityId)) &&
          (item.storeId === storeId || item.id === storeId)
      ) || null
    );
  }

  /**
   * Applies a mutation directly to the local DB.
   */
  private static applyLocalMutation(
    storeId: string,
    entityType: OfflineEntityType,
    entityId: string,
    action: SyncMutationAction,
    payload: any
  ): any {
    const col = this.getCollection(entityType);
    const existingIndex = col.findIndex(
      (item: any) =>
        (item.id === entityId || (entityType === 'stores' && item.slug === entityId)) &&
        (item.storeId === storeId || item.id === storeId)
    );

    const now = new Date().toISOString();

    if (action === 'delete') {
      if (existingIndex >= 0) {
        col.splice(existingIndex, 1);
      }
      return null;
    }

    if (action === 'create' || existingIndex < 0) {
      const newEntity = {
        id: entityId,
        storeId,
        ...payload,
        version: (payload && typeof payload.version === 'number') ? payload.version : 1,
        createdAt: (payload && payload.createdAt) || now,
        updatedAt: now,
      };
      if (existingIndex >= 0) {
        col[existingIndex] = newEntity;
      } else {
        col.push(newEntity);
      }
      return newEntity;
    }

    // Update / Patch existing
    const existing = col[existingIndex];
    const currentVer = typeof existing.version === 'number' ? existing.version : 1;
    const updatedEntity = {
      ...existing,
      ...payload,
      version: currentVer + 1,
      updatedAt: now,
    };
    col[existingIndex] = updatedEntity;
    return updatedEntity;
  }

  /**
   * Applies clean patch to the server entity.
   */
  private static applyPatchToServer(
    storeId: string,
    entityType: OfflineEntityType,
    entityId: string,
    action: SyncMutationAction,
    payload: any,
    currentServerVersion: number
  ): any {
    const nextVersion = currentServerVersion + 1;
    const now = new Date().toISOString();

    if (action === 'delete') {
      this.serverSnapshots.delete(this.makeKey(storeId, entityType, entityId));
      return null;
    }

    const currentServer = this.getServerEntity(storeId, entityType, entityId) || {
      id: entityId,
      storeId,
    };

    const updatedServer = {
      ...currentServer,
      ...payload,
      id: entityId,
      storeId,
      version: nextVersion,
      updatedAt: now,
    };

    this.setServerEntity(storeId, entityType, entityId, updatedServer, nextVersion);
    return updatedServer;
  }

  /**
   * Computes granular field-level diff between localPayload and serverPayload.
   */
  public static computeFieldDiff(
    localPayload: Record<string, any>,
    serverPayload: Record<string, any>
  ): {
    localChanges: Record<string, any>;
    serverChanges: Record<string, any>;
    conflictingFields: string[];
  } {
    const localKeys = Object.keys(localPayload || {});
    const serverKeys = Object.keys(serverPayload || {});
    const allKeys = Array.from(new Set([...localKeys, ...serverKeys])).filter(
      (k) => k !== 'updatedAt' && k !== 'createdAt'
    );

    const localChanges: Record<string, any> = {};
    const serverChanges: Record<string, any> = {};
    const conflictingFields: string[] = [];

    for (const key of allKeys) {
      const localVal = localPayload ? localPayload[key] : undefined;
      const serverVal = serverPayload ? serverPayload[key] : undefined;

      const localStr = JSON.stringify(localVal);
      const serverStr = JSON.stringify(serverVal);

      if (localStr !== serverStr) {
        if (localVal !== undefined) localChanges[key] = localVal;
        if (serverVal !== undefined) serverChanges[key] = serverVal;
        if (localVal !== undefined && serverVal !== undefined) {
          conflictingFields.push(key);
        }
      }
    }

    return {
      localChanges,
      serverChanges,
      conflictingFields,
    };
  }
}

