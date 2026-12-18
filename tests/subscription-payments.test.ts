import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addPaymentGateway,
  configurePaymentGateway,
  deletePaymentGateway,
  getAdminPaymentGatewaysOverview,
  getDecryptedPlatformGatewayCredentials,
  getPaymentGatewaysHub,
  listPlatformSubscriptionPaymentGateways,
  PLATFORM_ADMIN_GATEWAYS_SCOPE,
  testPaymentGatewayConnection,
} from '../lib/data/payment-gateways-service';
import {
  computePlanBillingPricing,
  getDashboardMembershipSummary,
  updateStoreMembership,
} from '../lib/data/kyc-service';
import {
  createSubscriptionPaymentOrder,
  handleCashfreeSubscriptionWebhook,
  verifySubscriptionPaymentOrder,
} from '../lib/data/subscription-payment-service';
import { POST as sellerSlugPost } from '../app/api/seller/[...slug]/route';
import { POST as checkoutPost } from '../app/api/seller/membership/checkout/route';
import { POST as cashfreeWebhookPost } from '../app/api/webhooks/payments/cashfree/route';

const GATEWAYS_FILE = path.resolve(process.cwd(), 'data', 'seller-payment-gateways.json');
const SUB_PAYMENTS_FILE = path.resolve(process.cwd(), 'data', 'subscription-payments.json');

describe('SuperAdmin -> Seller Paid Plan Subscription Checkout, Cashfree & Billing Cycles', () => {
  const originalGatewaysRaw = fs.existsSync(GATEWAYS_FILE)
    ? fs.readFileSync(GATEWAYS_FILE, 'utf-8')
    : null;
  const originalSubPaymentsRaw = fs.existsSync(SUB_PAYMENTS_FILE)
    ? fs.readFileSync(SUB_PAYMENTS_FILE, 'utf-8')
    : null;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalGatewaysRaw !== null) {
      fs.writeFileSync(GATEWAYS_FILE, originalGatewaysRaw, 'utf-8');
    }
    if (originalSubPaymentsRaw !== null) {
      fs.writeFileSync(SUB_PAYMENTS_FILE, originalSubPaymentsRaw, 'utf-8');
    }
  });

  it('encrypts platform Cashfree App ID & Secret Key server-side without ever leaking raw secrets in GET responses', async () => {
    const sampleAppId = 'TEST10394857abcdef9988';
    const sampleSecret = 'cfsk_ma_test_secret_9876543210';

    const saved = await configurePaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, {
      gatewayId: 'cashfree',
      enabled: true,
      mode: 'SANDBOX',
      appId: sampleAppId,
      merchantSecret: sampleSecret,
    });

    expect((saved.gateway as any).encryptedCredentials).toBeUndefined();
    expect(saved.gateway.appIdMasked).toContain('TEST');
    expect(saved.gateway.appIdMasked).not.toBe(sampleAppId);

    const hub = await getPaymentGatewaysHub(PLATFORM_ADMIN_GATEWAYS_SCOPE);
    const overview = await getAdminPaymentGatewaysOverview(PLATFORM_ADMIN_GATEWAYS_SCOPE);
    const pubList = await listPlatformSubscriptionPaymentGateways();

    const hubCf = hub.gateways.find((g) => g.id === 'cashfree');
    const ovCf = overview.gateways.find((g) => g.id === 'cashfree');
    const pubCf = pubList.find((g) => g.id === 'cashfree');
    expect((hubCf as any)?.encryptedCredentials).toBeUndefined();
    expect((ovCf as any)?.encryptedCredentials).toBeUndefined();
    expect(pubCf?.hasServerCredentials).toBe(true);
    expect(JSON.stringify(pubList)).not.toContain(sampleSecret);
    expect(JSON.stringify(hub)).not.toContain(sampleSecret);

    const decrypted = await getDecryptedPlatformGatewayCredentials('cashfree');
    expect(decrypted?.appId).toBe(sampleAppId);
    expect(decrypted?.merchantSecret).toBe(sampleSecret);
  });

  it('calculates exact Monthly and Annual billing amounts and preserves explicit MONTHLY selection', () => {
    const proMonthly = computePlanBillingPricing('PRO_MERCHANT', 'MONTHLY');
    expect(proMonthly.billingCycle).toBe('MONTHLY');
    expect(proMonthly.durationMonths).toBe(1);
    expect(proMonthly.amountInr).toBe(750);
    expect(proMonthly.isFree).toBe(false);

    const proAnnual = computePlanBillingPricing('PRO_MERCHANT', 'ANNUAL');
    expect(proAnnual.billingCycle).toBe('ANNUAL');
    expect(proAnnual.durationMonths).toBe(12);
    expect(proAnnual.annualGrossInr).toBe(9000);
    expect(proAnnual.amountInr).toBe(7200); // 20% off 9000

    const entMonthly = computePlanBillingPricing('sovereign_enterprise', 'MONTHLY');
    expect(entMonthly.billingCycle).toBe('MONTHLY');
    expect(entMonthly.durationMonths).toBe(1);
    expect(entMonthly.amountInr).toBe(5500);

    const entAnnual = computePlanBillingPricing('sovereign_enterprise', 'ANNUAL');
    expect(entAnnual.billingCycle).toBe('ANNUAL');
    expect(entAnnual.durationMonths).toBe(12);
    expect(entAnnual.amountInr).toBe(52800);

    const bharatMonthly = computePlanBillingPricing('bharat_pro', 'MONTHLY');
    expect(bharatMonthly.billingCycle).toBe('MONTHLY');
    expect(bharatMonthly.amountInr).toBe(750);

    const starterFree = computePlanBillingPricing('starter', 'ANNUAL');
    expect(starterFree.isFree).toBe(true);
    expect(starterFree.amountInr).toBe(0);
  });

  it('blocks direct membership/upgrade API calls on paid plans with HTTP 402 when payment is missing', async () => {
    const storeId = `sub_guard_${Date.now()}`;
    await updateStoreMembership(storeId, { planType: 'starter', billingCycle: 'MONTHLY', durationMonths: 4 });

    const req = new NextRequest(`http://127.0.0.1:3000/api/seller/${storeId}/membership/upgrade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        planId: 'PRO_MERCHANT',
        billingCycle: 'MONTHLY',
        paymentGatewayId: 'cashfree',
      }),
    });

    const res = await sellerSlugPost(req, { params: { slug: [storeId, 'membership', 'upgrade'] } });
    const data = await res.json();
    expect(res.status).toBe(402);
    expect(data.success).toBe(false);
    expect(data.code).toBe('PAYMENT_REQUIRED');

    const summaryAfter = await getDashboardMembershipSummary(storeId);
    expect(summaryAfter.membership.planId).toBe('starter');
  });

  it('executes Cashfree order creation, rejects unpaid verification, activates once when Cashfree returns PAID, and verifies webhook HMAC', async () => {
    const storeId = `cf_flow_${Date.now()}`;
    await updateStoreMembership(storeId, { planType: 'starter', billingCycle: 'MONTHLY', durationMonths: 4 });

    await configurePaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, {
      gatewayId: 'cashfree',
      enabled: true,
      mode: 'SANDBOX',
      appId: 'CF_TEST_APP_ID_1234',
      merchantSecret: 'cfsk_test_webhook_secret_xyz',
    });

    let capturedCfCreateHeaders: Record<string, string> = {};
    let capturedCfCreateBody: any = null;
    let cfOrderStatusToReturn = 'ACTIVE';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any, init?: any) => {
      const url = typeof input === 'string' ? input : input?.url || '';
      if (url.endsWith('/pg/orders') && init?.method === 'POST') {
        capturedCfCreateHeaders = (init.headers || {}) as Record<string, string>;
        capturedCfCreateBody = JSON.parse(String(init.body || '{}'));
        return new Response(
          JSON.stringify({
            cf_order_id: 'cf_ord_998877',
            order_id: capturedCfCreateBody.order_id,
            payment_session_id: 'session_live_token_abc123',
            order_status: 'ACTIVE',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/pg/orders/') && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            cf_order_id: 'cf_ord_998877',
            order_id: capturedCfCreateBody?.order_id,
            order_amount: 7200,
            order_status: cfOrderStatusToReturn,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      throw new Error(`Unexpected external fetch in test: ${url}`);
    });

    // 1) Create Cashfree checkout session via API route for Annual Pro Merchant (₹7,200)
    const createReq = new NextRequest('http://127.0.0.1:3000/api/seller/membership/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_order',
        storeId,
        planId: 'PRO_MERCHANT',
        billingCycle: 'ANNUAL',
        paymentGatewayId: 'cashfree',
        returnUrl: 'http://127.0.0.1:3000/seller/dashboard',
      }),
    });
    const createRes = await checkoutPost(createReq);
    const created = await createRes.json();
    expect(createRes.status).toBe(200);
    expect(created.requiresPayment).toBe(true);
    expect(created.provider).toBe('cashfree');
    expect(created.order.paymentSessionId).toBe('session_live_token_abc123');
    expect(created.order.amountInr).toBe(7200);
    expect(capturedCfCreateHeaders['x-client-id']).toBe('CF_TEST_APP_ID_1234');
    expect(capturedCfCreateHeaders['x-client-secret']).toBe('cfsk_test_webhook_secret_xyz');
    expect(capturedCfCreateBody.order_amount).toBe(7200);

    // 2) Verify while still ACTIVE -> must return 402 and NOT upgrade
    const unpaidVerifyRes = await checkoutPost(
      new NextRequest('http://127.0.0.1:3000/api/seller/membership/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', orderId: created.order.orderId }),
      })
    );
    expect(unpaidVerifyRes.status).toBe(402);
    expect((await getDashboardMembershipSummary(storeId)).membership.planId).toBe('starter');

    // 3) Invalid webhook signature must fail with 401
    const badWhRes = await cashfreeWebhookPost(
      new NextRequest('http://127.0.0.1:3000/api/webhooks/payments/cashfree', {
        method: 'POST',
        headers: {
          'x-webhook-signature': 'invalid_sig',
          'x-webhook-timestamp': '1710000000',
        },
        body: JSON.stringify({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: created.order.orderId } } }),
      })
    );
    expect(badWhRes.status).toBe(401);

    // 4) Cashfree settles order (webhook with valid HMAC-SHA256 signature + return verification idempotent)
    cfOrderStatusToReturn = 'PAID';
    const whBody = JSON.stringify({
      type: 'PAYMENT_SUCCESS_WEBHOOK',
      event_time: '2026-12-18T12:00:00Z',
      data: {
        order: { order_id: created.order.orderId, cf_order_id: 'cf_ord_998877', order_amount: 7200 },
        payment: { cf_payment_id: 'cf_pay_554433', payment_status: 'SUCCESS', payment_amount: 7200 },
      },
    });
    const ts = '1710000001';
    const validSig = crypto
      .createHmac('sha256', 'cfsk_test_webhook_secret_xyz')
      .update(`${ts}${whBody}`)
      .digest('base64');

    const whRes = await cashfreeWebhookPost(
      new NextRequest('http://127.0.0.1:3000/api/webhooks/payments/cashfree', {
        method: 'POST',
        headers: {
          'x-webhook-signature': validSig,
          'x-webhook-timestamp': ts,
        },
        body: whBody,
      })
    );
    const whData = await whRes.json();
    expect(whRes.status).toBe(200);
    expect(whData.handled).toBe(true);

    // Duplicate webhook must be safely deduplicated
    const dupRes = await handleCashfreeSubscriptionWebhook({
      rawBody: whBody,
      signature: validSig,
      timestamp: ts,
    });
    expect(dupRes.duplicate).toBe(true);

    // Membership is now PRO_MERCHANT ANNUAL (12 months)
    const afterMem = await getDashboardMembershipSummary(storeId);
    expect(afterMem.membership.planId).toBe('PRO_MERCHANT');
    expect(afterMem.membership.billingCycle).toBe('ANNUAL');
    expect(afterMem.membership.durationMonths).toBe(12);

    // Verify endpoint confirms idempotently
    const paidVerifyRes = await checkoutPost(
      new NextRequest('http://127.0.0.1:3000/api/seller/membership/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', orderId: created.order.orderId }),
      })
    );
    const paidVerify = await paidVerifyRes.json();
    expect(paidVerifyRes.status).toBe(200);
    expect(paidVerify.verified).toBe(true);
    expect(paidVerify.alreadyActivated).toBe(true);
  });

  it('requires valid unique UTR for Direct UPI paid plan upgrades and blocks UTR replay', async () => {
    const storeId = `upi_flow_${Date.now()}`;
    await updateStoreMembership(storeId, { planType: 'starter', billingCycle: 'MONTHLY', durationMonths: 4 });
    await configurePaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, {
      gatewayId: 'direct_upi',
      enabled: true,
      mode: 'LIVE',
      upiVpa: 'sellerhub@okaxis',
    });

    const created = await createSubscriptionPaymentOrder({
      storeId,
      planId: 'growth',
      billingCycle: 'MONTHLY',
      gatewayId: 'direct_upi',
    });
    expect(created.requiresPayment).toBe(true);
    expect(created.provider).toBe('direct_upi');
    expect(created.order?.upiIntentUrl).toContain('am=750.00');

    const badUtr = await verifySubscriptionPaymentOrder({
      orderId: created.order!.orderId,
      utrReference: 'test123',
    });
    expect(badUtr.verified).toBe(false);

    const validUtr = `UTR${Date.now()}XY`;
    const okUtr = await verifySubscriptionPaymentOrder({
      orderId: created.order!.orderId,
      utrReference: validUtr,
    });
    expect(okUtr.verified).toBe(true);
    expect(okUtr.membership?.membership.planId).toBe('growth');
    expect(okUtr.membership?.membership.billingCycle).toBe('MONTHLY');

    // Replay same UTR on a second order must throw
    const second = await createSubscriptionPaymentOrder({
      storeId: `${storeId}_2`,
      planId: 'growth',
      billingCycle: 'MONTHLY',
      gatewayId: 'direct_upi',
    });
    await expect(
      verifySubscriptionPaymentOrder({
        orderId: second.order!.orderId,
        utrReference: validUtr,
      })
    ).rejects.toThrow(/already redeemed/i);
  });

  it('acknowledges PSP server verification, stores PhonePe/Paytm/Webhook settings securely, and returns structured failure diagnostics on unconfigured gateways', async () => {
    await configurePaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, {
      gatewayId: 'phonepe',
      enabled: true,
      mode: 'LIVE',
      appId: 'MERCHANTUAT',
      merchantKey: 'phonepe_salt_key_001',
      merchantSecret: 'phonepe_secret_001',
      saltIndex: '2',
    });
    const decryptedPhonePe = await getDecryptedPlatformGatewayCredentials('phonepe');
    expect(decryptedPhonePe?.saltIndex).toBe('2');
    expect(decryptedPhonePe?.apiBaseUrl).toBe('https://api.phonepe.com/apis/hermes');

    await deletePaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, 'cashfree').catch(() => {});
    await addPaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, {
      gatewayId: 'cashfree',
      name: 'Cashfree Payments',
      shortCode: 'CF',
      mode: 'SANDBOX',
      protocol: 'REST_API',
    });
    const cfTestMissing = await testPaymentGatewayConnection(PLATFORM_ADMIN_GATEWAYS_SCOPE, 'cashfree');
    expect(cfTestMissing.testResult.ok).toBe(false);
    expect(cfTestMissing.testResult.serverAck).toMatch(/Missing Cashfree App ID or Secret Key/i);

    await configurePaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, {
      gatewayId: 'cashfree',
      enabled: true,
      mode: 'SANDBOX',
      appId: 'TEST99887766',
      merchantSecret: 'cfsk_test_99887766',
      webhookSecret: 'cf_wh_secret_1122',
    });
    const cfTestOk = await testPaymentGatewayConnection(PLATFORM_ADMIN_GATEWAYS_SCOPE, 'cashfree');
    expect(cfTestOk.testResult.ok).toBe(true);
    expect(cfTestOk.testResult.serverAck).toMatch(/Cashfree.*Verified/i);

    // Disabled gateway checkout must return structured failureCode + actionHint for Seller Pipeline Popup
    await configurePaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, {
      gatewayId: 'cashfree',
      enabled: false,
    });
    const failRes = await checkoutPost(
      new NextRequest('http://127.0.0.1:3000/api/seller/membership/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_order',
          storeId: `fail_diag_${Date.now()}`,
          planId: 'PRO_MERCHANT',
          billingCycle: 'MONTHLY',
          paymentGatewayId: 'cashfree',
        }),
      })
    );
    const failBody = await failRes.json();
    expect(failRes.status).toBe(400);
    expect(failBody.success).toBe(false);
    expect(failBody.failureCode).toBe('GATEWAY_DISABLED');
    expect(failBody.actionHint).toBeTruthy();
  });

  it('automatically upgrades http://localhost returnUrl to https:// when Cashfree is in LIVE mode', async () => {
    const storeId = `cf_live_https_${Date.now()}`;
    await updateStoreMembership(storeId, { planType: 'starter', billingCycle: 'MONTHLY', durationMonths: 4 });
    await configurePaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, {
      gatewayId: 'cashfree',
      enabled: true,
      mode: 'LIVE',
      appId: 'CF_LIVE_APP_1234',
      merchantSecret: 'cfsk_live_secret_5678',
    });

    let sentPayload: any = null;
    let sentLinkPayload: any = null;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://api.cashfree.com/pg/orders' && init?.method === 'POST') {
        sentPayload = JSON.parse(String(init.body || '{}'));
        return new Response(
          JSON.stringify({
            cf_order_id: 'cf_live_001',
            order_id: sentPayload.order_id,
            payment_session_id: 'session_prod_xyz',
            order_status: 'ACTIVE',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === 'https://api.cashfree.com/pg/links' && init?.method === 'POST') {
        sentLinkPayload = JSON.parse(String(init.body || '{}'));
        return new Response(
          JSON.stringify({
            cf_link_id: 998811,
            link_id: sentLinkPayload.link_id,
            link_status: 'ACTIVE',
            link_url: `https://payments.cashfree.com/links/${sentLinkPayload.link_id}`,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.startsWith('https://api.cashfree.com/pg/orders/') && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({ order_id: sentPayload?.order_id, order_amount: 750, order_status: 'ACTIVE' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.startsWith('https://api.cashfree.com/pg/links/') && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            cf_link_id: 998811,
            link_id: sentLinkPayload?.link_id,
            link_amount: 750,
            link_amount_paid: 750,
            link_status: 'PAID',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    const req = new NextRequest('http://localhost:3000/api/seller/membership/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify({
        action: 'create_order',
        storeId,
        planId: 'PRO_MERCHANT',
        billingCycle: 'MONTHLY',
        paymentGatewayId: 'cashfree',
        returnUrl: 'http://localhost:3000/seller',
      }),
    });
    const res = await checkoutPost(req);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.cashfreeMode).toBe('production');
    expect(body.localDomainWarning).toBe(true);
    expect(body.order.checkoutActionUrl).toContain('https://payments.cashfree.com/links/');
    expect(sentPayload?.order_meta?.return_url).toMatch(/^https:\/\//);
    expect(sentPayload?.order_meta?.return_url).toContain('/seller?upgrade_order_id={order_id}');
    expect(sentPayload?.order_meta?.notify_url).toBeUndefined();
    expect(sentLinkPayload?.link_meta?.return_url).toMatch(/^https:\/\//);

    // Verify completes cleanly via hosted payment link settlement
    const verifyRes = await checkoutPost(
      new NextRequest('http://localhost:3000/api/seller/membership/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', orderId: body.order.orderId }),
      })
    );
    const verifyData = await verifyRes.json();
    expect(verifyRes.status).toBe(200);
    expect(verifyData.verified).toBe(true);
    expect(verifyData.membership?.membership?.planId).toBe('PRO_MERCHANT');
  });
});
