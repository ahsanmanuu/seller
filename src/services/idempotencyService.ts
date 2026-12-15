/**
 * Webhook & External Ingestion Idempotency Service
 * Ensures exact-once delivery semantics across external webhooks
 * (WhatsApp, Meta Ads, Shopify, Razorpay, Shiprocket).
 */

import crypto from 'crypto';
import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';

interface IngestionEventRecord {
  provider: string;
  eventId: string;
  storeId?: string;
  status: 'processing' | 'completed' | 'failed';
  payloadHash: string;
  responsePayload?: any;
  createdAt: string;
}

// In-memory fallback ledger when Supabase offline
const localIdempotencyStore = new Map<string, IngestionEventRecord>();

export class IdempotencyService {
  /**
   * Generates a deterministic SHA-256 hash of the payload
   */
  public static hashPayload(payload: any): string {
    const raw = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  /**
   * Generates a fallback event ID if the webhook payload does not provide one
   */
  public static deriveEventId(provider: string, payload: any, fallbackId?: string): string {
    if (fallbackId && fallbackId.trim()) return fallbackId.trim();
    if (payload?.id) return String(payload.id);
    if (payload?.entry?.[0]?.id) return String(payload.entry[0].id);
    if (payload?.event_id) return String(payload.event_id);

    // Hash core identifying values as unique event identifier
    const hash = this.hashPayload(payload);
    return `${provider}_${hash.slice(0, 16)}`;
  }

  /**
   * Executes an ingestion action with guaranteed idempotency
   */
  public static async executeIdempotent<T>(
    provider: 'whatsapp' | 'meta_ads' | 'shopify' | 'razorpay' | 'shiprocket' | 'custom',
    eventId: string,
    payload: any,
    storeId: string = 'store_artisan_01',
    handler: () => Promise<T>
  ): Promise<{ alreadyProcessed: boolean; result: T }> {
    const key = `${provider}:${eventId}`;
    const payloadHash = this.hashPayload(payload);

    // 1. Check in-memory store first
    const cached = localIdempotencyStore.get(key);
    if (cached && cached.status === 'completed') {
      return { alreadyProcessed: true, result: cached.responsePayload as T };
    }

    // 2. Check Supabase DB if configured
    if (isSupabaseConfigured()) {
      try {
        const { data: existing } = await supabaseAdmin
          .from('webhook_idempotency_keys')
          .select('status, response_payload')
          .eq('provider', provider)
          .eq('event_id', eventId)
          .single();

        if (existing && existing.status === 'completed') {
          // Cache locally and return existing result
          localIdempotencyStore.set(key, {
            provider,
            eventId,
            storeId,
            status: 'completed',
            payloadHash,
            responsePayload: existing.response_payload,
            createdAt: new Date().toISOString()
          });
          return { alreadyProcessed: true, result: existing.response_payload as T };
        }

        // Insert processing record
        await supabaseAdmin.from('webhook_idempotency_keys').upsert({
          provider,
          event_id: eventId,
          store_id: storeId,
          status: 'processing',
          payload_hash: payloadHash,
          created_at: new Date().toISOString()
        });
      } catch (err) {
        console.warn('[IdempotencyService] Supabase check warning:', err);
      }
    }

    // Set local processing state
    localIdempotencyStore.set(key, {
      provider,
      eventId,
      storeId,
      status: 'processing',
      payloadHash,
      createdAt: new Date().toISOString()
    });

    try {
      // Execute the actual business handler
      const result = await handler();

      // Record completed state
      localIdempotencyStore.set(key, {
        provider,
        eventId,
        storeId,
        status: 'completed',
        payloadHash,
        responsePayload: result,
        createdAt: new Date().toISOString()
      });

      if (isSupabaseConfigured()) {
        try {
          await supabaseAdmin.from('webhook_idempotency_keys').upsert({
            provider,
            event_id: eventId,
            store_id: storeId,
            status: 'completed',
            payload_hash: payloadHash,
            response_payload: result,
            completed_at: new Date().toISOString()
          });
        } catch {}
      }

      return { alreadyProcessed: false, result };
    } catch (error: any) {
      localIdempotencyStore.set(key, {
        provider,
        eventId,
        storeId,
        status: 'failed',
        payloadHash,
        createdAt: new Date().toISOString()
      });

      if (isSupabaseConfigured()) {
        try {
          await supabaseAdmin.from('webhook_idempotency_keys').upsert({
            provider,
            event_id: eventId,
            store_id: storeId,
            status: 'failed',
            payload_hash: payloadHash,
            response_payload: { error: error.message }
          });
        } catch {}
      }

      throw error;
    }
  }
}

