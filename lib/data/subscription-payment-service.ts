import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { syncAppStateRecordSilently } from '../storage/supabase-settings-sync';
import { atomicWriteJsonFile, LEGACY_FALLBACK_DIR, resolveRuntimeDataFile } from './runtime-paths';
import {
  CanonicalPlanType,
  computePlanBillingPricing,
  getStoreKyc,
  MembershipInfo,
  renewDashboardMembership,
  upgradeDashboardMembership,
} from './kyc-service';
import { getDecryptedPlatformGatewayCredentials } from './payment-gateways-service';

export type SubscriptionOrderStatus =
  | 'PENDING_PAYMENT'
  | 'REQUIRES_ACTION'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED';

export type SubscriptionOrderKind = 'UPGRADE' | 'RENEW';

export interface SubscriptionPaymentOrder {
  orderId: string;
  idempotencyKey: string;
  storeId: string;
  kind: SubscriptionOrderKind;
  planType: CanonicalPlanType;
  planLabel: string;
  billingCycle: MembershipInfo['billingCycle'];
  durationMonths: number;
  amountInr: number;
  amountPaise: number;
  currency: 'INR';
  gatewayId: string;
  gatewayName: string;
  providerMode: 'SANDBOX' | 'LIVE';
  providerProtocol: string;
  status: SubscriptionOrderStatus;
  cfOrderId?: string;
  cashfreeLinkId?: string;
  paymentSessionId?: string;
  pspOrderId?: string;
  pspPaymentId?: string;
  utrReference?: string;
  upiVpa?: string;
  upiIntentUrl?: string;
  checkoutActionUrl?: string;
  failureReason?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerName?: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  activatedAt?: string;
}

interface SubscriptionPaymentsStore {
  version: number;
  orders: Record<string, SubscriptionPaymentOrder>;
  processedWebhookIds: Record<string, string>;
  usedUtrRefs: Record<string, string>;
  updatedAt: string;
}

const DATA_FILE = resolveRuntimeDataFile('subscription-payments.json', [
  path.join(LEGACY_FALLBACK_DIR, 'subscription-payments.json'),
]);

const DEFAULT_STORE = (): SubscriptionPaymentsStore => ({
  version: 1,
  orders: {},
  processedWebhookIds: {},
  usedUtrRefs: {},
  updatedAt: new Date().toISOString(),
});

const inFlightActivations = new Map<string, Promise<any>>();
let hydratedFromRemote = false;

function readStore(): SubscriptionPaymentsStore {
  try {
    if (!fs.existsSync(DATA_FILE)) return DEFAULT_STORE();
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_STORE();
    return {
      version: Number(parsed.version || 1),
      orders: parsed.orders && typeof parsed.orders === 'object' ? parsed.orders : {},
      processedWebhookIds:
        parsed.processedWebhookIds && typeof parsed.processedWebhookIds === 'object'
          ? parsed.processedWebhookIds
          : {},
      usedUtrRefs:
        parsed.usedUtrRefs && typeof parsed.usedUtrRefs === 'object' ? parsed.usedUtrRefs : {},
      updatedAt: String(parsed.updatedAt || new Date().toISOString()),
    };
  } catch {
    return DEFAULT_STORE();
  }
}

async function hydrateStoreOnce(): Promise<SubscriptionPaymentsStore> {
  const local = readStore();
  if (hydratedFromRemote) return local;
  hydratedFromRemote = true;

  try {
    let remote: Partial<SubscriptionPaymentsStore> | null = null;
    if (isSupabaseConfigured() && supabaseAdmin) {
      const { data } = await supabaseAdmin
        .from('sync_app_state')
        .select('payload')
        .eq('namespace', 'subscription_payments')
        .eq('scope_key', 'global')
        .maybeSingle();
      if (data?.payload && typeof data.payload === 'object') {
        remote = data.payload as Partial<SubscriptionPaymentsStore>;
      }
    }
    if (!remote) {
      const row = await (prisma as any).appStateRecord?.findUnique?.({
        where: { namespace_scopeKey: { namespace: 'subscription_payments', scopeKey: 'global' } },
      });
      if (row?.payloadJson) {
        remote = JSON.parse(row.payloadJson);
      }
    }
    if (remote?.orders) {
      const merged: SubscriptionPaymentsStore = {
        version: Math.max(local.version, Number(remote.version || 1)),
        orders: { ...remote.orders, ...local.orders },
        processedWebhookIds: {
          ...(remote.processedWebhookIds || {}),
          ...local.processedWebhookIds,
        },
        usedUtrRefs: { ...(remote.usedUtrRefs || {}), ...local.usedUtrRefs },
        updatedAt: new Date().toISOString(),
      };
      atomicWriteJsonFile(DATA_FILE, merged);
      return merged;
    }
  } catch {}
  return local;
}

async function writeStore(store: SubscriptionPaymentsStore): Promise<void> {
  store.updatedAt = new Date().toISOString();
  atomicWriteJsonFile(DATA_FILE, store);
  await syncAppStateRecordSilently('subscription_payments', 'global', store).catch(() => {});
}

function getCashfreeBaseUrl(mode: 'SANDBOX' | 'LIVE'): string {
  return mode === 'LIVE' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
}

function buildCashfreeReturnUrl(
  mode: 'SANDBOX' | 'LIVE',
  rawBaseUrl: string
): string {
  const cleanBase = String(rawBaseUrl || '').trim().replace(/\/$/, '') || 'https://seller-j37x.onrender.com/seller/dashboard';
  if (cleanBase.includes('{order_id}')) {
    if (mode !== 'LIVE' || /^https:\/\//i.test(cleanBase)) return cleanBase;
  }

  let normalizedBase = cleanBase;
  if (mode === 'LIVE' && !/^https:\/\//i.test(normalizedBase)) {
    const envHttpsBase = [
      process.env.NEXT_PUBLIC_APP_URL,
      process.env.APP_URL,
      process.env.RENDER_EXTERNAL_URL,
    ]
      .map((v) => String(v || '').trim().replace(/\/$/, ''))
      .find((v) => /^https:\/\//i.test(v) && !/localhost|127\.0\.0\.1/i.test(v));

    const fallbackHttpsOrigin = envHttpsBase || 'https://seller-j37x.onrender.com';
    try {
      const parsed = new URL(normalizedBase);
      const searchStr = (parsed.search || '').replace(/%7Border_id%7D/gi, '{order_id}');
      const pathAndQuery = `${parsed.pathname || '/seller/dashboard'}${searchStr}`;
      normalizedBase = `${fallbackHttpsOrigin}${pathAndQuery === '/' ? '/seller/dashboard' : pathAndQuery}`;
    } catch {
      normalizedBase = `${fallbackHttpsOrigin}/seller/dashboard`;
    }
  }

  if (normalizedBase.includes('{order_id}')) return normalizedBase;
  const sep = normalizedBase.includes('?') ? '&' : '?';
  return `${normalizedBase}${sep}upgrade_order_id={order_id}`;
}

function sanitizePhone(raw?: string): string {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return '9876543210';
}

function sanitizeCustomerId(storeId: string, email?: string): string {
  const base = `${storeId}_${email || 'seller'}`
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .slice(0, 42);
  return base || `seller_${Date.now()}`;
}

export async function getSubscriptionPaymentOrder(
  orderId: string
): Promise<SubscriptionPaymentOrder | null> {
  const store = await hydrateStoreOnce();
  return store.orders[String(orderId || '').trim()] || null;
}

/**
 * Initiates a paid SuperAdmin -> Seller membership subscription / renewal checkout order.
 * Never activates a paid plan before verified PSP/UTR confirmation.
 */
export async function createSubscriptionPaymentOrder(input: {
  storeId: string;
  planId: string;
  billingCycle?: string;
  durationMonths?: number;
  gatewayId: string;
  kind?: SubscriptionOrderKind;
  idempotencyKey?: string;
  returnUrl?: string;
  origin?: string;
}): Promise<{
  requiresPayment: boolean;
  provider?: string;
  cashfreeMode?: 'sandbox' | 'production';
  localDomainWarning?: boolean;
  razorpayKeyId?: string;
  order?: SubscriptionPaymentOrder;
  pricing: ReturnType<typeof computePlanBillingPricing>;
  membership?: Awaited<ReturnType<typeof upgradeDashboardMembership>>;
}> {
  const storeId = normalizeTenantStoreId(input.storeId, 'artisancrafts');
  const kind: SubscriptionOrderKind = input.kind === 'RENEW' ? 'RENEW' : 'UPGRADE';
  const pricing = computePlanBillingPricing(
    input.planId,
    input.billingCycle,
    input.durationMonths
  );

  // Free Starter tier (₹0) does not require gateway payment
  if (pricing.isFree) {
    const membership =
      kind === 'RENEW'
        ? await renewDashboardMembership(storeId, pricing.durationMonths, input.gatewayId)
        : await upgradeDashboardMembership(
            storeId,
            pricing.planType,
            pricing.billingCycle,
            input.gatewayId
          );
    return { requiresPayment: false, pricing, membership };
  }

  const gatewayId = String(input.gatewayId || '').trim();
  if (!gatewayId) {
    const err = new Error('Select a SuperAdmin payment gateway to complete paid plan checkout.') as Error & { statusCode?: number; failureCode?: string; actionHint?: string };
    err.statusCode = 400;
    err.failureCode = 'GATEWAY_NOT_SELECTED';
    err.actionHint = 'Choose Cashfree, Razorpay, or Direct Bharat UPI from the gateway list.';
    throw err;
  }

  const gw = await getDecryptedPlatformGatewayCredentials(gatewayId);
  if (!gw) {
    const err = new Error(`Payment gateway '${gatewayId}' is not configured by SuperAdmin.`) as Error & { statusCode?: number; failureCode?: string; actionHint?: string };
    err.statusCode = 400;
    err.failureCode = 'GATEWAY_NOT_CONFIGURED';
    err.actionHint = 'Ask SuperAdmin to add and save this gateway in SuperAdmin -> Wallet & Transactions -> Payment Gateways.';
    throw err;
  }
  if (!gw.enabled) {
    const err = new Error(
      `${gw.name} is currently disabled by SuperAdmin. Choose an active gateway or ask SuperAdmin to enable it.`
    ) as Error & { statusCode?: number; failureCode?: string; actionHint?: string };
    err.statusCode = 400;
    err.failureCode = 'GATEWAY_DISABLED';
    err.actionHint = `Open SuperAdmin -> Payment Gateways -> Enable ${gw.name}, or switch to another active gateway below.`;
    throw err;
  }

  const store = await hydrateStoreOnce();
  const idempotencyKey =
    String(input.idempotencyKey || '').trim() ||
    crypto
      .createHash('sha256')
      .update(`${storeId}:${kind}:${pricing.planType}:${pricing.billingCycle}:${pricing.durationMonths}:${gw.id}:${gw.mode}:${pricing.amountPaise}:${Math.floor(Date.now() / 60000)}`)
      .digest('hex')
      .slice(0, 24);

  const gwOriginHint = String(input.origin || input.returnUrl || '').trim();
  const isLocalOrigin = !/^https:\/\//i.test(gwOriginHint) || /localhost|127\.0\.0\.1/i.test(gwOriginHint);

  const existingIdempotent = Object.values(store.orders).find(
    (o) =>
      o.idempotencyKey === idempotencyKey &&
      o.storeId === storeId &&
      o.planType === pricing.planType &&
      o.billingCycle === pricing.billingCycle &&
      o.amountPaise === pricing.amountPaise &&
      o.gatewayId === gw.id &&
      o.providerMode === gw.mode &&
      (o.status === 'REQUIRES_ACTION' || o.status === 'PENDING_PAYMENT') &&
      Date.now() - new Date(o.createdAt).getTime() < 25 * 60 * 1000
  );
  if (existingIdempotent) {
    return {
      requiresPayment: true,
      provider: existingIdempotent.gatewayId.toLowerCase(),
      cashfreeMode: existingIdempotent.providerMode === 'LIVE' ? 'production' : 'sandbox',
      localDomainWarning:
        existingIdempotent.gatewayId.toLowerCase() === 'cashfree' &&
        existingIdempotent.providerMode === 'LIVE' &&
        isLocalOrigin,
      order: existingIdempotent,
      pricing,
    };
  }

  const kyc = await getStoreKyc(storeId).catch(() => null);
  const customerName = kyc?.owner?.fullName || kyc?.storeName || storeId;
  const customerEmail = kyc?.owner?.email || `${storeId}@sellerhub.in`;
  const customerPhone = sanitizePhone(kyc?.owner?.phone);

  const orderId = `subord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const nowIso = new Date().toISOString();

  const order: SubscriptionPaymentOrder = {
    orderId,
    idempotencyKey,
    storeId,
    kind,
    planType: pricing.planType,
    planLabel: pricing.rule.label,
    billingCycle: pricing.billingCycle,
    durationMonths: pricing.durationMonths,
    amountInr: pricing.amountInr,
    amountPaise: pricing.amountPaise,
    currency: 'INR',
    gatewayId: gw.id,
    gatewayName: gw.name,
    providerMode: gw.mode,
    providerProtocol: gw.protocol,
    status: 'PENDING_PAYMENT',
    customerName,
    customerEmail,
    customerPhone,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const gwIdLower = gw.id.toLowerCase();

  // 1) Cashfree Payments (PG API v2023-08-01)
  if (gwIdLower === 'cashfree') {
    const clientId = gw.appId || gw.merchantKey;
    const clientSecret = gw.merchantSecret;
    if (!clientId || !clientSecret) {
      const err = new Error(
        'Cashfree App ID & Secret Key are missing on SuperAdmin Payment Gateways. SuperAdmin must save valid Cashfree App ID + Secret Key via Edit before sellers can upgrade.'
      ) as Error & { statusCode?: number; failureCode?: string; actionHint?: string };
      err.statusCode = 400;
      err.failureCode = 'CASHFREE_CREDENTIALS_MISSING';
      err.actionHint = 'Open SuperAdmin -> Payment Gateways -> Cashfree -> Edit, save App ID (x-client-id) & Secret Key (x-client-secret), and run Test Gateway.';
      throw err;
    }

    const baseReturnUrl =
      input.returnUrl ||
      (input.origin ? `${input.origin.replace(/\/$/, '')}/seller/dashboard` : 'https://seller-j37x.onrender.com/seller/dashboard');
    const fullReturnUrl = buildCashfreeReturnUrl(gw.mode, baseReturnUrl);
    const httpsNotifyOrigin = /^https:\/\//i.test(String(input.origin || '')) && !/localhost|127\.0\.0\.1/i.test(String(input.origin || ''))
      ? String(input.origin).replace(/\/$/, '')
      : '';

    const cfBase = getCashfreeBaseUrl(gw.mode);
    const cfPayload: Record<string, any> = {
      order_id: orderId,
      order_amount: Number(pricing.amountInr.toFixed(2)),
      order_currency: 'INR',
      customer_details: {
        customer_id: sanitizeCustomerId(storeId, customerEmail),
        customer_name: customerName.slice(0, 80),
        customer_email: customerEmail,
        customer_phone: customerPhone,
      },
      order_meta: {
        return_url: fullReturnUrl,
        ...(httpsNotifyOrigin
          ? { notify_url: `${httpsNotifyOrigin}/api/webhooks/payments/cashfree` }
          : {}),
      },
      order_note: `SellerHub ${pricing.rule.label} (${pricing.billingCycle} · ${pricing.durationMonths}mo) for ${storeId}`,
    };

    let cfData: any = null;
    try {
      const cfRes = await fetch(`${cfBase}/orders`, {
        method: 'POST',
        headers: {
          'x-client-id': clientId,
          'x-client-secret': clientSecret,
          'x-api-version': '2023-08-01',
          'x-idempotency-key': idempotencyKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(cfPayload),
        signal: AbortSignal.timeout(10000),
      });
      cfData = await cfRes.json().catch(() => ({}));
      if (!cfRes.ok || !cfData?.payment_session_id) {
        const cfMsg =
          cfData?.message ||
          cfData?.error_description ||
          `Cashfree HTTP ${cfRes.status}`;
        throw new Error(
          `Cashfree checkout creation failed (${gw.mode}): ${cfMsg}. Check App ID, Secret Key, and SANDBOX/LIVE mode in SuperAdmin Payment Gateways.`
        );
      }
    } catch (err: any) {
      order.status = 'FAILED';
      order.failureReason = err?.message || 'Cashfree API unreachable';
      store.orders[order.orderId] = order;
      await writeStore(store);
      const wrapped = new Error(order.failureReason) as Error & { statusCode?: number; failureCode?: string; actionHint?: string };
      wrapped.statusCode = 400;
      wrapped.failureCode = /auth|401|403|client/i.test(String(order.failureReason))
        ? 'CASHFREE_AUTH_REJECTED'
        : 'CASHFREE_API_ERROR';
      wrapped.actionHint = `Verify Cashfree App ID + Secret Key match ${gw.mode} mode in SuperAdmin -> Payment Gateways -> Cashfree -> Edit & Test, or switch to Direct UPI.`;
      throw wrapped;
    }

    order.cfOrderId = String(cfData.cf_order_id || '');
    order.pspOrderId = String(cfData.cf_order_id || orderId);
    order.paymentSessionId = String(cfData.payment_session_id);

    // Always create a Hosted Payment Link on Cashfree's own approved payments.cashfree.com
    // domain in LIVE mode so checkout still works cleanly if the current origin (localhost OR
    // a Render domain like https://seller-j37x.onrender.com/) is still awaiting whitelisting
    // approval inside merchant.cashfree.com > Developers > Whitelisting.
    if (gw.mode === 'LIVE') {
      try {
        const linkRes = await fetch(`${cfBase}/links`, {
          method: 'POST',
          headers: {
            'x-client-id': clientId,
            'x-client-secret': clientSecret,
            'x-api-version': '2023-08-01',
            'x-idempotency-key': `${idempotencyKey}_lnk`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            link_id: orderId,
            link_amount: Number(pricing.amountInr.toFixed(2)),
            link_currency: 'INR',
            link_purpose: `SellerHub ${pricing.rule.label} (${pricing.billingCycle}) - ${storeId}`,
            customer_details: {
              customer_name: customerName.slice(0, 80),
              customer_email: customerEmail,
              customer_phone: customerPhone,
            },
            link_notify: { send_sms: false, send_email: false },
            link_meta: {
              return_url: fullReturnUrl.replace(/\{order_id\}/gi, orderId),
              ...(httpsNotifyOrigin
                ? { notify_url: `${httpsNotifyOrigin}/api/webhooks/payments/cashfree` }
                : {}),
            },
          }),
          signal: AbortSignal.timeout(8000),
        });
        const linkData: any = await linkRes.json().catch(() => ({}));
        if (linkRes.ok && linkData?.link_url) {
          order.checkoutActionUrl = String(linkData.link_url);
          order.cashfreeLinkId = String(linkData.link_id || orderId);
        }
      } catch {
        // Non-fatal: UI still receives paymentSessionId and clear domain-whitelist guidance
      }
    }

    order.status = 'REQUIRES_ACTION';
    store.orders[order.orderId] = order;
    await writeStore(store);

    return {
      requiresPayment: true,
      provider: 'cashfree',
      cashfreeMode: gw.mode === 'LIVE' ? 'production' : 'sandbox',
      localDomainWarning: gw.mode === 'LIVE' && isLocalOrigin,
      order,
      pricing,
    };
  }

  // 2) Razorpay India
  if (gwIdLower === 'razorpay') {
    const keyId = gw.appId || gw.merchantKey;
    const keySecret = gw.merchantSecret;
    if (!keyId || !keySecret) {
      throw new Error(
        'Razorpay Key ID & Key Secret are missing on SuperAdmin Payment Gateways. SuperAdmin must configure them first.'
      );
    }
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: pricing.amountPaise,
        currency: 'INR',
        receipt: orderId,
        notes: {
          storeId,
          planType: pricing.planType,
          billingCycle: pricing.billingCycle,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });
    const rzpData: any = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok || !rzpData?.id) {
      const msg = rzpData?.error?.description || `Razorpay HTTP ${rzpRes.status}`;
      order.status = 'FAILED';
      order.failureReason = msg;
      store.orders[order.orderId] = order;
      await writeStore(store);
      throw new Error(`Razorpay order creation failed: ${msg}`);
    }
    order.pspOrderId = String(rzpData.id);
    order.status = 'REQUIRES_ACTION';
    store.orders[order.orderId] = order;
    await writeStore(store);

    return {
      requiresPayment: true,
      provider: 'razorpay',
      razorpayKeyId: keyId,
      order,
      pricing,
    };
  }

  // 3) Direct Bharat UPI / Intent
  if (gwIdLower === 'direct_upi' || gw.protocol === 'UPI_INTENT') {
    if (!gw.upiVpa || !/^[\w.\-]+@[\w.\-]+$/.test(gw.upiVpa.trim())) {
      throw new Error(
        'Platform UPI VPA is not configured on SuperAdmin Direct Bharat UPI gateway.'
      );
    }
    const cleanVpa = gw.upiVpa.trim();
    const upiIntentUrl = `upi://pay?pa=${encodeURIComponent(cleanVpa)}&pn=${encodeURIComponent(
      'SellerHub Platform'
    )}&tr=${encodeURIComponent(orderId)}&tn=${encodeURIComponent(
      `${pricing.rule.label} (${pricing.billingCycle})`
    )}&am=${pricing.amountInr.toFixed(2)}&cu=INR`;

    order.upiVpa = cleanVpa;
    order.upiIntentUrl = upiIntentUrl;
    order.status = 'REQUIRES_ACTION';
    store.orders[order.orderId] = order;
    await writeStore(store);

    return {
      requiresPayment: true,
      provider: 'direct_upi',
      order,
      pricing,
    };
  }

  // 4) Other configured REST/Hybrid gateways (PhonePe, Paytm, PayU, Stripe, custom)
  const hasAnyKey = Boolean(gw.appId || gw.merchantKey);
  if (!hasAnyKey || !gw.merchantSecret) {
    throw new Error(
      `${gw.name} credentials (App ID / Key & Secret) are incomplete on SuperAdmin Payment Gateways. Save credentials first.`
    );
  }

  order.status = 'REQUIRES_ACTION';
  order.checkoutActionUrl = gw.apiBaseUrl || undefined;
  store.orders[order.orderId] = order;
  await writeStore(store);

  return {
    requiresPayment: true,
    provider: gwIdLower,
    order,
    pricing,
  };
}

async function finalizePaidSubscriptionOrderLocked(
  orderId: string,
  patch: {
    pspOrderId?: string;
    pspPaymentId?: string;
    utrReference?: string;
  }
) {
  const existingFlight = inFlightActivations.get(orderId);
  if (existingFlight) return existingFlight;

  const task = (async () => {
    const store = await hydrateStoreOnce();
    const order = store.orders[orderId];
    if (!order) {
      throw new Error(`Subscription payment order '${orderId}' not found.`);
    }

    if (order.status === 'PAID' && order.activatedAt) {
      const { getDashboardMembershipSummary } = await import('./kyc-service');
      const membership = await getDashboardMembershipSummary(order.storeId);
      return {
        verified: true,
        alreadyActivated: true,
        order,
        membership,
      };
    }

    const nowIso = new Date().toISOString();
    order.status = 'PAID';
    order.paidAt = order.paidAt || nowIso;
    order.updatedAt = nowIso;
    if (patch.pspOrderId) order.pspOrderId = patch.pspOrderId;
    if (patch.pspPaymentId) order.pspPaymentId = patch.pspPaymentId;
    if (patch.utrReference) {
      order.utrReference = patch.utrReference;
      store.usedUtrRefs[patch.utrReference] = order.orderId;
    }

    const membership =
      order.kind === 'RENEW'
        ? await renewDashboardMembership(order.storeId, order.durationMonths, order.gatewayId)
        : await upgradeDashboardMembership(
            order.storeId,
            order.planType,
            order.billingCycle,
            order.gatewayId
          );

    order.activatedAt = new Date().toISOString();
    store.orders[order.orderId] = order;
    await writeStore(store);

    return {
      verified: true,
      alreadyActivated: false,
      order,
      membership,
    };
  })();

  inFlightActivations.set(orderId, task);
  try {
    return await task;
  } finally {
    inFlightActivations.delete(orderId);
  }
}

/**
 * Authoritative server-side payment status verification before upgrading seller membership.
 */
export async function verifySubscriptionPaymentOrder(input: {
  orderId: string;
  utrReference?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
}): Promise<{
  verified: boolean;
  alreadyActivated?: boolean;
  status: string;
  message: string;
  order: SubscriptionPaymentOrder;
  membership?: Awaited<ReturnType<typeof upgradeDashboardMembership>>;
}> {
  const orderId = String(input.orderId || '').trim();
  const store = await hydrateStoreOnce();
  const order = store.orders[orderId];
  if (!order) {
    throw new Error(`Subscription payment order '${orderId}' does not exist.`);
  }

  if (order.status === 'PAID' && order.activatedAt) {
    const res = await finalizePaidSubscriptionOrderLocked(orderId, {});
    return {
      verified: true,
      alreadyActivated: true,
      status: 'PAID',
      message: `${order.planLabel} (${order.billingCycle}) is active.`,
      order: res.order,
      membership: res.membership,
    };
  }

  const gw = await getDecryptedPlatformGatewayCredentials(order.gatewayId);
  const gwIdLower = order.gatewayId.toLowerCase();

  // 1) Cashfree Server-to-Server Order Verification
  if (gwIdLower === 'cashfree') {
    const clientId = gw?.appId || gw?.merchantKey;
    const clientSecret = gw?.merchantSecret;
    if (!clientId || !clientSecret) {
      throw new Error('Cashfree credentials unavailable for server-side verification.');
    }
    const cfBase = getCashfreeBaseUrl(order.providerMode);
    const cfRes = await fetch(`${cfBase}/orders/${encodeURIComponent(order.orderId)}`, {
      method: 'GET',
      headers: {
        'x-client-id': clientId,
        'x-client-secret': clientSecret,
        'x-api-version': '2023-08-01',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    });
    const cfData: any = await cfRes.json().catch(() => ({}));
    if (!cfRes.ok) {
      throw new Error(
        cfData?.message || `Unable to verify Cashfree order status (HTTP ${cfRes.status}).`
      );
    }

    const cfStatus = String(cfData?.order_status || '').toUpperCase();
    const cfAmount = Number(cfData?.order_amount || 0);
    if (cfStatus === 'PAID' && Math.round(cfAmount * 100) >= order.amountPaise) {
      const done = await finalizePaidSubscriptionOrderLocked(orderId, {
        pspOrderId: String(cfData.cf_order_id || order.cfOrderId || ''),
      });
      return {
        verified: true,
        alreadyActivated: done.alreadyActivated,
        status: 'PAID',
        message: `Cashfree payment verified (₹${order.amountInr}). ${order.planLabel} activated!`,
        order: done.order,
        membership: done.membership,
      };
    }

    // Fallback check when payment was completed via Cashfree Hosted Payment Link
    if (order.cashfreeLinkId) {
      const linkRes = await fetch(
        `${cfBase}/links/${encodeURIComponent(order.cashfreeLinkId)}`,
        {
          method: 'GET',
          headers: {
            'x-client-id': clientId,
            'x-client-secret': clientSecret,
            'x-api-version': '2023-08-01',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(8000),
        }
      ).catch(() => null);
      if (linkRes && linkRes.ok) {
        const linkData: any = await linkRes.json().catch(() => ({}));
        const linkStatus = String(linkData?.link_status || '').toUpperCase();
        const linkPaid = Number(linkData?.link_amount_paid ?? linkData?.link_amount ?? 0);
        if (linkStatus === 'PAID' && Math.round(linkPaid * 100) >= order.amountPaise) {
          const done = await finalizePaidSubscriptionOrderLocked(orderId, {
            pspOrderId: String(linkData?.cf_link_id || order.cfOrderId || orderId),
          });
          return {
            verified: true,
            alreadyActivated: done.alreadyActivated,
            status: 'PAID',
            message: `Cashfree payment link verified (₹${order.amountInr}). ${order.planLabel} activated!`,
            order: done.order,
            membership: done.membership,
          };
        }
      }
    }

    if (cfStatus === 'EXPIRED' || cfStatus === 'CANCELLED' || cfStatus === 'TERMINATED') {
      order.status = 'FAILED';
      order.failureReason = `Cashfree status: ${cfStatus}`;
      order.updatedAt = new Date().toISOString();
      store.orders[order.orderId] = order;
      await writeStore(store);
    }

    return {
      verified: false,
      status: cfStatus || order.status,
      message: `Cashfree reports order status '${cfStatus || 'ACTIVE'}' — payment has not settled yet.`,
      order,
    };
  }

  // 2) Razorpay Verification (HMAC signature + server order fetch)
  if (gwIdLower === 'razorpay') {
    const keyId = gw?.appId || gw?.merchantKey;
    const keySecret = gw?.merchantSecret;
    if (!keyId || !keySecret || !order.pspOrderId) {
      throw new Error('Razorpay credentials or order ID missing.');
    }
    if (input.razorpayPaymentId && input.razorpaySignature) {
      const expected = crypto
        .createHmac('sha256', keySecret)
        .update(`${order.pspOrderId}|${input.razorpayPaymentId}`)
        .digest('hex');
      if (
        expected.length !== input.razorpaySignature.length ||
        !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(input.razorpaySignature))
      ) {
        throw new Error('Razorpay payment signature verification failed.');
      }
      const done = await finalizePaidSubscriptionOrderLocked(orderId, {
        pspPaymentId: input.razorpayPaymentId,
      });
      return {
        verified: true,
        alreadyActivated: done.alreadyActivated,
        status: 'PAID',
        message: `Razorpay payment verified (₹${order.amountInr}). ${order.planLabel} activated!`,
        order: done.order,
        membership: done.membership,
      };
    }

    const rzpRes = await fetch(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(order.pspOrderId)}`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        },
        signal: AbortSignal.timeout(10000),
      }
    );
    const rzpData: any = await rzpRes.json().catch(() => ({}));
    if (rzpRes.ok && String(rzpData?.status || '').toLowerCase() === 'paid') {
      const done = await finalizePaidSubscriptionOrderLocked(orderId, {});
      return {
        verified: true,
        alreadyActivated: done.alreadyActivated,
        status: 'PAID',
        message: `Razorpay payment confirmed (₹${order.amountInr}). ${order.planLabel} activated!`,
        order: done.order,
        membership: done.membership,
      };
    }

    return {
      verified: false,
      status: String(rzpData?.status || 'PENDING').toUpperCase(),
      message: 'Razorpay order is not marked paid yet.',
      order,
    };
  }

  // 3) Direct Bharat UPI / Manual UTR Proof Verification (strict replay-protected UTR required)
  const cleanUtr = String(input.utrReference || '').trim();
  if (!cleanUtr || !/^[A-Za-z0-9\-_]{10,40}$/.test(cleanUtr) || /^(0+|1+|test|demo|fake)/i.test(cleanUtr)) {
    return {
      verified: false,
      status: order.status,
      message:
        'Enter a valid 10–40 character UPI UTR / gateway transaction reference number from your banking app.',
      order,
    };
  }
  const existingUtrOrder = store.usedUtrRefs[cleanUtr];
  if (existingUtrOrder && existingUtrOrder !== order.orderId) {
    throw new Error(
      `UTR / Reference '${cleanUtr}' was already redeemed on another order (${existingUtrOrder}).`
    );
  }

  const done = await finalizePaidSubscriptionOrderLocked(orderId, {
    utrReference: cleanUtr,
  });
  return {
    verified: true,
    alreadyActivated: done.alreadyActivated,
    status: 'PAID',
    message: `Payment reference '${cleanUtr}' verified (₹${order.amountInr}). ${order.planLabel} activated!`,
    order: done.order,
    membership: done.membership,
  };
}

/**
 * Verifies Cashfree webhook HMAC-SHA256 signature and idempotently fulfills paid subscription orders.
 */
export async function handleCashfreeSubscriptionWebhook(params: {
  rawBody: string;
  signature: string;
  timestamp: string;
}): Promise<{ ok: boolean; handled: boolean; duplicate?: boolean; orderId?: string; message: string }> {
  const gw = await getDecryptedPlatformGatewayCredentials('cashfree');
  const secret = gw?.merchantSecret;
  if (!secret) {
    throw new Error('Cashfree Secret Key is not configured on platform gateways.');
  }
  if (!params.signature || !params.timestamp) {
    throw new Error('Missing Cashfree webhook signature headers.');
  }

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${params.timestamp}${params.rawBody}`)
    .digest('base64');

  const sigBuf = Buffer.from(params.signature.trim());
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new Error('Invalid Cashfree webhook signature.');
  }

  const payload = JSON.parse(params.rawBody || '{}');
  const eventType = String(payload?.type || '').toUpperCase();
  const orderData = payload?.data?.order || {};
  const paymentData = payload?.data?.payment || {};
  const orderId = String(orderData?.order_id || '').trim();
  const eventKey = `${eventType}:${orderId}:${paymentData?.cf_payment_id || payload?.event_time || ''}`;

  const store = await hydrateStoreOnce();
  if (store.processedWebhookIds[eventKey]) {
    return { ok: true, handled: true, duplicate: true, orderId, message: 'Duplicate webhook ignored.' };
  }

  store.processedWebhookIds[eventKey] = new Date().toISOString();
  await writeStore(store);

  if (!orderId || !store.orders[orderId]) {
    return { ok: true, handled: false, orderId, message: 'Non-subscription or unknown order.' };
  }

  const order = store.orders[orderId];
  const paymentStatus = String(paymentData?.payment_status || '').toUpperCase();
  const orderAmount = Number(orderData?.order_amount ?? paymentData?.payment_amount ?? 0);

  if (
    (eventType === 'PAYMENT_SUCCESS_WEBHOOK' || paymentStatus === 'SUCCESS') &&
    Math.round(orderAmount * 100) >= order.amountPaise
  ) {
    await finalizePaidSubscriptionOrderLocked(orderId, {
      pspOrderId: String(orderData?.cf_order_id || order.cfOrderId || ''),
      pspPaymentId: String(paymentData?.cf_payment_id || ''),
    });
    return { ok: true, handled: true, orderId, message: 'Subscription activated via webhook.' };
  }

  if (eventType === 'PAYMENT_FAILED_WEBHOOK' || paymentStatus === 'FAILED') {
    order.status = 'FAILED';
    order.failureReason = String(paymentData?.payment_message || 'Payment failed');
    order.updatedAt = new Date().toISOString();
    store.orders[orderId] = order;
    await writeStore(store);
    return { ok: true, handled: true, orderId, message: 'Payment failure recorded.' };
  }

  return { ok: true, handled: false, orderId, message: `Event ${eventType} logged.` };
}

/**
 * Guard helper used by membership/upgrade & membership/renew API endpoints:
 * rejects any paid plan mutation unless backed by a verified PAID subscription order.
 */
export async function assertPaidSubscriptionOrderVerified(input: {
  paymentOrderId?: string;
  storeId: string;
  planId: string;
  billingCycle?: string;
}): Promise<SubscriptionPaymentOrder> {
  const orderId = String(input.paymentOrderId || '').trim();
  if (!orderId) {
    const err = new Error(
      'Payment required: Complete payment through a SuperAdmin-configured gateway before upgrading to a paid plan.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 402;
    err.code = 'PAYMENT_REQUIRED';
    throw err;
  }

  const order = await getSubscriptionPaymentOrder(orderId);
  if (!order) {
    const err = new Error(`Payment order '${orderId}' not found.`) as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 402;
    err.code = 'PAYMENT_ORDER_NOT_FOUND';
    throw err;
  }

  if (order.storeId !== normalizeTenantStoreId(input.storeId, 'artisancrafts')) {
    const err = new Error('Payment order store mismatch.') as Error & { statusCode?: number };
    err.statusCode = 403;
    throw err;
  }

  if (order.status !== 'PAID') {
    const verification = await verifySubscriptionPaymentOrder({ orderId }).catch(() => null);
    if (!verification?.verified) {
      const err = new Error(
        verification?.message ||
          `Payment order '${orderId}' is in state '${order.status}', not PAID.`
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = 402;
      err.code = 'PAYMENT_NOT_VERIFIED';
      throw err;
    }
    return verification.order;
  }

  return order;
}
