'use client';

import { useEffect, useRef } from 'react';
import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';

export interface SupabaseRealtimeSyncOptions {
  storeId?: string;
  enabled?: boolean;
  onBlueprintChange?: () => void;
  onCatalogChange?: () => void;
  onSettingsChange?: () => void;
}

export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

export interface RealtimeCallbacks {
  onBlueprintChange?: () => void;
  onCatalogChange?: () => void;
  onSettingsChange?: () => void;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

const MAX_RECONNECT_ATTEMPTS = 10;
const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 16000, 30000];
const HEARTBEAT_INTERVAL = 30000;
const MAX_DEDUP_CACHE = 100;
const PAUSE_AFTER_MAX_ATTEMPTS = 60000;

function isPublicSupabaseConfigured(): boolean {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes('placeholder') &&
      !SUPABASE_URL.includes('your-project')
  );
}

type ChannelData = {
  channel: RealtimeChannel;
  client: SupabaseClient;
  bc: BroadcastChannel | null;
  subscribers: Set<RealtimeCallbacks>;
  state: ConnectionState;
  reconnectAttempts: number;
  reconnectTimeout: NodeJS.Timeout | null;
  heartbeatTimeout: NodeJS.Timeout | null;
  lastPong: number;
  messageCache: Set<string>;
};

class RealtimeManager {
  private static instance: RealtimeManager | null = null;
  private channels: Map<string, ChannelData> = new Map();
  private supabaseClient: SupabaseClient | null = null;

  private constructor() {}

  static getInstance(): RealtimeManager {
    if (!RealtimeManager.instance) {
      RealtimeManager.instance = new RealtimeManager();
    }
    return RealtimeManager.instance;
  }

  private getOrCreateClient(): SupabaseClient {
    if (!this.supabaseClient && isPublicSupabaseConfigured()) {
      this.supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
    return this.supabaseClient!;
  }

  private createBroadcastChannel(): BroadcastChannel | null {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      return new BroadcastChannel('sovereign_builder_sync');
    }
    return null;
  }

  private emitEvent(bc: BroadcastChannel | null, type: string, storeId: string): void {
    try {
      bc?.postMessage({ type, storeId, ts: Date.now() });
    } catch {}
  }

  private getMessageId(payload: any): string {
    const table = payload.table;
    const recordId = payload.new?.id ?? payload.old?.id;
    const event = payload.eventType;
    return `${table}:${event}:${recordId}`;
  }

  private isDuplicate(storeId: string, messageId: string): boolean {
    const data = this.channels.get(storeId);
    if (!data) return false;

    if (data.messageCache.has(messageId)) {
      return true;
    }

    data.messageCache.add(messageId);
    if (data.messageCache.size > MAX_DEDUP_CACHE) {
      const first = data.messageCache.values().next().value;
      if (first) data.messageCache.delete(first);
    }
    return false;
  }

  private matchesRowTenant(payload: any, activeTenant: string): boolean {
    const rowStore = payload?.new?.store_id ?? payload?.old?.store_id;
    if (!rowStore) return true;
    return isTenantMatch(String(rowStore), activeTenant);
  }

  private notifySubscribers(storeId: string, table: string, callbacks: Set<RealtimeCallbacks>): void {
    callbacks.forEach((cb) => {
      switch (table) {
        case 'products':
        case 'collections':
        case 'store_media_assets':
          cb.onCatalogChange?.();
          break;
        case 'store_settings':
        case 'store_themes':
        case 'store_policies':
        case 'custom_html_components':
          cb.onSettingsChange?.();
          break;
        case 'store_blueprints':
          cb.onBlueprintChange?.();
          break;
      }
    });
  }

  private handlePayload(storeId: string, payload: any, callbacks: Set<RealtimeCallbacks>): void {
    const messageId = this.getMessageId(payload);
    if (this.isDuplicate(storeId, messageId)) return;

    const { table, eventType } = payload;
    const activeTenant = storeId;

    if (!this.matchesRowTenant(payload, activeTenant)) return;

    const data = this.channels.get(storeId);
    if (!data) return;

    this.notifySubscribers(storeId, table, callbacks);

    switch (table) {
      case 'products':
        this.emitEvent(data.bc, 'CATALOG_PRODUCTS_UPDATED', activeTenant);
        break;
      case 'collections':
        this.emitEvent(data.bc, 'COLLECTIONS_UPDATED', activeTenant);
        break;
      case 'store_media_assets':
        this.emitEvent(data.bc, 'MEDIA_LIBRARY_UPDATED', activeTenant);
        break;
      case 'store_settings':
        this.emitEvent(data.bc, 'STORE_SETTINGS_UPDATED', activeTenant);
        break;
      case 'store_themes':
        this.emitEvent(data.bc, 'THEME_UPDATED', activeTenant);
        break;
      case 'store_policies':
        this.emitEvent(data.bc, 'POLICIES_UPDATED', activeTenant);
        break;
      case 'custom_html_components':
        this.emitEvent(data.bc, 'CUSTOM_COMPONENTS_UPDATED', activeTenant);
        break;
      case 'store_blueprints':
        this.emitEvent(data.bc, 'BLUEPRINT_UPDATED', activeTenant);
        break;
    }
  }

  private setupHeartbeat(storeId: string): void {
    const data = this.channels.get(storeId);
    if (!data) return;

    if (data.heartbeatTimeout) {
      clearTimeout(data.heartbeatTimeout);
    }

    data.heartbeatTimeout = setTimeout(() => {
      const channelData = this.channels.get(storeId);
      if (!channelData) return;

      const now = Date.now();
      if (now - channelData.lastPong > HEARTBEAT_INTERVAL * 2) {
        this.setState(storeId, 'reconnecting');
        this.reconnect(storeId);
        return;
      }

      try {
        channelData.channel.send({
          type: 'broadcast',
          event: 'heartbeat',
          payload: { ts: Date.now() },
        });
      } catch {
        this.setState(storeId, 'reconnecting');
        this.reconnect(storeId);
      }
    }, HEARTBEAT_INTERVAL);
  }

  private setState(storeId: string, state: ConnectionState): void {
    const data = this.channels.get(storeId);
    if (data) {
      data.state = state;
    }
  }

  private getState(storeId: string): ConnectionState {
    return this.channels.get(storeId)?.state || 'disconnected';
  }

  private scheduleReconnect(storeId: string): void {
    const data = this.channels.get(storeId);
    if (!data) return;

    if (data.reconnectTimeout) {
      clearTimeout(data.reconnectTimeout);
    }

    if (data.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      data.reconnectTimeout = setTimeout(() => {
        data.reconnectAttempts = 0;
        this.reconnect(storeId);
      }, PAUSE_AFTER_MAX_ATTEMPTS);
      return;
    }

    const delayIndex = Math.min(data.reconnectAttempts, RECONNECT_DELAYS.length - 1);
    const delay = RECONNECT_DELAYS[delayIndex];

    data.reconnectTimeout = setTimeout(() => {
      data.reconnectAttempts++;
      this.reconnect(storeId);
    }, delay);
  }

  private reconnect(storeId: string): void {
    const data = this.channels.get(storeId);
    if (!data) return;

    this.setState(storeId, 'reconnecting');

    try {
      data.client.removeChannel(data.channel);
    } catch {}

    this.createChannel(storeId);
  }

  private createChannel(storeId: string): void {
    const client = this.getOrCreateClient();
    if (!client) return;

    const activeTenant = normalizeTenantStoreId(storeId || 'artisancrafts', 'artisancrafts');
    const bc = this.createBroadcastChannel();

    const channelName = `sovereign_realtime_${activeTenant}`;
    
    const channel = client
      .channel(channelName, {
        config: {
          broadcast: { self: false },
          presence: { key: activeTenant },
        },
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, (payload) => {
        const data = this.channels.get(storeId);
        if (data) this.handlePayload(storeId, { ...payload, table: 'products' }, data.subscribers);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collections' }, (payload) => {
        const data = this.channels.get(storeId);
        if (data) this.handlePayload(storeId, { ...payload, table: 'collections' }, data.subscribers);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, (payload) => {
        const data = this.channels.get(storeId);
        if (data) this.handlePayload(storeId, { ...payload, table: 'store_settings' }, data.subscribers);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_themes' }, (payload) => {
        const data = this.channels.get(storeId);
        if (data) this.handlePayload(storeId, { ...payload, table: 'store_themes' }, data.subscribers);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_policies' }, (payload) => {
        const data = this.channels.get(storeId);
        if (data) this.handlePayload(storeId, { ...payload, table: 'store_policies' }, data.subscribers);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'custom_html_components' }, (payload) => {
        const data = this.channels.get(storeId);
        if (data) this.handlePayload(storeId, { ...payload, table: 'custom_html_components' }, data.subscribers);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_media_assets' }, (payload) => {
        const data = this.channels.get(storeId);
        if (data) this.handlePayload(storeId, { ...payload, table: 'store_media_assets' }, data.subscribers);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_blueprints' }, (payload) => {
        const data = this.channels.get(storeId);
        if (data) this.handlePayload(storeId, { ...payload, table: 'store_blueprints' }, data.subscribers);
      })
      .on('broadcast', { event: 'heartbeat' }, () => {
        const data = this.channels.get(storeId);
        if (data) {
          data.lastPong = Date.now();
        }
      })
      .subscribe((status) => {
        const data = this.channels.get(storeId);
        if (!data) return;

        if (status === 'SUBSCRIBED') {
          this.setState(storeId, 'connected');
          data.reconnectAttempts = 0;
          data.lastPong = Date.now();
          this.setupHeartbeat(storeId);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          this.setState(storeId, 'reconnecting');
          this.scheduleReconnect(storeId);
        }
      });

    const data: ChannelData = {
      channel,
      client,
      bc,
      subscribers: new Set(),
      state: 'connecting',
      reconnectAttempts: 0,
      reconnectTimeout: null,
      heartbeatTimeout: null,
      lastPong: 0,
      messageCache: new Set(),
    };

    this.channels.set(storeId, data);
  }

  subscribe(storeId: string, callbacks: RealtimeCallbacks): () => void {
    if (!isPublicSupabaseConfigured() || typeof window === 'undefined') {
      return () => {};
    }

    const activeTenant = normalizeTenantStoreId(storeId || 'artisancrafts', 'artisancrafts');

    let data = this.channels.get(activeTenant);
    if (!data) {
      this.createChannel(activeTenant);
      data = this.channels.get(activeTenant)!;
    }

    data.subscribers.add(callbacks);

    return () => {
      const channelData = this.channels.get(activeTenant);
      if (!channelData) return;

      channelData.subscribers.delete(callbacks);

      if (channelData.subscribers.size === 0) {
        if (channelData.reconnectTimeout) {
          clearTimeout(channelData.reconnectTimeout);
        }
        if (channelData.heartbeatTimeout) {
          clearTimeout(channelData.heartbeatTimeout);
        }
        try {
          channelData.client.removeChannel(channelData.channel);
        } catch {}
        try {
          channelData.bc?.close();
        } catch {}
        this.channels.delete(activeTenant);
      }
    };
  }

  getConnectionState(storeId: string): ConnectionState {
    const activeTenant = normalizeTenantStoreId(storeId || 'artisancrafts', 'artisancrafts');
    return this.getState(activeTenant);
  }

  forceReconnect(storeId: string): void {
    const activeTenant = normalizeTenantStoreId(storeId || 'artisancrafts', 'artisancrafts');
    const data = this.channels.get(activeTenant);
    if (data) {
      data.reconnectAttempts = 0;
      this.reconnect(activeTenant);
    }
  }
}

export function useSupabaseRealtimeSync(options: SupabaseRealtimeSyncOptions): void {
  const { storeId, enabled = true, onBlueprintChange, onCatalogChange, onSettingsChange } = options;
  const callbacksRef = useRef({ onBlueprintChange, onCatalogChange, onSettingsChange });
  callbacksRef.current = { onBlueprintChange, onCatalogChange, onSettingsChange };

  useEffect(() => {
    if (!enabled) return;

    const manager = RealtimeManager.getInstance();
    const unsubscribe = manager.subscribe(storeId || 'artisancrafts', {
      onBlueprintChange: () => callbacksRef.current.onBlueprintChange?.(),
      onCatalogChange: () => callbacksRef.current.onCatalogChange?.(),
      onSettingsChange: () => callbacksRef.current.onSettingsChange?.(),
    });

    return unsubscribe;
  }, [storeId, enabled]);
}