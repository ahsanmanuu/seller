import { prisma } from '@/lib/prisma';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';

let supabaseNetworkDownUntil = 0;

function isNetworkFailureError(err: any): boolean {
  const msg = String(err?.message || err || '');
  return /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|network/i.test(msg);
}

/**
 * Unified, schema-safe Supabase & Prisma mirror for all seller store settings domains.
 * Stores domain config inside `public.store_settings.settings[domainKey]` (onConflict: 'store_id'),
 * mirrors to `public.sync_app_state`, and mirrors to Prisma `AppStateRecord` / `SellerDomainConfig`.
 */
export async function syncStoreDomainSettingToSupabase(
  storeId: string,
  domainKey: string,
  sanitizedPayload: unknown
): Promise<void> {
  const cleanStoreId = String(storeId || 'artisancrafts').trim() || 'artisancrafts';
  const cleanDomain = String(domainKey || 'general').trim();
  const now = new Date().toISOString();
  const payloadJson = JSON.stringify(sanitizedPayload ?? {});

  // 1. Mirror to Prisma SQLite (non-blocking)
  try {
    await Promise.allSettled([
      (prisma as any).appStateRecord?.upsert?.({
        where: { namespace_scopeKey: { namespace: `seller_settings:${cleanDomain}`, scopeKey: cleanStoreId } },
        create: {
          namespace: `seller_settings:${cleanDomain}`,
          scopeKey: cleanStoreId,
          payloadJson,
        },
        update: { payloadJson },
      }),
      (prisma as any).sellerDomainConfig?.upsert?.({
        where: { storeId_domain: { storeId: cleanStoreId, domain: cleanDomain } },
        create: {
          storeId: cleanStoreId,
          domain: cleanDomain,
          payloadJson,
        },
        update: { payloadJson },
      }),
    ]);
  } catch {}

  // 2. Mirror to Supabase (`public.store_settings.settings` JSONB + `public.sync_app_state`)
  if (!isSupabaseConfigured() || !supabaseAdmin || Date.now() < supabaseNetworkDownUntil) return;
  try {
    const { data: existingRow, error: selErr } = await supabaseAdmin
      .from('store_settings')
      .select('settings')
      .eq('store_id', cleanStoreId)
      .maybeSingle();

    if (selErr && isNetworkFailureError(selErr)) {
      supabaseNetworkDownUntil = Date.now() + 30000;
      return;
    }

    const prevSettings =
      existingRow && typeof existingRow.settings === 'object' && existingRow.settings !== null
        ? existingRow.settings
        : {};

    const mergedSettings = {
      ...prevSettings,
      [cleanDomain]: sanitizedPayload,
      updatedAt: now,
    };

    await Promise.allSettled([
      supabaseAdmin
        .from('store_settings')
        .upsert(
          {
            store_id: cleanStoreId,
            settings: mergedSettings,
            updated_at: now,
          },
          { onConflict: 'store_id' }
        ),
      supabaseAdmin
        .from('sync_app_state')
        .upsert(
          {
            namespace: `seller_settings:${cleanDomain}`,
            scope_key: cleanStoreId,
            payload: sanitizedPayload ?? {},
            updated_at: now,
          },
          { onConflict: 'namespace,scope_key' }
        ),
    ]);
  } catch (err) {
    if (isNetworkFailureError(err)) supabaseNetworkDownUntil = Date.now() + 30000;
    // Non-blocking silent sync
  }
}

export async function syncAppStateRecordSilently(
  namespace: string,
  scopeKey: string,
  payload: unknown
): Promise<void> {
  const cleanNs = String(namespace || '').trim();
  const cleanKey = String(scopeKey || '').trim();
  if (!cleanNs || !cleanKey) return;
  const now = new Date().toISOString();
  const payloadJson = JSON.stringify(payload ?? {});

  try {
    await (prisma as any).appStateRecord?.upsert?.({
      where: { namespace_scopeKey: { namespace: cleanNs, scopeKey: cleanKey } },
      create: { namespace: cleanNs, scopeKey: cleanKey, payloadJson },
      update: { payloadJson },
    });
  } catch {}

  if (!isSupabaseConfigured() || !supabaseAdmin || Date.now() < supabaseNetworkDownUntil) return;
  try {
    const { error } = await supabaseAdmin
      .from('sync_app_state')
      .upsert(
        {
          namespace: cleanNs,
          scope_key: cleanKey,
          payload: payload ?? {},
          updated_at: now,
        },
        { onConflict: 'namespace,scope_key' }
      );
    if (error && isNetworkFailureError(error)) {
      supabaseNetworkDownUntil = Date.now() + 30000;
    }
  } catch (err) {
    if (isNetworkFailureError(err)) supabaseNetworkDownUntil = Date.now() + 30000;
  }
}
