/**
 * SellerHub Offline Sync Engine
 * Coordinates online/offline detection, background sync queue processing,
 * service worker registration, and real-time status pill HUD updates.
 */

class SyncEngine {
  constructor() {
    this.isOnline = navigator.onLine;
    this.isSyncing = false;
    this.statusPillEl = null;
    this.init();
  }

  init() {
    // 1. Register Service Worker
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/static/sw.js')
          .then(reg => console.log('[SyncEngine] PWA ServiceWorker active, scope:', reg.scope))
          .catch(err => console.warn('[SyncEngine] ServiceWorker registration notice:', err));
      });
    }

    // 2. Network state listeners
    window.addEventListener('online', () => {
      console.log('[SyncEngine] Network connection restored.');
      this.isOnline = true;
      this.updateStatusHUD();
      this.flushPendingMutations();
    });

    window.addEventListener('offline', () => {
      console.warn('[SyncEngine] Network connection lost. Operating in offline mode.');
      this.isOnline = false;
      this.updateStatusHUD();
    });

    // 3. Listen to internal queued mutation events
    window.addEventListener('sellerhub:mutation_queued', () => {
      this.updateStatusHUD();
      if (this.isOnline) {
        this.flushPendingMutations();
      }
    });

    // 4. Initialize DOM HUD status pill
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.injectStatusHUD());
    } else {
      this.injectStatusHUD();
    }
  }

  injectStatusHUD() {
    if (document.getElementById('sellerhub-sync-hud')) return;

    const hud = document.createElement('div');
    hud.id = 'sellerhub-sync-hud';
    hud.className = 'fixed bottom-2.5 right-2.5 sm:bottom-4 sm:right-4 z-40 transition-all duration-300 pointer-events-auto';
    hud.innerHTML = `
      <div id="sync-pill-inner" class="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-slate-900/92 border border-slate-600/70 shadow-lg backdrop-blur-md text-[10px] sm:text-xs font-mono select-none" style="background:rgba(15,23,42,.92)!important;color:#f8fafc!important;">
        <span id="sync-status-indicator" class="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
        <span id="sync-status-text" class="text-white font-semibold" style="color:#f8fafc!important;">Online</span>
        <button id="sync-now-btn" class="hidden ml-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] uppercase transition-all" style="color:#ffffff!important;">
          Sync Now
        </button>
      </div>
    `;

    document.body.appendChild(hud);
    this.statusPillEl = hud;

    const syncBtn = document.getElementById('sync-now-btn');
    if (syncBtn) {
      syncBtn.addEventListener('click', () => this.flushPendingMutations());
    }

    this.updateStatusHUD();
  }

  async updateStatusHUD() {
    const textEl = document.getElementById('sync-status-text');
    const indicatorEl = document.getElementById('sync-status-indicator');
    const syncBtn = document.getElementById('sync-now-btn');

    if (!textEl || !indicatorEl) return;

    if (!this.isOnline) {
      const pending = window.offlineStorage ? await window.offlineStorage.getPendingMutations() : [];
      indicatorEl.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
      textEl.className = 'text-amber-300';
      textEl.textContent = pending.length > 0 ? `Offline (${pending.length} queued)` : 'Offline';
      if (syncBtn) syncBtn.classList.add('hidden');
      return;
    }

    if (this.isSyncing) {
      indicatorEl.className = 'w-2 h-2 rounded-full bg-blue-400 animate-spin';
      textEl.className = 'text-blue-300';
      textEl.textContent = 'Syncing...';
      if (syncBtn) syncBtn.classList.add('hidden');
      return;
    }

    const pending = window.offlineStorage ? await window.offlineStorage.getPendingMutations() : [];
    if (pending.length > 0) {
      indicatorEl.className = 'w-2 h-2 rounded-full bg-emerald-400';
      textEl.className = 'text-emerald-300';
      textEl.textContent = `${pending.length} pending sync`;
      if (syncBtn) syncBtn.classList.remove('hidden');
    } else {
      indicatorEl.className = 'w-2 h-2 rounded-full bg-emerald-400';
      textEl.className = 'text-slate-300';
      textEl.textContent = 'Online';
      if (syncBtn) syncBtn.classList.add('hidden');
    }
  }

  getClientId() {
    const key = 'sellerhub_sync_client_id';
    let clientId = localStorage.getItem(key);
    if (!clientId) {
      clientId = `client_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      localStorage.setItem(key, clientId);
    }
    return clientId;
  }

  authHeaders(extra = {}) {
    const headers = { ...extra };
    const token = localStorage.getItem('sellerhub_auth_token') || localStorage.getItem('sellerhub_buyer_token');
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  async flushPendingMutations() {
    if (this.isSyncing || !this.isOnline || !window.offlineStorage) return;

    const pending = await window.offlineStorage.getPendingMutations();
    if (pending.length === 0) return;

    this.isSyncing = true;
    this.updateStatusHUD();
    console.log(`[SyncEngine] Flushing ${pending.length} queued mutations to server...`);

    const clientId = this.getClientId();
    let successCount = 0;
    let failedCount = 0;
    let latestServerVersion = null;

    for (const mutation of pending) {
      try {
        await window.offlineStorage.updateMutationStatus(mutation.id, 'syncing');

        let entity = mutation.entity;
        if (entity === 'page' || entity === 'section' || entity === 'tokens') {
          entity = mutation.payload && mutation.payload.pages ? 'site' : 'page';
        }

        if (!['site', 'page', 'settings'].includes(entity)) {
          throw new Error(`Unsupported mutation entity: ${mutation.entity}`);
        }

        const baseVersion = Number(mutation.baseVersion || 0);
        const res = await fetch(`/api/builder/project/${mutation.storeId}/sync`, {
          method: 'POST',
          headers: this.authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            clientId,
            baseVersion,
            mutations: [{
              id: mutation.id,
              entity,
              action: mutation.action || 'update',
              baseVersion,
              clientId,
              clientTimestamp: new Date(mutation.timestamp || Date.now()).toISOString(),
              payload: mutation.payload
            }]
          })
        });

        const data = await res.json().catch(() => ({}));
        const outcome = Array.isArray(data.results)
          ? data.results.find((result) => result.mutationId === mutation.id)
          : null;

        if (outcome && (outcome.status === 'applied' || outcome.status === 'duplicate')) {
          await window.offlineStorage.updateMutationStatus(mutation.id, 'completed');
          successCount++;
          if (Number.isFinite(Number(data.serverVersion))) {
            latestServerVersion = Number(data.serverVersion);
          }
        } else if (outcome?.status === 'conflict' || res.status === 409) {
          throw new Error(outcome?.error || 'Sync conflict: refresh before retrying');
        } else {
          throw new Error(data.error || `HTTP ${res.status}`);
        }
      } catch (err) {
        console.warn(`[SyncEngine] Mutation ${mutation.id} sync failed:`, err.message);
        await window.offlineStorage.updateMutationStatus(mutation.id, 'failed', err.message);
        failedCount++;
      }
    }

    if (latestServerVersion !== null && window.StoreBuilderApp?.state) {
      window.StoreBuilderApp.state.draftVersion = latestServerVersion;
    }

    await window.offlineStorage.clearCompletedMutations();
    this.isSyncing = false;
    this.updateStatusHUD();

    console.log(`[SyncEngine] Sync run complete. Success: ${successCount}, Failed: ${failedCount}`);
    window.dispatchEvent(new CustomEvent('sellerhub:sync_completed', {
      detail: { successCount, failedCount, serverVersion: latestServerVersion }
    }));
  }
}

// Global instance
window.syncEngine = new SyncEngine();

