import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  getBuyerLogisticsCheckoutQuote,
  updateLogisticsRouting,
} from '@/lib/data/logistics-aggregators-service';

describe('Buyer Checkout Real-Time Seller Logistics Integration', () => {
  it('computes real-time shipping quotes isolated per seller tenant (threshold, flat fee, High-RTO COD shield)', async () => {
    const storeA = `test_log_chk_a_${Date.now()}`;
    const storeB = `test_log_chk_b_${Date.now()}`;

    await updateLogisticsRouting(storeA, {
      freeShippingThreshold: 1500,
      defaultShippingFee: 120,
      blockHighRtoPincodes: true,
    });
    await updateLogisticsRouting(storeB, {
      freeShippingThreshold: 500,
      defaultShippingFee: 40,
      blockHighRtoPincodes: false,
    });

    const quoteABelow = await getBuyerLogisticsCheckoutQuote(storeA, {
      subtotalInr: 800,
      destPincode: '400001',
      weightGrams: 500,
    });
    expect(quoteABelow.freeShippingApplied).toBe(false);
    expect(quoteABelow.freeShippingThresholdInr).toBe(1500);
    expect(quoteABelow.codAllowed).toBe(true);

    const quoteAAbove = await getBuyerLogisticsCheckoutQuote(storeA, {
      subtotalInr: 1600,
      destPincode: '400001',
      weightGrams: 500,
    });
    expect(quoteAAbove.freeShippingApplied).toBe(true);
    expect(quoteAAbove.shippingFeeInr).toBe(0);

    const quoteARto = await getBuyerLogisticsCheckoutQuote(storeA, {
      subtotalInr: 800,
      destPincode: '852101',
      cod: true,
    });
    expect(quoteARto.codAllowed).toBe(false);

    const quoteB = await getBuyerLogisticsCheckoutQuote(storeB, {
      subtotalInr: 800,
      destPincode: '852101',
      cod: true,
    });
    expect(quoteB.freeShippingApplied).toBe(true);
    expect(quoteB.shippingFeeInr).toBe(0);
    expect(quoteB.codAllowed).toBe(true);

    // Clean up ephemeral test tenants
    const jsonPath = path.resolve(process.cwd(), 'data', 'seller-logistics-aggregators.json');
    if (fs.existsSync(jsonPath)) {
      const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      delete parsed[storeA];
      delete parsed[storeB];
      fs.writeFileSync(jsonPath, JSON.stringify(parsed, null, 2), 'utf8');
    }
  });

  it('wires /api/buyer/logistics, commerce.tsx, js.ts, and POST /api/orders without hardcoded +₹150', () => {
    const api = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/logistics/route.ts'), 'utf8');
    expect(api).toContain('getBuyerLogisticsCheckoutQuote');

    const ui = fs.readFileSync(path.resolve(process.cwd(), 'components/registry/definitions/commerce.tsx'), 'utf8');
    expect(ui).toContain('id="checkout-courier-options"');
    expect(ui).toContain('id="checkout-cod-shield-note"');
    expect(ui).not.toContain('+₹150');

    const js = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf8');
    expect(js).toContain("fetch('/api/buyer/logistics?'");
    expect(js).toContain('scheduleLogisticsRefresh');
    expect(js).not.toContain("radio.value === 'delhivery' ? 150 : 0");

    const ordersRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/api/orders/route.ts'), 'utf8');
    expect(ordersRoute).toContain('getBuyerLogisticsCheckoutQuote');
    expect(ordersRoute).toContain("High-RTO Shield");
  });
});
