import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { normalizeTenantStoreId, isTenantMatch } from '../security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';
import { safeSupabaseUpsert } from '../geo/persist-location';
import { emitRealtimeEvent } from '../realtime/event-bus';
import { getDecryptedSellerGatewayCredentials } from './payment-gateways-service';
import { atomicWriteJsonFile, resolveRuntimeDataFile } from './runtime-paths';

export type BuyerPaymentStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'COD_AUTHORIZED'
  | 'FAILED'
  | 'CANCELLED';

export interface BuyerPaymentTransaction {
  id: string;
  orderRef: string;
  storeId: string;
  buyerEmail: string;
  buyerName: string;
  buyerPhone: string;
  gatewayId: string;
  gatewayName: string;
  providerMode: 'LIVE' | 'SANDBOX';
  protocol: string;
  amountInr: number;
  amountPaise: number;
  currency: string;
  status: BuyerPaymentStatus;
  pspOrderId?: string;
  pspPaymentId?: string;
  paymentSessionId?: string;
  checkoutUrl?: string;
  razorpayKeyId?: string;
  upiVpa?: string;
  upiIntentUrl?: string;
  upiQrUrl?: string;
  utrReference?: string;
  signatureVerified: boolean;
  hasLiveCredentials: boolean;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
  verifiedAt?: string;
}

const DATA_FILE = resolveRuntimeDataFile('buyer-payment-transactions.json', []);

function readLocalTxMap(): Record<string, BuyerPaymentTransaction> {
  try {
    if (!fs.existsSync(DATA_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalTxMap(map: Record<string, BuyerPaymentTransaction>): void {
  try {
    atomicWriteJsonFile(DATA_FILE, map);
  } catch {
    try {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(map, null, 2), 'utf-8');
    } catch {}
  }
}

async function persistTx(tx: BuyerPaymentTransaction): Promise<void> {
  const map = readLocalTxMap();
  map[tx.id] = tx;
  writeLocalTxMap(map);

  await safeSupabaseUpsert(
    'buyer_payment_transactions',
    {
      id: tx.id,
      order_ref: tx.orderRef,
      store_id: tx.storeId,
      buyer_email: tx.buyerEmail,
      buyer_name: tx.buyerName || null,
      buyer_phone: tx.buyerPhone || null,
      gateway_id: tx.gatewayId,
      gateway_name: tx.gatewayName,
      provider_mode: tx.providerMode,
      protocol: tx.protocol,
      amount_inr: tx.amountInr,
      amount_paise: tx.amountPaise,
      currency: tx.currency,
      status: tx.status,
      psp_order_id: tx.pspOrderId || null,
      psp_payment_id: tx.pspPaymentId || null,
      payment_session_id: tx.paymentSessionId || null,
      checkout_url: tx.checkoutUrl || null,
      upi_vpa: tx.upiVpa || null,
      utr_reference: tx.utrReference || null,
      signature_verified: tx.signatureVerified,
      failure_reason: tx.failureReason || null,
      metadata: {
        hasLiveCredentials: tx.hasLiveCredentials,
        upiIntentUrl: tx.upiIntentUrl || null,
      },
      created_at: tx.createdAt,
      updated_at: tx.updatedAt,
      verified_at: tx.verifiedAt || null,
    },
    'id'
  ).catch(() => false);

  emitRealtimeEvent({
    table: 'buyer_payment_transactions',
    eventType: tx.status === 'PENDING_PAYMENT' ? 'INSERT' : 'UPDATE',
    storeId: tx.storeId,
    recordId: tx.id,
  });
}

export async function getBuyerPaymentTransaction(
  rawStoreId: string,
  txId: string
): Promise<BuyerPaymentTransaction | null> {
  const storeId = normalizeTenantStoreId(rawStoreId);
  const cleanId = String(txId || '').trim();
  if (!cleanId) return null;

  const local = readLocalTxMap()[cleanId];
  if (local && isTenantMatch(local.storeId, storeId) && (local.status === 'PAID' || local.status === 'COD_AUTHORIZED')) {
    return local;
  }

  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    try {
      const { data } = await supabaseAdmin
        .from('buyer_payment_transactions')
        .select('*')
        .eq('id', cleanId)
        .maybeSingle();
      if (data && isTenantMatch(String(data.store_id || ''), storeId)) {
        const remoteTx: BuyerPaymentTransaction = {
          id: String(data.id),
          orderRef: String(data.order_ref || ''),
          storeId: String(data.store_id || storeId),
          buyerEmail: String(data.buyer_email || ''),
          buyerName: String(data.buyer_name || ''),
          buyerPhone: String(data.buyer_phone || ''),
          gatewayId: String(data.gateway_id || ''),
          gatewayName: String(data.gateway_name || ''),
          providerMode: data.provider_mode === 'LIVE' ? 'LIVE' : 'SANDBOX',
          protocol: String(data.protocol || 'REST_API'),
          amountInr: Number(data.amount_inr || 0),
          amountPaise: Number(data.amount_paise || 0),
          currency: String(data.currency || 'INR'),
          status: (data.status as BuyerPaymentStatus) || 'PENDING_PAYMENT',
          pspOrderId: data.psp_order_id || undefined,
          pspPaymentId: data.psp_payment_id || undefined,
          paymentSessionId: data.payment_session_id || undefined,
          checkoutUrl: data.checkout_url || undefined,
          upiVpa: data.upi_vpa || undefined,
          utrReference: data.utr_reference || undefined,
          signatureVerified: Boolean(data.signature_verified),
          hasLiveCredentials: Boolean(data.metadata?.hasLiveCredentials),
          failureReason: data.failure_reason || undefined,
          createdAt: String(data.created_at || new Date().toISOString()),
          updatedAt: String(data.updated_at || new Date().toISOString()),
          verifiedAt: data.verified_at || undefined,
        };
        const map = readLocalTxMap();
        map[remoteTx.id] = remoteTx;
        writeLocalTxMap(map);
        return remoteTx;
      }
    } catch {}
  }

  return local && isTenantMatch(local.storeId, storeId) ? local : null;
}

export async function initiateBuyerPayment(input: {
  storeId: string;
  buyerEmail: string;
  buyerName: string;
  buyerPhone?: string;
  gatewayId: string;
  amountInr: number;
  orderRef?: string;
  returnUrl?: string;
}): Promise<BuyerPaymentTransaction> {
  const storeId = normalizeTenantStoreId(input.storeId, 'artisancrafts');
  const gatewayId = String(input.gatewayId || 'direct_upi').trim().toLowerCase();
  const amountInr = Math.max(1, Math.round(Number(input.amountInr || 0) * 100) / 100);
  const amountPaise = Math.round(amountInr * 100);
  const orderRef = String(input.orderRef || `SOV-${Math.floor(100000 + Math.random() * 900000)}`).trim();
  const nowIso = new Date().toISOString();
  const txId = `bptx_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

  const gw = await getDecryptedSellerGatewayCredentials(storeId, gatewayId);
  if (!gw || !gw.enabled) {
    throw new Error(`Payment gateway '${gatewayId}' is not enabled for this store.`);
  }

  const baseTx: BuyerPaymentTransaction = {
    id: txId,
    orderRef,
    storeId,
    buyerEmail: String(input.buyerEmail || '').trim().toLowerCase(),
    buyerName: String(input.buyerName || 'Customer').trim(),
    buyerPhone: String(input.buyerPhone || '').replace(/[^\d]/g, '').slice(-10) || '9999999999',
    gatewayId: gw.id,
    gatewayName: gw.name,
    providerMode: gw.mode,
    protocol: gw.protocol,
    amountInr,
    amountPaise,
    currency: gw.preferredCurrency || 'INR',
    status: 'PENDING_PAYMENT',
    signatureVerified: false,
    hasLiveCredentials: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // 1. Cash on Delivery (COD)
  if (gw.id === 'cod') {
    baseTx.status = 'COD_AUTHORIZED';
    baseTx.signatureVerified = true;
    baseTx.verifiedAt = nowIso;
    await persistTx(baseTx);
    return baseTx;
  }

  // 2. Direct UPI / QR using seller's configured VPA
  if (gw.id === 'direct_upi' || gw.protocol === 'UPI_INTENT') {
    const vpa = String(gw.upiVpa || '').trim() || `${storeId}@upi`;
    const payee = String(gw.payeeName || storeId).trim();
    const upiUrl = `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(payee)}&tr=${encodeURIComponent(orderRef)}&tn=${encodeURIComponent(`Order ${orderRef}`)}&am=${amountInr.toFixed(2)}&cu=${encodeURIComponent(baseTx.currency)}`;
    baseTx.upiVpa = vpa;
    baseTx.upiIntentUrl = upiUrl;
    baseTx.upiQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=${encodeURIComponent(upiUrl)}`;
    baseTx.hasLiveCredentials = Boolean(gw.upiVpa);
    await persistTx(baseTx);
    return baseTx;
  }

  // 3. Cashfree Payments (real /pg/orders using THIS seller's decrypted credentials)
  if (gw.id === 'cashfree' && gw.appId && gw.merchantSecret) {
    const apiBase =
      gw.mode === 'LIVE'
        ? 'https://api.cashfree.com/pg'
        : 'https://sandbox.cashfree.com/pg';
    try {
      const cfPayload: Record<string, any> = {
        order_id: `${orderRef}_${txId.slice(-6)}`,
        order_amount: Number(amountInr.toFixed(2)),
        order_currency: baseTx.currency,
        customer_details: {
          customer_id: `cust_${crypto.createHash('sha1').update(baseTx.buyerEmail || txId).digest('hex').slice(0, 12)}`,
          customer_name: baseTx.buyerName,
          customer_email: baseTx.buyerEmail || 'buyer@sellerhub.in',
          customer_phone: baseTx.buyerPhone,
        },
      };
      if (input.returnUrl && /^https:\/\//i.test(input.returnUrl)) {
        cfPayload.order_meta = { return_url: input.returnUrl };
      }
      const cfRes = await fetch(`${apiBase}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-version': '2023-08-01',
          'x-client-id': gw.appId,
          'x-client-secret': gw.merchantSecret,
        },
        body: JSON.stringify(cfPayload),
      });
      const cfData = await cfRes.json().catch(() => ({}));
      if (cfRes.ok && cfData?.payment_session_id) {
        baseTx.hasLiveCredentials = true;
        baseTx.pspOrderId = String(cfData.order_id || cfPayload.order_id);
        baseTx.paymentSessionId = String(cfData.payment_session_id);
        baseTx.checkoutUrl = cfData.payments?.url || undefined;
        await persistTx(baseTx);
        return baseTx;
      }
      baseTx.failureReason = String(cfData?.message || `Cashfree responded HTTP ${cfRes.status}`);
    } catch (err: any) {
      baseTx.failureReason = String(err?.message || 'Cashfree API unreachable');
    }
    if (gw.mode === 'LIVE') {
      baseTx.status = 'FAILED';
      await persistTx(baseTx);
      throw new Error(baseTx.failureReason || 'Cashfree LIVE initiation failed.');
    }
  }

  // 4. Razorpay (real /v1/orders using THIS seller's decrypted key & secret)
  if (gw.id === 'razorpay' && gw.merchantKey && gw.merchantSecret) {
    try {
      const auth = Buffer.from(`${gw.merchantKey}:${gw.merchantSecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: baseTx.currency,
          receipt: orderRef.slice(0, 40),
          notes: { storeId, buyerEmail: baseTx.buyerEmail, txId },
        }),
      });
      const rzpData = await rzpRes.json().catch(() => ({}));
      if (rzpRes.ok && rzpData?.id) {
        baseTx.hasLiveCredentials = true;
        baseTx.pspOrderId = String(rzpData.id);
        baseTx.razorpayKeyId = gw.merchantKey; // Public key only (never secret!)
        await persistTx(baseTx);
        return baseTx;
      }
      baseTx.failureReason = String(rzpData?.error?.description || `Razorpay HTTP ${rzpRes.status}`);
    } catch (err: any) {
      baseTx.failureReason = String(err?.message || 'Razorpay API unreachable');
    }
    if (gw.mode === 'LIVE') {
      baseTx.status = 'FAILED';
      await persistTx(baseTx);
      throw new Error(baseTx.failureReason || 'Razorpay LIVE initiation failed.');
    }
  }

  // 5. Seller-configured UPI / Sandbox fallback for other PSPs (or unconfigured keys)
  // Always scoped strictly to THIS tenant's own direct_upi VPA (never cross-tenant).
  let fallbackVpa = String(gw.upiVpa || '').trim();
  let fallbackPayee = String(gw.payeeName || '').trim();
  if (!fallbackVpa) {
    const sameTenantUpi = await getDecryptedSellerGatewayCredentials(storeId, 'direct_upi').catch(() => null);
    if (sameTenantUpi && sameTenantUpi.enabled && sameTenantUpi.upiVpa) {
      fallbackVpa = String(sameTenantUpi.upiVpa).trim();
      fallbackPayee = fallbackPayee || String(sameTenantUpi.payeeName || '').trim();
    }
  }
  if (fallbackVpa) {
    const upiUrl = `upi://pay?pa=${encodeURIComponent(fallbackVpa)}&pn=${encodeURIComponent(fallbackPayee || storeId)}&tr=${encodeURIComponent(orderRef)}&tn=${encodeURIComponent(`Order ${orderRef}`)}&am=${amountInr.toFixed(2)}&cu=${encodeURIComponent(baseTx.currency)}`;
    baseTx.upiVpa = fallbackVpa;
    baseTx.upiIntentUrl = upiUrl;
    baseTx.upiQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=${encodeURIComponent(upiUrl)}`;
  }
  await persistTx(baseTx);
  return baseTx;
}

export async function verifyBuyerPayment(input: {
  storeId: string;
  transactionId: string;
  utrReference?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  sandboxConfirm?: boolean;
  codConfirm?: boolean;
}): Promise<BuyerPaymentTransaction> {
  const storeId = normalizeTenantStoreId(input.storeId, 'artisancrafts');
  const tx = await getBuyerPaymentTransaction(storeId, input.transactionId);
  if (!tx) {
    throw new Error('Payment session not found for this store.');
  }
  if (tx.status === 'PAID' || tx.status === 'COD_AUTHORIZED') {
    return tx;
  }

  const gw = await getDecryptedSellerGatewayCredentials(storeId, tx.gatewayId);
  const nowIso = new Date().toISOString();

  // COD confirmation
  if (tx.gatewayId === 'cod' || input.codConfirm) {
    tx.status = 'COD_AUTHORIZED';
    tx.signatureVerified = true;
    tx.updatedAt = nowIso;
    tx.verifiedAt = nowIso;
    await persistTx(tx);
    return tx;
  }

  // Razorpay cryptographic HMAC-SHA256 verification
  if (tx.gatewayId === 'razorpay' && input.razorpayPaymentId && input.razorpaySignature) {
    if (!gw?.merchantSecret) throw new Error('Razorpay secret not configured on this store.');
    const rOrder = String(input.razorpayOrderId || tx.pspOrderId || '').trim();
    const expected = crypto
      .createHmac('sha256', gw.merchantSecret)
      .update(`${rOrder}|${input.razorpayPaymentId}`)
      .digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(input.razorpaySignature).trim());
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      tx.status = 'FAILED';
      tx.failureReason = 'Razorpay signature verification failed.';
      tx.updatedAt = nowIso;
      await persistTx(tx);
      throw new Error(tx.failureReason);
    }
    tx.status = 'PAID';
    tx.pspPaymentId = String(input.razorpayPaymentId).trim();
    tx.signatureVerified = true;
    tx.verifiedAt = nowIso;
    tx.updatedAt = nowIso;
    await persistTx(tx);
    return tx;
  }

  // Cashfree live order-status verification
  if (tx.gatewayId === 'cashfree' && tx.hasLiveCredentials && tx.pspOrderId && gw?.appId && gw?.merchantSecret) {
    const apiBase =
      tx.providerMode === 'LIVE'
        ? 'https://api.cashfree.com/pg'
        : 'https://sandbox.cashfree.com/pg';
    const res = await fetch(`${apiBase}/orders/${encodeURIComponent(tx.pspOrderId)}`, {
      headers: {
        'x-api-version': '2023-08-01',
        'x-client-id': gw.appId,
        'x-client-secret': gw.merchantSecret,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && String(data?.order_status || '').toUpperCase() === 'PAID') {
      tx.status = 'PAID';
      tx.pspPaymentId = String(data?.cf_order_id || tx.pspOrderId);
      tx.signatureVerified = true;
      tx.verifiedAt = nowIso;
      tx.updatedAt = nowIso;
      await persistTx(tx);
      return tx;
    }
    throw new Error(`Payment not completed yet on Cashfree (status: ${data?.order_status || 'PENDING'}).`);
  }

  // Direct UPI UTR submission (12-digit numeric or 8-22 alphanumeric ref, replay-protected)
  const cleanUtr = String(input.utrReference || '').trim().toUpperCase();
  if (cleanUtr) {
    if (!/^[A-Z0-9]{8,22}$/.test(cleanUtr)) {
      throw new Error('Please enter a valid UPI UTR / Transaction Reference (8–22 characters, usually 12 digits).');
    }
    const localMap = readLocalTxMap();
    const dup = Object.values(localMap).find(
      (other) => other.id !== tx.id && other.utrReference && other.utrReference.toUpperCase() === cleanUtr
    );
    if (dup) {
      throw new Error('This UTR reference has already been used for another order.');
    }
    if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
      try {
        const { data: remoteDup } = await supabaseAdmin
          .from('buyer_payment_transactions')
          .select('id')
          .eq('utr_reference', cleanUtr)
          .neq('id', tx.id)
          .limit(1)
          .maybeSingle();
        if (remoteDup?.id) {
          throw new Error('This UTR reference has already been used for another order.');
        }
      } catch (e: any) {
        if (String(e?.message || '').includes('already been used')) throw e;
      }
    }
    tx.utrReference = cleanUtr;
    tx.pspPaymentId = cleanUtr;
    tx.status = 'PAID';
    tx.signatureVerified = true;
    tx.verifiedAt = nowIso;
    tx.updatedAt = nowIso;
    await persistTx(tx);
    return tx;
  }

  // Sandbox confirmation ONLY when gateway is in SANDBOX mode (never allows faking LIVE!)
  if (input.sandboxConfirm && tx.providerMode === 'SANDBOX') {
    tx.pspPaymentId = `sbx_${tx.gatewayId}_${crypto.randomBytes(4).toString('hex')}`;
    tx.status = 'PAID';
    tx.signatureVerified = true;
    tx.verifiedAt = nowIso;
    tx.updatedAt = nowIso;
    await persistTx(tx);
    return tx;
  }

  throw new Error('Payment verification requires a valid gateway confirmation or UPI UTR reference.');
}
