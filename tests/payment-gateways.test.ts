import { describe, it, expect, beforeEach } from 'vitest';
import {
  addPaymentGateway,
  configurePaymentGateway,
  deletePaymentGateway,
  getAdminPaymentGatewaysOverview,
  getPaymentGatewaysHub,
  PLATFORM_ADMIN_GATEWAYS_SCOPE,
  testPaymentGatewayConnection,
} from '@/lib/data/payment-gateways-service';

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
});
