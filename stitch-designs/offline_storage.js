/**
 * SellerHub Offline IndexedDB Storage Adapter
 * Provides robust client-side storage for draft site documents,
 * cached commerce catalog data, and offline mutation queues.
 */

const DB_NAME = 'SellerHubOfflineDB';
const DB_VERSION = 1;

class OfflineStorageAdapter {
  constructor() {
    this.dbPromise = this.initDB();
  }

  async initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // 1. Documents store (SiteDocument drafts per store)
        if (!db.objectStoreNames.contains('documents')) {
          db.createObjectStore('documents', { keyPath: 'storeId' });
        }

        // 2. Mutations store (Queued operations awaiting sync)
        if (!db.objectStoreNames.contains('mutations')) {
          const mutationStore = db.createObjectStore('mutations', { keyPath: 'id' });
          mutationStore.createIndex('status', 'status', { unique: false });
          mutationStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // 3. Generic Cache store (orders, catalog, metrics)
        if (!db.objectStoreNames.contains('cached_data')) {
          db.createObjectStore('cached_data', { keyPath: 'key' });
        }

        // 4. Custom Schemas store
        if (!db.objectStoreNames.contains('custom_schemas')) {
          db.createObjectStore('custom_schemas', { keyPath: 'id' });
        }
      };

      request.onsuccess = (event) => resolve(event.target.result);
      request.onerror = (event) => reject(event.target.error);
    });
  }

  async getDB() {
    return this.dbPromise;
  }

  // =========================================================================
  // 1. SITE DOCUMENT DRAFTS
  // =========================================================================

  async saveDraftSiteDoc(storeId, siteDoc) {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('documents', 'readwrite');
      const store = tx.objectStore('documents');
      const record = {
        storeId,
        siteDoc,
        updatedAt: Date.now()
      };
      const req = store.put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = () => reject(req.error);
    });
  }

  async getDraftSiteDoc(storeId) {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('documents', 'readonly');
      const store = tx.objectStore('documents');
      const req = store.get(storeId);
      req.onsuccess = () => resolve(req.result ? req.result.siteDoc : null);
      req.onerror = () => reject(req.error);
    });
  }

  // =========================================================================
  // 2. OFFLINE MUTATION QUEUE
  // =========================================================================

  async queueMutation({ storeId, entity, action, payload, baseVersion = 1 }) {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('mutations', 'readwrite');
      const store = tx.objectStore('mutations');
      const mutation = {
        id: `mut_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        storeId,
        entity,
        action,
        payload,
        baseVersion,
        timestamp: Date.now(),
        status: 'pending',
        retryCount: 0
      };
      const req = store.add(mutation);
      req.onsuccess = () => {
        console.log('[OfflineStorage] Mutation queued:', mutation.id, entity, action);
        window.dispatchEvent(new CustomEvent('sellerhub:mutation_queued', { detail: mutation }));
        resolve(mutation);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async getPendingMutations() {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('mutations', 'readonly');
      const store = tx.objectStore('mutations');
      const index = store.index('status');
      const req = index.getAll('pending');
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async updateMutationStatus(id, status, errorMsg = null) {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('mutations', 'readwrite');
      const store = tx.objectStore('mutations');
      const getReq = store.get(id);

      getReq.onsuccess = () => {
        const item = getReq.result;
        if (!item) return resolve(null);
        item.status = status;
        if (status === 'failed') item.retryCount = (item.retryCount || 0) + 1;
        if (errorMsg) item.lastError = errorMsg;
        const putReq = store.put(item);
        putReq.onsuccess = () => resolve(item);
        putReq.onerror = () => reject(putReq.error);
      };
      getReq.onerror = () => reject(getReq.error);
    });
  }

  async clearCompletedMutations() {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('mutations', 'readwrite');
      const store = tx.objectStore('mutations');
      const index = store.index('status');
      const req = index.getAllKeys('completed');

      req.onsuccess = () => {
        const keys = req.result || [];
        keys.forEach((key) => store.delete(key));
        resolve(keys.length);
      };
      req.onerror = () => reject(req.error);
    });
  }

  // =========================================================================
  // 3. GENERIC CACHE
  // =========================================================================

  async setCachedData(key, data, ttlSeconds = 3600) {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('cached_data', 'readwrite');
      const store = tx.objectStore('cached_data');
      const item = {
        key,
        data,
        expiresAt: Date.now() + ttlSeconds * 1000
      };
      const req = store.put(item);
      req.onsuccess = () => resolve(item);
      req.onerror = () => reject(req.error);
    });
  }

  async getCachedData(key) {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('cached_data', 'readonly');
      const store = tx.objectStore('cached_data');
      const req = store.get(key);
      req.onsuccess = () => {
        const item = req.result;
        if (!item) return resolve(null);
        if (Date.now() > item.expiresAt) {
          // Expired
          return resolve(null);
        }
        resolve(item.data);
      };
      req.onerror = () => reject(req.error);
    });
  }
}

// Global instance attached to window
window.offlineStorage = new OfflineStorageAdapter();

