import { redis } from '../redis';
import { ensureHydratedFromSupabase, syncPlatformAdminStateToSupabase } from '../storage/supabase-hydration';
import { emitRealtimeEvent } from '../realtime/event-bus';

// Persisted SuperAdmin buyer block/unblock overrides (additive KV store,
// same pattern as store-status-service). Buyer login checks this override.

export interface UserBlockOverride {
  blocked: boolean;
  updatedAt: string;
  reason?: string;
}

function slugKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-');
}

const keyOf = (slug: string) => `admin:user-block:${slug}`;

async function readUserBlockLocal(...ids: Array<string | undefined | null>): Promise<UserBlockOverride | null> {
  for (const raw of ids) {
    if (!raw) continue;
    try {
      const value = await redis.get(keyOf(slugKey(raw)));
      if (value) {
        const parsed = JSON.parse(value);
        if (parsed && typeof parsed.blocked === 'boolean') return parsed as UserBlockOverride;
      }
    } catch {}
  }
  return null;
}

export async function getUserBlockOverride(
  ...ids: Array<string | undefined | null>
): Promise<UserBlockOverride | null> {
  const localHit = await readUserBlockLocal(...ids);
  if (localHit) return localHit;
  await ensureHydratedFromSupabase().catch(() => false);
  return await readUserBlockLocal(...ids);
}

/**
 * Batch lookup for multiple buyers (avoids N+1 hydration calls in admin users registry).
 */
export async function getUserBlockOverridesBatch(
  buyers: Array<{ id?: string | null; email?: string | null }>
): Promise<Map<string, UserBlockOverride>> {
  const out = new Map<string, UserBlockOverride>();
  if (!buyers.length) return out;
  let needHydrate = false;
  for (const b of buyers) {
    const hit = await readUserBlockLocal(b.id, b.email);
    if (hit) {
      if (b.id) out.set(String(b.id).toLowerCase(), hit);
      if (b.email) out.set(String(b.email).trim().toLowerCase(), hit);
    } else {
      needHydrate = true;
    }
  }
  if (needHydrate) {
    await ensureHydratedFromSupabase().catch(() => false);
    for (const b of buyers) {
      const idKey = b.id ? String(b.id).toLowerCase() : '';
      const emKey = b.email ? String(b.email).trim().toLowerCase() : '';
      if ((idKey && out.has(idKey)) || (emKey && out.has(emKey))) continue;
      const hit = await readUserBlockLocal(b.id, b.email);
      if (hit) {
        if (idKey) out.set(idKey, hit);
        if (emKey) out.set(emKey, hit);
      }
    }
  }
  return out;
}

export async function setUserBlockOverride(
  keys: string[],
  blocked: boolean,
  reason?: string
): Promise<UserBlockOverride> {
  const record: UserBlockOverride = {
    blocked: Boolean(blocked),
    updatedAt: new Date().toISOString(),
    ...(reason ? { reason: String(reason).slice(0, 200) } : {}),
  };
  const raw = JSON.stringify(record);
  for (const k of keys) {
    if (!k) continue;
    const sk = slugKey(k);
    try {
      await redis.set(keyOf(sk), raw);
    } catch {}
    await syncPlatformAdminStateToSupabase('userBlocks', sk, record).catch(() => undefined);
  }
  emitRealtimeEvent({ table: 'buyer_accounts', eventType: 'UPDATE', recordId: keys[0] || null });
  return record;
}

export async function isUserBlocked(...ids: Array<string | undefined | null>): Promise<boolean> {
  const override = await getUserBlockOverride(...ids);
  return Boolean(override?.blocked);
}

// Platform admin contact shown to blocked buyers (env-overridable, same
// SUPPORT_* variables the seller lock screen uses).
export function getPlatformAdminContact(): { phone: string; email: string } {
  return {
    phone: String(process.env.SUPPORT_PHONE || '+91 98765 43210'),
    email: String(process.env.SUPPORT_EMAIL || 'support@sellerhub.in'),
  };
}

export function buildUserBlockedMessage(contact: { phone: string; email: string }): string {
  return `Your account has been blocked due to irregular activities. Please contact the admin at ${contact.phone} and ${contact.email}. Thank you for your patience.`;
}
