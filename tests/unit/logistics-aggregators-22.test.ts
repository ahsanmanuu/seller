import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  AGGREGATOR_SPECS,
  encryptLogisticsSecret,
  decryptLogisticsSecret,
} from '@/lib/data/logistics-aggregator-catalog';

describe('22-Partner India Logistics Aggregator Hub (Sandbox/Prod + Encrypted Creds)', () => {
  it('includes all 8 newly researched aggregators alongside all 14 existing partners', () => {
    const ids = Object.keys(AGGREGATOR_SPECS);
    expect(ids.length).toBe(22);
    for (const id of ['eshipz', 'clickpost', 'shipmozo', 'shyplite', 'rapidshyp', 'shipyaari', 'vamaship', 'bigship']) {
      const spec = AGGREGATOR_SPECS[id];
      expect(spec, `${id} spec missing`).toBeTruthy();
      expect(spec.sandboxBaseUrl).toMatch(/^https:\/\//);
      expect(spec.productionBaseUrl).toMatch(/^https:\/\//);
      expect(spec.requiredFields.length).toBeGreaterThan(0);
    }
  });

  it('round-trips AES-256-GCM encrypted credentials cleanly', () => {
    const secret = 'rzp_live_or_shiprocket_secret_987654';
    const enc = encryptLogisticsSecret(secret);
    expect(enc).toBeTruthy();
    expect(enc).not.toContain(secret);
    expect(enc?.startsWith('v1:')).toBe(true);
    expect(decryptLogisticsSecret(enc)).toBe(secret);
  });

  it('strips encryptedCredentials before returning aggregator data to client and supports pull_env', () => {
    const svc = fs.readFileSync(
      path.resolve(process.cwd(), 'lib/data/logistics-aggregators-service.ts'),
      'utf8'
    );
    expect(svc).toContain('function sanitizeAggregatorForClient');
    expect(svc).toContain('export async function pullAggregatorEnvIntoStore');
    expect(svc).toContain('encrypted_credentials:');

    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/033_logistics_aggregator_envs_and_creds.sql'),
      'utf8'
    );
    expect(sql).toContain('sandbox_base_url');
    expect(sql).toContain('production_base_url');
    expect(sql).toContain('encrypted_credentials');
    expect(sql).toContain('is_custom');
    expect(sql).toContain('is_deleted');
  });

  it('supports full tenant-isolated Add, Edit/Update, Test, Delete, and Restore CRUD', async () => {
    const svcMod = await import('@/lib/data/logistics-aggregators-service');
    const storeId = `test_log_crud_${Date.now()}`;

    const initial = await svcMod.getLogisticsAggregatorHub(storeId);
    expect(initial.aggregators.length).toBe(22);

    const added = await svcMod.addCustomLogisticsAggregator(storeId, {
      name: 'Bharat Speed Logistics',
      shortCode: 'BSL',
      category: 'COURIER',
      protocol: 'REST_API',
      environment: 'PRODUCTION',
      avgSlaDays: 1.7,
      baseRateInr: 44,
      sandboxBaseUrl: 'https://sandbox.bharatspeed.example/api',
      productionBaseUrl: 'https://api.bharatspeed.example/api',
      apiKey: 'bsl_live_secret_token_123456',
    });
    expect(added.isCustom).toBe(true);
    expect(added.connectionStatus).toBe('CONNECTED');
    expect((added as any).encryptedCredentials).toBeUndefined();
    expect(added.apiKeyMasked).toContain('•');

    const updated = await svcMod.updateLogisticsAggregatorMeta(storeId, {
      aggregatorId: added.id,
      name: 'Bharat Speed Air',
      baseRateInr: 59,
    });
    expect(updated.name).toBe('Bharat Speed Air');
    expect(updated.baseRateInr).toBe(59);

    const afterAdd = await svcMod.getLogisticsAggregatorHub(storeId);
    expect(afterAdd.aggregators.length).toBe(23);

    await svcMod.deleteLogisticsAggregator(storeId, added.id);
    const afterDelCustom = await svcMod.getLogisticsAggregatorHub(storeId);
    expect(afterDelCustom.aggregators.length).toBe(22);

    await svcMod.deleteLogisticsAggregator(storeId, 'bigship');
    const afterDelBuiltin = await svcMod.getLogisticsAggregatorHub(storeId);
    expect(afterDelBuiltin.aggregators.length).toBe(21);
    expect(afterDelBuiltin.kpis.deletedCount).toBe(1);

    const restored = await svcMod.restoreDefaultLogisticsAggregators(storeId);
    expect(restored.aggregators.length).toBe(22);
    expect(restored.kpis.deletedCount).toBe(0);

    // Clean up ephemeral test store from local JSON cache
    const jsonPath = path.resolve(process.cwd(), 'data', 'seller-logistics-aggregators.json');
    if (fs.existsSync(jsonPath)) {
      const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      delete parsed[storeId];
      fs.writeFileSync(jsonPath, JSON.stringify(parsed, null, 2), 'utf8');
    }
  });
});
