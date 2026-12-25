import { prisma } from '@/lib/prisma';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { safeSupabaseUpsert } from '@/lib/geo/persist-location';
import { emitRealtimeEvent, registerRealtimeCacheInvalidator } from '@/lib/realtime/event-bus';

let supabaseNetworkDownUntil = 0;

function isNetworkFailureError(err: any): boolean {
  const msg = String(err?.message || err || '');
  return /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|network/i.test(msg);
}

const EPHEMERAL_TEST_PREFIX_RE =
  /^(kyc_iso_|kyc_guard_|support_iso_|sup_a_|sup_b_|sup_exp_|ld_|polstore|polver|antigravity_e2e_|test[-_]|audit[-_]|smoke[-_]|crm_test_|ord_test_|int_test_)/i;

function isEphemeralTestStore(storeId: string): boolean {
  return EPHEMERAL_TEST_PREFIX_RE.test(String(storeId || '').trim());
}

function shouldUseSupabaseCloud(): boolean {
  if (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') return false;
  return Boolean(isSupabaseConfigured() && supabaseAdmin && Date.now() >= supabaseNetworkDownUntil);
}

let cachedStoreAliasMapAt = 0;
let cachedStoreAliasMap = new Map<string, string>();

async function resolveSupabaseStoreId(rawStoreId: string): Promise<string | null> {
  if (!shouldUseSupabaseCloud() || !supabaseAdmin) return null;
  const clean = String(rawStoreId || '').trim().toLowerCase();
  if (!clean) return null;
  if (Date.now() - cachedStoreAliasMapAt < 60000 && cachedStoreAliasMap.has(clean)) {
    return cachedStoreAliasMap.get(clean) || null;
  }
  try {
    const { data, error } = await supabaseAdmin.from('stores').select('id,slug');
    if (error) {
      if (isNetworkFailureError(error)) supabaseNetworkDownUntil = Date.now() + 30000;
      return null;
    }
    const next = new Map<string, string>();
    for (const row of data || []) {
      if (row.id) next.set(String(row.id).toLowerCase(), String(row.id));
      if (row.slug && row.id) next.set(String(row.slug).toLowerCase(), String(row.id));
    }
    if (next.has('artisancrafts')) next.set('default', next.get('artisancrafts')!);
    cachedStoreAliasMap = next;
    cachedStoreAliasMapAt = Date.now();
    return cachedStoreAliasMap.get(clean) || null;
  } catch (err) {
    if (isNetworkFailureError(err)) supabaseNetworkDownUntil = Date.now() + 30000;
    return null;
  }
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
  emitRealtimeEvent({ table: 'store_settings', eventType: 'UPDATE', storeId: cleanStoreId, recordId: cleanDomain });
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
  if ((isEphemeralTestStore(cleanStoreId) && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') || !shouldUseSupabaseCloud() || !supabaseAdmin) return;
  try {
    const targetStoreId = (await resolveSupabaseStoreId(cleanStoreId)) || cleanStoreId;
    const { data: existingRow, error: selErr } = await supabaseAdmin
      .from('store_settings')
      .select('settings')
      .eq('store_id', targetStoreId)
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

    const ops: Array<PromiseLike<any>> = [
      supabaseAdmin
        .from('store_settings')
        .upsert(
          {
            store_id: targetStoreId,
            settings: mergedSettings,
            updated_at: now,
          },
          { onConflict: 'store_id' }
        ),
    ];
    if (canQueryOptionalTable('sync_app_state')) {
      ops.push(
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
          )
          .then((r) => {
            if (r.error) markIfMissingTable('sync_app_state', r.error);
          })
      );
    }
    await Promise.allSettled(ops);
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

const missingTableUntil = new Map<string, number>();

function markIfMissingTable(tableName: string, error: any): boolean {
  const msg = String(error?.message || error?.details || '');
  if (/Could not find the table|relation .* does not exist/i.test(msg)) {
    missingTableUntil.set(tableName, Date.now() + 60000);
    return true;
  }
  return false;
}

function canQueryOptionalTable(tableName: string): boolean {
  const until = missingTableUntil.get(tableName) || 0;
  return Date.now() >= until;
}

export interface KycSupabaseRecordLike {
  storeId: string;
  storeName: string;
  verificationStatus: string;
  readinessScore?: number;
  owner?: Record<string, any>;
  bank?: Record<string, any>;
  documents?: any[];
  locations?: any[];
  membership?: Record<string, any>;
  adminReview?: Record<string, any>;
  submittedAt?: string;
  updatedAt?: string;
}

function computeMembershipPaymentMeta(m: Record<string, any> | undefined) {
  const planType = String(m?.planType || 'starter');
  const isPremium =
    planType !== 'SOVEREIGN_FREE_0_COMM' &&
    planType !== 'starter' &&
    Boolean(planType);
  const expMs = m?.expiresAt ? new Date(m.expiresAt).getTime() : NaN;
  const daysRemaining = Number.isFinite(expMs)
    ? Math.max(0, Math.ceil((expMs - Date.now()) / 86400000))
    : typeof m?.daysRemaining === 'number'
      ? m.daysRemaining
      : null;

  if (!m?.startedAt && daysRemaining === null) {
    return { status: 'NONE', detail: 'Not subscribed', isPremium, daysRemaining };
  }
  if (daysRemaining !== null && daysRemaining < 0) {
    return {
      status: 'FAIL',
      detail: isPremium ? 'Expired — renewal unpaid' : 'Expired — renew to continue',
      isPremium,
      daysRemaining,
    };
  }
  if (daysRemaining !== null && daysRemaining <= 30) {
    return {
      status: 'PENDING',
      detail: isPremium ? `Renewal payment due (${daysRemaining}d)` : `Renewal due (${daysRemaining}d)`,
      isPremium,
      daysRemaining,
    };
  }
  return {
    status: 'OK',
    detail: isPremium ? 'Active · paid plan' : 'Active · free plan',
    isPremium,
    daysRemaining,
  };
}

/**
 * Syncs a seller's KYC + Premium Membership record to Prisma (SellerKycProfile) and Supabase
 * across both existing live schema (`store_settings`, `stores`) and optional dedicated tables
 * (`premium_memberships`, `seller_kyc_profiles`, `sync_app_state`).
 */
export async function syncKycAndMembershipToSupabase(
  record: KycSupabaseRecordLike,
  options?: { allowTestIds?: boolean }
): Promise<void> {
  const cleanStoreId = String(record?.storeId || '').trim();
  if (!cleanStoreId) return;

  const isEphemeralTest = /^kyc_iso_/i.test(cleanStoreId);
  const now = record.updatedAt || new Date().toISOString();
  const bankMaskedSafe = {
    ...(record.bank || {}),
    // Never write unmasked full bank account numbers to shared cloud settings
    accountNumber: undefined,
  };

  // 1. Prisma local persistence
  try {
    await (prisma as any).sellerKycProfile?.upsert?.({
      where: { storeId: cleanStoreId },
      create: {
        storeId: cleanStoreId,
        ownerName: String(record.owner?.fullName || record.storeName || ''),
        pan: String(record.owner?.panNumber || ''),
        gstin: String(record.owner?.gstNumber || ''),
        verificationStatus: String(record.verificationStatus || 'ACTION_REQUIRED'),
        bankJson: JSON.stringify(record.bank || {}),
        documentsJson: JSON.stringify(record.documents || []),
        locationsJson: JSON.stringify(record.locations || []),
        membershipJson: JSON.stringify(record.membership || {}),
      },
      update: {
        ownerName: String(record.owner?.fullName || record.storeName || ''),
        pan: String(record.owner?.panNumber || ''),
        gstin: String(record.owner?.gstNumber || ''),
        verificationStatus: String(record.verificationStatus || 'ACTION_REQUIRED'),
        bankJson: JSON.stringify(record.bank || {}),
        documentsJson: JSON.stringify(record.documents || []),
        locationsJson: JSON.stringify(record.locations || []),
        membershipJson: JSON.stringify(record.membership || {}),
      },
    });
  } catch {}

  if (isEphemeralTest && !options?.allowTestIds) return;
  if (!isSupabaseConfigured() || !supabaseAdmin || Date.now() < supabaseNetworkDownUntil) return;

  try {
    const m = record.membership || {};
    const payMeta = computeMembershipPaymentMeta(m);
    const startMs = m.startedAt ? new Date(m.startedAt).getTime() : NaN;
    const expMs = m.expiresAt ? new Date(m.expiresAt).getTime() : NaN;
    const cycleDays = m.billingCycle === 'MONTHLY' ? 30.44 : 365.25;
    const spanDays =
      Number.isFinite(startMs) && Number.isFinite(expMs)
        ? Math.max(0, (expMs - startMs) / 86400000)
        : 0;
    const timesTaken = !m.startedAt
      ? 0
      : m.billingCycle === 'LIFETIME'
        ? 1
        : Math.max(1, Math.round(spanDays / cycleDays));

    // Look up matching row in public.stores so we update both canonical store_id and slug
    const { data: matchedStores } = await supabaseAdmin
      .from('stores')
      .select('id,slug,preferences,settings')
      .or(`id.eq.${cleanStoreId},slug.eq.${cleanStoreId}`)
      .limit(2);

    const storeRow = Array.isArray(matchedStores) && matchedStores.length > 0 ? matchedStores[0] : null;
    const targetSettingsIds = Array.from(
      new Set([cleanStoreId, storeRow?.id].filter((x): x is string => Boolean(x && String(x).trim())))
    );

    const kycSummary = {
      storeId: cleanStoreId,
      storeName: record.storeName,
      verificationStatus: record.verificationStatus,
      readinessScore: record.readinessScore ?? 0,
      owner: {
        fullName: record.owner?.fullName || '',
        email: record.owner?.email || '',
        phone: record.owner?.phone || '',
        designation: record.owner?.designation || '',
        panNumber: record.owner?.panNumber || '',
        gstNumber: record.owner?.gstNumber || '',
        profilePhotoUrl: record.owner?.profilePhotoUrl || '',
      },
      bank: bankMaskedSafe,
      documents: (record.documents || []).map((d: any) => ({
        docType: d.docType,
        label: d.label,
        fileName: d.fileName,
        mimeType: d.mimeType,
        url: d.url,
        verified: Boolean(d.verified),
        uploadedAt: d.uploadedAt,
      })),
      locations: record.locations || [],
      adminReview: record.adminReview || null,
      submittedAt: record.submittedAt || null,
      updatedAt: now,
    };

    const membershipPayload = {
      planType: String(m.planType || 'SOVEREIGN_FREE_0_COMM'),
      planLabel: String(m.planLabel || 'SellerHub 0% Commission Plan'),
      billingCycle: String(m.billingCycle || 'ANNUAL'),
      durationMonths: Number(m.durationMonths || 12),
      startedAt: m.startedAt || now,
      expiresAt: m.expiresAt || new Date(Date.now() + 365 * 86400000).toISOString(),
      daysRemaining: payMeta.daysRemaining,
      autoRenew: m.autoRenew !== false,
      commissionRate: Number(m.commissionRate ?? 0),
      status: String(m.status || 'ACTIVE'),
      paymentStatus: payMeta.status,
      paymentDetail: payMeta.detail,
      isPremium: payMeta.isPremium,
      timesTaken,
      updatedAt: now,
    };

    // Write into public.store_settings for canonical id (and storeRow.id if distinct)
    await Promise.allSettled(
      targetSettingsIds.map(async (sid) => {
        const { data: existingRow } = await supabaseAdmin!
          .from('store_settings')
          .select('settings')
          .eq('store_id', sid)
          .maybeSingle();
        const prev =
          existingRow && typeof existingRow.settings === 'object' && existingRow.settings !== null
            ? existingRow.settings
            : {};
        return supabaseAdmin!.from('store_settings').upsert(
          {
            store_id: sid,
            settings: {
              ...prev,
              kyc: kycSummary,
              membership: membershipPayload,
              updatedAt: now,
            },
            updated_at: now,
          },
          { onConflict: 'store_id' }
        );
      })
    );

    // Mirror membership & verified status on public.stores if store exists
    if (storeRow) {
      const prevPref =
        storeRow.preferences && typeof storeRow.preferences === 'object' ? storeRow.preferences : {};
      const prevSet =
        storeRow.settings && typeof storeRow.settings === 'object' ? storeRow.settings : {};
      await supabaseAdmin
        .from('stores')
        .update({
          preferences: {
            ...prevPref,
            membership: membershipPayload,
            locations: record.locations || [],
          },
          settings: {
            ...prevSet,
            kycStatus: record.verificationStatus,
            membership: membershipPayload,
          },
        })
        .eq('id', storeRow.id);
    }

    // Also mirror into dedicated tables if deployed in Supabase
    if (canQueryOptionalTable('premium_memberships')) {
      const { error: pmErr } = await supabaseAdmin.from('premium_memberships').upsert(
        {
          store_id: cleanStoreId,
          slug: storeRow?.slug || cleanStoreId,
          store_name: record.storeName || cleanStoreId,
          owner_name: record.owner?.fullName || '',
          owner_email: record.owner?.email || '',
          owner_phone: record.owner?.phone || '',
          plan_type: membershipPayload.planType,
          plan_label: membershipPayload.planLabel,
          billing_cycle: membershipPayload.billingCycle,
          duration_months: membershipPayload.durationMonths,
          started_at: membershipPayload.startedAt,
          expires_at: membershipPayload.expiresAt,
          days_remaining: membershipPayload.daysRemaining ?? 365,
          auto_renew: membershipPayload.autoRenew,
          commission_rate: membershipPayload.commissionRate,
          payment_status: payMeta.status,
          payment_detail: payMeta.detail,
          account_status: 'ACTIVE',
          kyc_status: record.verificationStatus || 'ACTION_REQUIRED',
          is_premium: payMeta.isPremium,
          times_taken: timesTaken,
          metadata: { locations: record.locations || [] },
          updated_at: now,
        },
        { onConflict: 'store_id' }
      );
      if (pmErr) markIfMissingTable('premium_memberships', pmErr);
    }

    if (canQueryOptionalTable('seller_kyc_profiles')) {
      const { error: kycErr } = await supabaseAdmin.from('seller_kyc_profiles').upsert(
        {
          store_id: cleanStoreId,
          store_name: record.storeName || cleanStoreId,
          owner_name: record.owner?.fullName || '',
          pan: record.owner?.panNumber || '',
          gstin: record.owner?.gstNumber || '',
          verification_status: record.verificationStatus || 'ACTION_REQUIRED',
          readiness_score: record.readinessScore ?? 0,
          owner_json: kycSummary.owner,
          bank_json: bankMaskedSafe,
          documents_json: kycSummary.documents,
          locations_json: record.locations || [],
          membership_json: membershipPayload,
          admin_review_json: record.adminReview || null,
          submitted_at: record.submittedAt || null,
          updated_at: now,
        },
        { onConflict: 'store_id' }
      );
      if (kycErr) markIfMissingTable('seller_kyc_profiles', kycErr);
    }
  } catch (err) {
    if (isNetworkFailureError(err)) supabaseNetworkDownUntil = Date.now() + 30000;
  }
}

let cachedSupabaseKycAt = 0;
let cachedSupabaseKycList: KycSupabaseRecordLike[] = [];
let inFlightSupabaseKyc: Promise<KycSupabaseRecordLike[]> | null = null;

export function invalidateSupabaseKycCache(): void {
  cachedSupabaseKycAt = 0;
  cachedCloudBundleAt = 0;
  cachedTicketsAt = 0;
  cachedWarrantiesAt = 0;
  cachedUsersAt = 0;
}

registerRealtimeCacheInvalidator(() => {
  invalidateSupabaseKycCache();
});

/**
 * Hydrates KYC and Premium Membership records from Supabase (`store_settings`, `stores`,
 * `premium_memberships`, `seller_kyc_profiles`) with 45s in-memory caching + in-flight coalescing.
 */
export async function fetchAllKycAndMembershipsFromSupabase(
  force = false
): Promise<KycSupabaseRecordLike[]> {
  if (!isSupabaseConfigured() || !supabaseAdmin || Date.now() < supabaseNetworkDownUntil) {
    return cachedSupabaseKycList;
  }
  const age = Date.now() - cachedSupabaseKycAt;
  if (!force && age < 45000 && cachedSupabaseKycList.length > 0) {
    return cachedSupabaseKycList;
  }
  if (!force && age < 180000 && cachedSupabaseKycList.length > 0) {
    if (!inFlightSupabaseKyc) void fetchAllKycAndMembershipsFromSupabase(true).catch(() => []);
    return cachedSupabaseKycList;
  }
  if (inFlightSupabaseKyc) return inFlightSupabaseKyc;

  inFlightSupabaseKyc = (async () => {
  try {
    const [settingsRes, storesRes, pmRes] = await Promise.all([
      supabaseAdmin.from('store_settings').select('store_id,settings,updated_at'),
      supabaseAdmin.from('stores').select('id,name,slug,owner_email,phone,preferences,settings,created_at'),
      canQueryOptionalTable('premium_memberships')
        ? supabaseAdmin.from('premium_memberships').select('*')
        : Promise.resolve({ data: null, error: null } as any),
    ]);

    if (settingsRes.error && isNetworkFailureError(settingsRes.error)) {
      supabaseNetworkDownUntil = Date.now() + 30000;
      return [];
    }
    if (pmRes?.error) markIfMissingTable('premium_memberships', pmRes.error);

    const storesById = new Map<string, any>();
    const storesList = Array.isArray(storesRes.data) ? storesRes.data : [];
    for (const st of storesList) {
      if (st.id) storesById.set(String(st.id).toLowerCase(), st);
      if (st.slug) storesById.set(String(st.slug).toLowerCase(), st);
    }

    const byKey = new Map<string, KycSupabaseRecordLike>();

    // Priority 1: Dedicated premium_memberships table rows (if table exists)
    if (Array.isArray(pmRes?.data)) {
      for (const row of pmRes.data) {
        const key = String(row.slug || row.store_id || '').trim();
        if (!key) continue;
        byKey.set(key.toLowerCase(), {
          storeId: key,
          storeName: String(row.store_name || key),
          verificationStatus: String(row.kyc_status || 'ACTION_REQUIRED'),
          owner: {
            fullName: String(row.owner_name || ''),
            email: String(row.owner_email || ''),
            phone: String(row.owner_phone || ''),
          },
          locations: Array.isArray(row.metadata?.locations) ? row.metadata.locations : [],
          membership: {
            planType: String(row.plan_type || 'SOVEREIGN_FREE_0_COMM'),
            planLabel: String(row.plan_label || 'SellerHub 0% Commission Plan'),
            billingCycle: String(row.billing_cycle || 'ANNUAL'),
            durationMonths: Number(row.duration_months || 12),
            startedAt: row.started_at || undefined,
            expiresAt: row.expires_at || undefined,
            daysRemaining: row.days_remaining ?? undefined,
            autoRenew: row.auto_renew !== false,
            commissionRate: Number(row.commission_rate ?? 0),
            status: row.payment_status === 'FAIL' ? 'EXPIRED' : row.payment_status === 'PENDING' ? 'EXPIRING_SOON' : 'ACTIVE',
          },
          updatedAt: row.updated_at || undefined,
        });
      }
    }

    // Priority 2: public.store_settings JSONB kyc + membership blobs
    for (const row of Array.isArray(settingsRes.data) ? settingsRes.data : []) {
      const s: any = row.settings || {};
      if (!s.kyc && !s.membership) continue;
      const storeRow = storesById.get(String(row.store_id || '').toLowerCase());
      const canonicalId = String(s.kyc?.storeId || storeRow?.slug || row.store_id || '').trim();
      if (!canonicalId) continue;
      const existing = byKey.get(canonicalId.toLowerCase());
      byKey.set(canonicalId.toLowerCase(), {
        ...(existing || {}),
        storeId: canonicalId,
        storeName: String(s.kyc?.storeName || storeRow?.name || existing?.storeName || canonicalId),
        verificationStatus: String(s.kyc?.verificationStatus || existing?.verificationStatus || 'ACTION_REQUIRED'),
        readinessScore: s.kyc?.readinessScore ?? existing?.readinessScore ?? 25,
        owner: s.kyc?.owner || existing?.owner || {
          fullName: storeRow?.name || canonicalId,
          email: storeRow?.owner_email || '',
          phone: storeRow?.phone || '',
        },
        bank: s.kyc?.bank || existing?.bank || {},
        documents: Array.isArray(s.kyc?.documents) ? s.kyc.documents : existing?.documents || [],
        locations: Array.isArray(s.kyc?.locations) ? s.kyc.locations : existing?.locations || [],
        membership: s.membership || existing?.membership,
        adminReview: s.kyc?.adminReview || existing?.adminReview,
        submittedAt: s.kyc?.submittedAt || existing?.submittedAt,
        updatedAt: row.updated_at || existing?.updatedAt,
      });
    }

    // Priority 3: public.stores baseline membership/preferences for stores not yet in store_settings
    for (const st of storesList) {
      const canonicalId = String(st.slug || st.id || '').trim();
      if (!canonicalId || byKey.has(canonicalId.toLowerCase())) continue;
      const mem = st.preferences?.membership || st.settings?.membership;
      const startedAt = mem?.startedAt || st.created_at || new Date().toISOString();
      const expiresAt =
        mem?.expiresAt ||
        new Date(new Date(startedAt).getTime() + 365 * 86400000).toISOString();
      byKey.set(canonicalId.toLowerCase(), {
        storeId: canonicalId,
        storeName: String(st.name || canonicalId),
        verificationStatus: String(st.settings?.kycStatus || 'ACTION_REQUIRED'),
        owner: {
          fullName: `${st.name || canonicalId} Merchant`,
          email: String(st.owner_email || ''),
          phone: String(st.phone || ''),
        },
        locations: Array.isArray(st.preferences?.locations) ? st.preferences.locations : [],
        membership: {
          planType: String(mem?.planType || 'SOVEREIGN_FREE_0_COMM'),
          planLabel: String(mem?.planLabel || 'SellerHub 0% Commission Plan'),
          billingCycle: String(mem?.billingCycle || 'ANNUAL'),
          durationMonths: Number(mem?.durationMonths || 12),
          startedAt,
          expiresAt,
          autoRenew: mem?.autoRenew !== false,
          commissionRate: Number(mem?.commissionRate ?? 0),
          status: String(mem?.status || 'ACTIVE'),
        },
        updatedAt: st.created_at || undefined,
      });
    }

    cachedSupabaseKycList = Array.from(byKey.values());
    cachedSupabaseKycAt = Date.now();
    return cachedSupabaseKycList;
  } catch (err) {
    if (isNetworkFailureError(err)) supabaseNetworkDownUntil = Date.now() + 30000;
    return cachedSupabaseKycList;
  } finally {
    inFlightSupabaseKyc = null;
  }
  })();
  return inFlightSupabaseKyc;
}

let cachedCloudBundleAt = 0;
let cachedCloudBundle: {
  stores: any[];
  settingsRows: Array<{ store_id: string; settings: Record<string, any>; updated_at?: string }>;
  storeByKey: Map<string, any>;
} | null = null;
let inFlightCloudBundle: Promise<{
  stores: any[];
  settingsRows: Array<{ store_id: string; settings: Record<string, any>; updated_at?: string }>;
  storeByKey: Map<string, any>;
}> | null = null;

export async function fetchSupabaseStoresAndSettings(force = false): Promise<{
  stores: any[];
  settingsRows: Array<{ store_id: string; settings: Record<string, any>; updated_at?: string }>;
  storeByKey: Map<string, any>;
}> {
  if (!shouldUseSupabaseCloud() || !supabaseAdmin) {
    return { stores: [], settingsRows: [], storeByKey: new Map() };
  }
  const age = Date.now() - cachedCloudBundleAt;
  if (!force && cachedCloudBundle && age < 45000) {
    return cachedCloudBundle;
  }
  if (!force && cachedCloudBundle && age < 180000) {
    if (!inFlightCloudBundle) void fetchSupabaseStoresAndSettings(true).catch(() => null);
    return cachedCloudBundle;
  }
  if (inFlightCloudBundle) return inFlightCloudBundle;

  inFlightCloudBundle = (async () => {
  try {
    const [stRes, ssRes] = await Promise.all([
      supabaseAdmin.from('stores').select('id,name,slug,owner_email,phone,preferences,settings,created_at'),
      supabaseAdmin.from('store_settings').select('store_id,settings,updated_at'),
    ]);
    if (stRes.error && isNetworkFailureError(stRes.error)) {
      supabaseNetworkDownUntil = Date.now() + 30000;
      return cachedCloudBundle || { stores: [], settingsRows: [], storeByKey: new Map() };
    }
    const stores = Array.isArray(stRes.data) ? stRes.data : [];
    const settingsRows = (Array.isArray(ssRes.data) ? ssRes.data : []).map((r: any) => ({
      store_id: String(r.store_id || ''),
      settings: r.settings && typeof r.settings === 'object' ? r.settings : {},
      updated_at: r.updated_at || undefined,
    }));
    const storeByKey = new Map<string, any>();
    for (const s of stores) {
      if (s.id) storeByKey.set(String(s.id).toLowerCase(), s);
      if (s.slug) storeByKey.set(String(s.slug).toLowerCase(), s);
    }
    cachedCloudBundle = { stores, settingsRows, storeByKey };
    cachedCloudBundleAt = Date.now();
    return cachedCloudBundle;
  } catch (err) {
    if (isNetworkFailureError(err)) supabaseNetworkDownUntil = Date.now() + 30000;
    return cachedCloudBundle || { stores: [], settingsRows: [], storeByKey: new Map() };
  } finally {
    inFlightCloudBundle = null;
  }
  })();
  return inFlightCloudBundle;
}

export async function fetchSupabaseDomainStates<T = any>(domainKey: string): Promise<Array<T & { storeId: string }>> {
  const { settingsRows, storeByKey } = await fetchSupabaseStoresAndSettings();
  const out: Array<T & { storeId: string }> = [];
  for (const row of settingsRows) {
    const val = row.settings?.[domainKey];
    if (!val || typeof val !== 'object') continue;
    const st = storeByKey.get(row.store_id.toLowerCase());
    const storeId = String((val as any).storeId || st?.slug || row.store_id || '').trim();
    if (!storeId) continue;
    out.push({ ...(val as T), storeId });
  }
  return out;
}

export async function syncSupportTicketsToSupabaseSilently(
  rawStoreId: string,
  conversations: any[]
): Promise<void> {
  const cleanStoreId = String(rawStoreId || '').trim();
  if (!cleanStoreId || (isEphemeralTestStore(cleanStoreId) && process.env.FORCE_SUPABASE_TEST_SYNC !== '1')) return;
  if (!shouldUseSupabaseCloud() || !supabaseAdmin) return;
  const slim = (conversations || []).slice(0, 120);
  await syncStoreDomainSettingToSupabase(cleanStoreId, 'supportTickets', slim);
  try {
    const resolvedId = (await resolveSupabaseStoreId(cleanStoreId)) || cleanStoreId;
    if (!resolvedId) return;
    await Promise.allSettled(
      slim.slice(0, 40).map((c: any) =>
        safeSupabaseUpsert(
          'customer_tickets',
          {
            id: String(c.id),
            ticket_number: String(c.ticketNumber || c.id),
            store_id: resolvedId,
            customer_email: String(c.customerEmail || ''),
            customer_name: String(c.customerName || 'Customer'),
            customer_phone: String(c.customerPhone || ''),
            category: String(c.category || 'GENERAL'),
            order_id: c.orderId ? String(c.orderId) : null,
            order_number: c.orderNumber ? String(c.orderNumber) : null,
            subject: String(c.subject || 'Support Inquiry'),
            description: String(c.messages?.[0]?.text || c.subject || ''),
            status: String(c.status || 'OPEN'),
            priority: String(c.priority || 'MEDIUM'),
            sla_hours: 24,
            ai_handled: Boolean(c.aiSuggestedReply),
            messages: Array.isArray(c.messages) ? c.messages : [],
            created_at: c.createdAt || new Date().toISOString(),
            updated_at: c.updatedAt || new Date().toISOString(),
          },
          'id'
        )
      )
    );
  } catch {}
}

let cachedTicketsAt = 0;
let cachedTicketsList: any[] = [];
let inFlightTickets: Promise<any[]> | null = null;

export async function fetchSupabaseSupportTickets(force = false): Promise<any[]> {
  if (!shouldUseSupabaseCloud() || !supabaseAdmin) return [];
  const age = Date.now() - cachedTicketsAt;
  if (!force && age < 35000 && cachedTicketsAt > 0) return cachedTicketsList;
  if (!force && age < 120000 && cachedTicketsAt > 0) {
    if (!inFlightTickets) void fetchSupabaseSupportTickets(true).catch(() => []);
    return cachedTicketsList;
  }
  if (inFlightTickets) return inFlightTickets;

  inFlightTickets = (async () => {
  try {
    const [{ settingsRows, storeByKey }, { data: rows }] = await Promise.all([
      fetchSupabaseStoresAndSettings(),
      supabaseAdmin.from('customer_tickets').select('*'),
    ]);
    const byId = new Map<string, any>();
    for (const r of rows || []) {
      const st = storeByKey.get(String(r.store_id || '').toLowerCase());
      byId.set(String(r.id), {
        id: String(r.id),
        ticketNumber: String(r.ticket_number || r.id),
        storeId: String(st?.slug || r.store_id || 'artisancrafts'),
        customerName: String(r.customer_name || 'Customer'),
        customerEmail: String(r.customer_email || ''),
        customerPhone: String(r.customer_phone || ''),
        channel: 'STOREFRONT_CHAT',
        category: String(r.category || 'GENERAL'),
        priority: String(r.priority || 'MEDIUM'),
        status: String(r.status || 'OPEN'),
        subject: String(r.subject || 'Support Inquiry'),
        orderId: r.order_id || undefined,
        orderNumber: r.order_number || undefined,
        messages: Array.isArray(r.messages) ? r.messages : [],
        createdAt: r.created_at || new Date().toISOString(),
        updatedAt: r.updated_at || r.created_at || new Date().toISOString(),
      });
    }
    for (const row of settingsRows) {
      const list = row.settings?.supportTickets;
      if (!Array.isArray(list)) continue;
      for (const c of list) {
        if (c?.id && !byId.has(String(c.id))) byId.set(String(c.id), c);
      }
    }
    cachedTicketsList = Array.from(byId.values());
    cachedTicketsAt = Date.now();
    return cachedTicketsList;
  } catch {
    return cachedTicketsList;
  } finally {
    inFlightTickets = null;
  }
  })();
  return inFlightTickets;
}

export async function syncWarrantiesToSupabaseSilently(warranties: any[]): Promise<void> {
  if (!shouldUseSupabaseCloud() || !supabaseAdmin) return;
  const byStore = new Map<string, any[]>();
  for (const w of warranties || []) {
    const sid = String(w?.storeId || '').trim();
    if (!sid || (isEphemeralTestStore(sid) && process.env.FORCE_SUPABASE_TEST_SYNC !== '1')) continue;
    const arr = byStore.get(sid) || [];
    arr.push(w);
    byStore.set(sid, arr);
  }
  await Promise.allSettled(
    Array.from(byStore.entries()).map(async ([sid, list]) => {
      await syncStoreDomainSettingToSupabase(sid, 'warrantiesList', list);
      const resolvedId = (await resolveSupabaseStoreId(sid)) || sid;
      await Promise.allSettled(
        list.map((w: any) =>
          safeSupabaseUpsert(
            'customer_warranties',
            {
              id: String(w.id),
              warranty_code: String(w.serialNumber || w.id),
              store_id: resolvedId,
              order_id: w.orderId ? String(w.orderId) : null,
              order_number: w.orderNumber ? String(w.orderNumber) : null,
              product_id: String(w.productId || 'prod_default'),
              product_title: String(w.productTitle || 'Product'),
              customer_email: String(w.customerEmail || ''),
              customer_name: String(w.customerName || 'Customer'),
              gi_certified: false,
              coverage_months: Number(w.warrantyMonths || 12),
              valid_until: w.expiresAt || null,
              status: String(w.status || 'ACTIVE'),
              claims_count: Array.isArray(w.claims) ? w.claims.length : 0,
              claims_history: Array.isArray(w.claims) ? w.claims : [],
              created_at: w.createdAt || new Date().toISOString(),
            },
            'id'
          )
        )
      );
    })
  );
}

let cachedWarrantiesAt = 0;
let cachedWarrantiesList: any[] = [];
let inFlightWarranties: Promise<any[]> | null = null;

export async function fetchSupabaseWarranties(force = false): Promise<any[]> {
  if (!shouldUseSupabaseCloud() || !supabaseAdmin) return [];
  const age = Date.now() - cachedWarrantiesAt;
  if (!force && age < 35000 && cachedWarrantiesAt > 0) return cachedWarrantiesList;
  if (!force && age < 120000 && cachedWarrantiesAt > 0) {
    if (!inFlightWarranties) void fetchSupabaseWarranties(true).catch(() => []);
    return cachedWarrantiesList;
  }
  if (inFlightWarranties) return inFlightWarranties;

  inFlightWarranties = (async () => {
  try {
    const [{ settingsRows, storeByKey }, { data: rows }] = await Promise.all([
      fetchSupabaseStoresAndSettings(),
      supabaseAdmin.from('customer_warranties').select('*'),
    ]);
    const byId = new Map<string, any>();
    for (const r of rows || []) {
      const st = storeByKey.get(String(r.store_id || '').toLowerCase());
      byId.set(String(r.id), {
        id: String(r.id),
        storeId: String(st?.slug || r.store_id || 'artisancrafts'),
        orderId: String(r.order_id || ''),
        orderNumber: String(r.order_number || ''),
        productId: String(r.product_id || ''),
        productTitle: String(r.product_title || 'Product'),
        customerEmail: String(r.customer_email || ''),
        customerName: String(r.customer_name || 'Customer'),
        warrantyMonths: r.coverage_months ?? 12,
        warrantyText: `${r.coverage_months || 12} Months Standard Warranty`,
        purchasedAt: r.created_at || new Date().toISOString(),
        expiresAt: r.valid_until || null,
        serialNumber: String(r.warranty_code || r.id),
        claims: Array.isArray(r.claims_history) ? r.claims_history : [],
        createdAt: r.created_at || new Date().toISOString(),
        updatedAt: r.created_at || new Date().toISOString(),
        status: String(r.status || 'ACTIVE'),
      });
    }
    for (const row of settingsRows) {
      const list = row.settings?.warrantiesList;
      if (!Array.isArray(list)) continue;
      for (const w of list) {
        if (w?.id && !byId.has(String(w.id))) byId.set(String(w.id), w);
      }
    }
    cachedWarrantiesList = Array.from(byId.values());
    cachedWarrantiesAt = Date.now();
    return cachedWarrantiesList;
  } catch {
    return cachedWarrantiesList;
  } finally {
    inFlightWarranties = null;
  }
  })();
  return inFlightWarranties;
}

let cachedUsersAt = 0;
let cachedUsersList: any[] = [];
let inFlightUsers: Promise<any[]> | null = null;

export async function fetchSupabaseUsers(force = false): Promise<any[]> {
  if (!shouldUseSupabaseCloud() || !supabaseAdmin) return [];
  const age = Date.now() - cachedUsersAt;
  if (!force && age < 35000 && cachedUsersAt > 0) return cachedUsersList;
  if (!force && age < 120000 && cachedUsersAt > 0) {
    if (!inFlightUsers) void fetchSupabaseUsers(true).catch(() => []);
    return cachedUsersList;
  }
  if (inFlightUsers) return inFlightUsers;

  inFlightUsers = (async () => {
  try {
    const [{ storeByKey }, baRes, custRes] = await Promise.all([
      fetchSupabaseStoresAndSettings(),
      supabaseAdmin.from('buyer_accounts').select('id,email,phone,full_name,avatar_url,created_at,updated_at'),
      supabaseAdmin.from('customers').select('id,store_id,name,email,phone,city,total_spent,orders_count,created_at'),
    ]);
    const byEmail = new Map<string, any>();
    for (const b of baRes.data || []) {
      const em = String(b.email || '').trim().toLowerCase();
      if (!em) continue;
      byEmail.set(em, {
        id: String(b.id),
        email: em,
        name: String(b.full_name || em.split('@')[0] || 'Buyer'),
        phone: String(b.phone || ''),
        avatar: String(b.avatar_url || ''),
        storeId: 'artisancrafts',
        createdAt: b.created_at || new Date().toISOString(),
      });
    }
    for (const c of custRes.data || []) {
      const em = String(c.email || '').trim().toLowerCase();
      if (!em) continue;
      const st = storeByKey.get(String(c.store_id || '').toLowerCase());
      if (!byEmail.has(em)) {
        byEmail.set(em, {
          id: String(c.id),
          email: em,
          name: String(c.name || em.split('@')[0] || 'Customer'),
          phone: String(c.phone || ''),
          storeId: String(st?.slug || c.store_id || 'artisancrafts'),
          createdAt: c.created_at || new Date().toISOString(),
        });
      }
    }
    cachedUsersList = Array.from(byEmail.values());
    cachedUsersAt = Date.now();
    return cachedUsersList;
  } catch {
    return cachedUsersList;
  } finally {
    inFlightUsers = null;
  }
  })();
  return inFlightUsers;
}
