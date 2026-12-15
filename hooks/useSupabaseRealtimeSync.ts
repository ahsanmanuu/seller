'use client';

import { useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';

export interface SupabaseRealtimeSyncOptions {
  storeId?: string;
  enabled?: boolean;
  onBlueprintChange?: () => void;
  onCatalogChange?: () => void;
  onSettingsChange?: () => void;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

function isPublicSupabaseConfigured(): boolean {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes('placeholder') &&
      !SUPABASE_URL.includes('your-project')
  );
}

/**
 * Silently subscribes to tenant-scoped Supabase Realtime Postgres changes
 * (products, collections, store_settings, store_blueprints, store_themes,
 * store_policies, custom_html_components, store_media_assets) and mirrors updates
 * onto BroadcastChannel so builder & live preview windows stay synchronized automatically.
 */
export function useSupabaseRealtimeSync(options: SupabaseRealtimeSyncOptions): void {
  const { storeId, enabled = true, onBlueprintChange, onCatalogChange, onSettingsChange } = options;
  const callbacksRef = useRef({ onBlueprintChange, onCatalogChange, onSettingsChange });
  callbacksRef.current = { onBlueprintChange, onCatalogChange, onSettingsChange };

  useEffect(() => {
    if (!enabled || !isPublicSupabaseConfigured() || typeof window === 'undefined') {
      return;
    }

    const activeTenant = normalizeTenantStoreId(storeId || 'artisancrafts', 'artisancrafts');
    let client: ReturnType<typeof createClient> | null = null;
    let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null;
    let bc: BroadcastChannel | null = null;

    try {
      client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      if ('BroadcastChannel' in window) {
        bc = new BroadcastChannel('sovereign_builder_sync');
      }

      const emitEvent = (type: string) => {
        try {
          bc?.postMessage({ type, storeId: activeTenant, ts: Date.now() });
        } catch {}
      };

      const matchesRowTenant = (payload: any): boolean => {
        const rowStore = payload?.new?.store_id ?? payload?.old?.store_id;
        if (!rowStore) return true;
        return isTenantMatch(String(rowStore), activeTenant);
      };

      channel = client
        .channel(`sovereign_realtime_${activeTenant}_${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, (payload) => {
          if (!matchesRowTenant(payload)) return;
          callbacksRef.current.onCatalogChange?.();
          emitEvent('CATALOG_PRODUCTS_UPDATED');
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'collections' }, (payload) => {
          if (!matchesRowTenant(payload)) return;
          callbacksRef.current.onCatalogChange?.();
          emitEvent('COLLECTIONS_UPDATED');
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, (payload) => {
          if (!matchesRowTenant(payload)) return;
          callbacksRef.current.onSettingsChange?.();
          emitEvent('STORE_SETTINGS_UPDATED');
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'store_themes' }, (payload) => {
          if (!matchesRowTenant(payload)) return;
          callbacksRef.current.onSettingsChange?.();
          emitEvent('THEME_UPDATED');
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'store_policies' }, (payload) => {
          if (!matchesRowTenant(payload)) return;
          callbacksRef.current.onSettingsChange?.();
          emitEvent('POLICIES_UPDATED');
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'custom_html_components' }, (payload) => {
          if (!matchesRowTenant(payload)) return;
          callbacksRef.current.onSettingsChange?.();
          emitEvent('CUSTOM_COMPONENTS_UPDATED');
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'store_media_assets' }, (payload) => {
          if (!matchesRowTenant(payload)) return;
          callbacksRef.current.onCatalogChange?.();
          emitEvent('MEDIA_LIBRARY_UPDATED');
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'store_blueprints' }, (payload) => {
          if (!matchesRowTenant(payload)) return;
          callbacksRef.current.onBlueprintChange?.();
          emitEvent('BLUEPRINT_UPDATED');
        })
        .subscribe();
    } catch {
      // Non-fatal: BroadcastChannel & storage events handle local offline sync seamlessly
    }

    return () => {
      try {
        if (channel && client) {
          client.removeChannel(channel);
        }
      } catch {}
      try {
        bc?.close();
      } catch {}
    };
  }, [storeId, enabled]);
}
