import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  addPaymentGateway,
  configurePaymentGateway,
  deletePaymentGateway,
  getAdminPaymentGatewaysOverview,
  getBuyerCheckoutPaymentOptionsAsync,
  getPaymentGatewaysHub,
  listPlatformSubscriptionPaymentGateways,
  PLATFORM_ADMIN_GATEWAYS_SCOPE,
  resolveSellerStoreGatewayScope,
  testPaymentGatewayConnection,
} from '@/lib/data/payment-gateways-service';
import { GET as sellerGatewaysGet, POST as sellerGatewaysPost } from '@/app/api/seller/payments/gateways/route';
import { GET as buyerGatewaysGet } from '@/app/api/buyer/payment-gateways/route';

describe('SuperAdmin Payment Gateways Service', () => {
  const TEST_SCOPE = PLATFORM_ADMIN_GATEWAYS_SCOPE;
  const CUSTOM_GW_ID = `vitest_stripe_${Date.now()}`;

  beforeEach(async () => {
    const hub = await getPaymentGatewaysHub(TEST_SCOPE);
    if (hub.gateways.some((g) => g.id === CUSTOM_GW_ID)) {
      await deletePaymentGateway(TEST_SCOPE, CUSTOM_GW_ID).catch(() => undefined);
    }
  });

  it('returns populated gateways for SuperAdmin overview even when no storeId is passed', async () => {
    const overview = await getAdminPaymentGatewaysOverview();
    expect(overview.storeId).toBe(PLATFORM_ADMIN_GATEWAYS_SCOPE);
    expect(Array.isArray(overview.gateways)).toBe(true);
    expect(overview.gateways.length).toBeGreaterThan(0);
    expect(overview.kpis.totalGateways).toBe(overview.gateways.length);
  });

  it('supports add, duplicate guard (GATEWAY_ALREADY_EXISTS), upsert, configure, test, and delete', async () => {
    const added = await addPaymentGateway(TEST_SCOPE, {
      gatewayId: CUSTOM_GW_ID,
      name: 'Vitest Stripe Gateway',
      shortCode: 'VST',
      mode: 'SANDBOX',
      protocol: 'REST_API',
      merchantKey: 'pk_test_1234567890',
      upiVpa: 'vitest@okaxis',
    });
    expect(added.gateway.id).toBe(CUSTOM_GW_ID);
    expect(added.gateway.merchantKeyMasked).toMatch(/^pk_t•+90$/);

    await expect(
      addPaymentGateway(TEST_SCOPE, {
        gatewayId: CUSTOM_GW_ID,
        name: 'Vitest Stripe Gateway',
      })
    ).rejects.toMatchObject({ code: 'GATEWAY_ALREADY_EXISTS', existingGatewayId: CUSTOM_GW_ID });

    const configured = await configurePaymentGateway(TEST_SCOPE, {
      gatewayId: CUSTOM_GW_ID,
      mode: 'LIVE',
      enabled: false,
    });
    expect(configured.gateway.mode).toBe('LIVE');
    expect(configured.gateway.enabled).toBe(false);

    const tested = await testPaymentGatewayConnection(TEST_SCOPE, CUSTOM_GW_ID);
    expect(tested.testResult.ok).toBe(true);
    expect(tested.gateway.connectionStatus).toBe('CONNECTED');
    expect(tested.gateway.enabled).toBe(false);
    expect(tested.gateway.lastTestResult?.ok).toBe(true);

    const configuredApp = await configurePaymentGateway(TEST_SCOPE, {
      gatewayId: CUSTOM_GW_ID,
      appId: 'CF_APP_998877',
      merchantSecret: 'cf_sec_11223344',
    });
    expect(configuredApp.gateway.appIdMasked).toMatch(/^CF_A•+77$/);
    expect(configuredApp.gateway.merchantSecretMasked).toMatch(/^cf_s•+44$/);

    const testedWithAppAndSecret = await testPaymentGatewayConnection(TEST_SCOPE, CUSTOM_GW_ID);
    expect(testedWithAppAndSecret.testResult.ok).toBe(true);
    expect(testedWithAppAndSecret.testResult.message).toContain('+ Secret set');

    const deleted = await deletePaymentGateway(TEST_SCOPE, CUSTOM_GW_ID);
    expect(deleted.deleted).toBe(true);

    const afterHub = await getPaymentGatewaysHub(TEST_SCOPE);
    expect(afterHub.gateways.some((g) => g.id === CUSTOM_GW_ID)).toBe(false);
  });

  it('flags missing App ID / API Key on Cashfree-style test and passes once App ID + Secret are saved', async () => {
    const CF_TEST_ID = `vitest_cf_${Date.now()}`;
    await addPaymentGateway(TEST_SCOPE, {
      gatewayId: CF_TEST_ID,
      name: 'Vitest Cashfree',
      shortCode: 'VCF',
      mode: 'SANDBOX',
      protocol: 'REST_API',
    });
    const unconfiguredTest = await testPaymentGatewayConnection(TEST_SCOPE, CF_TEST_ID);
    expect(unconfiguredTest.testResult.ok).toBe(false);
    expect(unconfiguredTest.gateway.connectionStatus).toBe('DISCONNECTED');

    await configurePaymentGateway(TEST_SCOPE, {
      gatewayId: CF_TEST_ID,
      appId: 'CF_TEST_APP_001',
      merchantSecret: 'CF_SECRET_999',
    });
    const configuredTest = await testPaymentGatewayConnection(TEST_SCOPE, CF_TEST_ID);
    expect(configuredTest.testResult.ok).toBe(true);
    expect(configuredTest.gateway.connectionStatus).toBe('CONNECTED');
    expect(configuredTest.gateway.appIdMasked).toMatch(/^CF_T•+01$/);

    await deletePaymentGateway(TEST_SCOPE, CF_TEST_ID);
  });

  it('strictly separates Pipeline 1 (SuperAdmin -> Seller) from Pipeline 2 (Seller -> Buyer) per tenant store', async () => {
    const storeA = `vitest_store_a_${Date.now()}`;
    const storeB = `vitest_store_b_${Date.now()}`;
    const customAdminGw = `admin_only_gw_${Date.now()}`;
    const customSellerAGw = `seller_a_gw_${Date.now()}`;

    try {
      // 1. Pipeline 1 addition stays only on __platform_admin__ (SuperAdmin -> Seller subscriptions)
      await addPaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, {
        gatewayId: customAdminGw,
        name: 'SuperAdmin Settlement PG',
        shortCode: 'SAP',
        mode: 'LIVE',
        protocol: 'REST_API',
        merchantKey: 'sa_key_11112222',
      });
      const platformSubs = await listPlatformSubscriptionPaymentGateways();
      expect(platformSubs.some((g) => g.id === customAdminGw)).toBe(true);

      // Seller A & Seller B hubs must NOT inherit customAdminGw
      const hubA0 = await getPaymentGatewaysHub(storeA);
      const hubB0 = await getPaymentGatewaysHub(storeB);
      expect(hubA0.pipeline).toBe('SELLER_TO_BUYER');
      expect(hubA0.gateways.some((g) => g.id === customAdminGw)).toBe(false);
      expect(hubB0.gateways.some((g) => g.id === customAdminGw)).toBe(false);

      // 2. Pipeline 2 mutation on Seller A stays isolated from Seller B and SuperAdmin
      await addPaymentGateway(storeA, {
        gatewayId: customSellerAGw,
        name: 'Store A Custom Cashfree',
        shortCode: 'SAC',
        appId: 'CF_STORE_A_001',
        merchantSecret: 'SEC_STORE_A_999',
        mode: 'LIVE',
        protocol: 'REST_API',
      });
      await configurePaymentGateway(storeA, {
        gatewayId: 'direct_upi',
        upiVpa: 'storea.merchant@okicici',
        enabled: true,
      });

      const buyerOptsA = await getBuyerCheckoutPaymentOptionsAsync(storeA);
      const buyerOptsB = await getBuyerCheckoutPaymentOptionsAsync(storeB);
      expect(buyerOptsA.pipeline).toBe('SELLER_TO_BUYER');
      expect(buyerOptsA.storeId).toBe(storeA);
      expect(buyerOptsA.checkoutUpiVpa).toBe('storea.merchant@okicici');
      expect(buyerOptsA.enabledGateways.some((g) => g.id === customSellerAGw)).toBe(true);
      expect(buyerOptsB.enabledGateways.some((g) => g.id === customSellerAGw)).toBe(false);
      expect(buyerOptsB.checkoutUpiVpa).not.toBe('storea.merchant@okicici');

      const adminAfter = await getPaymentGatewaysHub(PLATFORM_ADMIN_GATEWAYS_SCOPE);
      expect(adminAfter.pipeline).toBe('SUPERADMIN_TO_SELLER');
      expect(adminAfter.gateways.some((g) => g.id === customSellerAGw)).toBe(false);

      // 3. Seller & Buyer HTTP routes reject __platform_admin__ scope attempts (403 PIPELINE_ISOLATION_VIOLATION)
      expect(resolveSellerStoreGatewayScope('__platform_admin__')).toBe('artisancrafts');
      expect(resolveSellerStoreGatewayScope('platform')).toBe('artisancrafts');
      const blockedSellerReq = new NextRequest('http://localhost:3000/api/seller/payments/gateways?storeId=__platform_admin__');
      const blockedSellerRes = await sellerGatewaysGet(blockedSellerReq);
      expect(blockedSellerRes.status).toBe(403);

      const blockedSellerPost = new NextRequest('http://localhost:3000/api/seller/payments/gateways', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ storeId: 'platform', action: 'toggle', gatewayId: 'direct_upi', enabled: false }),
      });
      const blockedSellerPostRes = await sellerGatewaysPost(blockedSellerPost);
      expect(blockedSellerPostRes.status).toBe(403);

      const blockedBuyerReq = new NextRequest('http://localhost:3000/api/buyer/payment-gateways?storeId=__platform_admin__');
      const blockedBuyerRes = await buyerGatewaysGet(blockedBuyerReq);
      expect(blockedBuyerRes.status).toBe(403);
    } finally {
      await deletePaymentGateway(PLATFORM_ADMIN_GATEWAYS_SCOPE, customAdminGw).catch(() => undefined);
      await deletePaymentGateway(storeA, customSellerAGw).catch(() => undefined);
    }
  });
});
