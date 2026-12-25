import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { evaluateCodEligibility } from '@/lib/data/logistics-aggregators-service';

describe('Multi-Tenant Logistics COD Options', () => {
  it('enforces master toggle, min/max order bounds, blocked/allowed PINs, and High-RTO shield', () => {
    // Master toggle off
    const off = evaluateCodEligibility({ codEnabled: false }, { subtotalInr: 1500, destPincode: '400001' });
    expect(off.codAllowed).toBe(false);
    expect(off.codBlockReason).toContain('disabled by this store');

    // Allowlist check
    const allowFail = evaluateCodEligibility(
      { codEnabled: true, codAllowedPincodes: '400001, 560' },
      { subtotalInr: 1500, destPincode: '110001' }
    );
    expect(allowFail.codAllowed).toBe(false);
    const allowPass = evaluateCodEligibility(
      { codEnabled: true, codAllowedPincodes: '400001, 560' },
      { subtotalInr: 1500, destPincode: '560034' }
    );
    expect(allowPass.codAllowed).toBe(true);

    // Blocklist check
    const blk = evaluateCodEligibility(
      { codEnabled: true, codBlockedPincodes: '190001, 854' },
      { subtotalInr: 1500, destPincode: '854301' }
    );
    expect(blk.codAllowed).toBe(false);
    expect(blk.codBlockReason).toContain('854301');

    // Min/max order bounds
    const belowMin = evaluateCodEligibility(
      { codEnabled: true, codMinOrderInr: 500, codMaxOrderInr: 10000 },
      { subtotalInr: 300, destPincode: '400001' }
    );
    expect(belowMin.codAllowed).toBe(false);
    expect(belowMin.codBlockReason).toContain('minimum order');

    const aboveMax = evaluateCodEligibility(
      { codEnabled: true, codMinOrderInr: 500, codMaxOrderInr: 10000 },
      { subtotalInr: 15000, destPincode: '400001' }
    );
    expect(aboveMax.codAllowed).toBe(false);
    expect(aboveMax.codBlockReason).toContain('capped at');
  });

  it('computes COD handling fee, waive threshold, and partial prepaid advance accurately', () => {
    const withFee = evaluateCodEligibility(
      { codEnabled: true, codFeeInr: 49, codFeeWaiveThreshold: 2000, codPartialAdvancePercent: 20 },
      { subtotalInr: 1000, destPincode: '400001' }
    );
    expect(withFee.codAllowed).toBe(true);
    expect(withFee.codFeeInr).toBe(49);
    expect(withFee.codFeeWaived).toBe(false);
    // 20% of (1000 + 49) = 209.80
    expect(withFee.codAdvanceAmountInr).toBe(209.8);
    expect(withFee.codBalanceOnDeliveryInr).toBe(839.2);

    const waived = evaluateCodEligibility(
      { codEnabled: true, codFeeInr: 49, codFeeWaiveThreshold: 2000, codPartialAdvancePercent: 0 },
      { subtotalInr: 2500, destPincode: '400001' }
    );
    expect(waived.codFeeInr).toBe(0);
    expect(waived.codFeeWaived).toBe(true);
    expect(waived.codAdvanceAmountInr).toBe(0);
  });

  it('keeps seller_settings_hub.js synced with stitch-designs and includes all COD controls', () => {
    const pub = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_settings_hub.js'), 'utf8');
    const st = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_settings_hub.js'), 'utf8');
    expect(pub).toBe(st);
    expect(pub).toContain('set-log-cod-enabled');
    expect(pub).toContain('set-log-cod-fee');
    expect(pub).toContain('set-log-cod-waive');
    expect(pub).toContain('set-log-cod-min');
    expect(pub).toContain('set-log-cod-max');
    expect(pub).toContain('set-log-cod-advance-pct');
    expect(pub).toContain('set-log-cod-blocked-pins');
    expect(pub).toContain('set-log-cod-allowed-pins');
    expect(pub).toContain('logisticsPost({');
  });

  it('ships idempotent migration 035_logistics_cod_options.sql and server-side enforcement', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/035_logistics_cod_options.sql'),
      'utf8'
    );
    expect(sql).toContain('cod_enabled');
    expect(sql).toContain('cod_fee_inr');
    expect(sql).toContain('cod_fee_waive_threshold');
    expect(sql).toContain('cod_min_order_inr');
    expect(sql).toContain('cod_max_order_inr');
    expect(sql).toContain('cod_partial_advance_percent');
    expect(sql).toContain('cod_blocked_pincodes');
    expect(sql).toContain('cod_allowed_pincodes');

    const ordersRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/orders/route.ts'), 'utf8');
    expect(ordersRoute).toContain('liveQuote.codBlockReason');
    expect(ordersRoute).toContain('liveQuote.codFeeInr');

    const svc = fs.readFileSync(path.resolve(process.cwd(), 'lib/data/logistics-aggregators-service.ts'), 'utf8');
    expect(svc).toContain("syncAppStateRecordSilently('logistics_cod_options'");
  });
});
