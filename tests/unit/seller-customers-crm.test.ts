import { describe, it, expect } from 'vitest';
import {
  addManualCustomer,
  buildCustomersCsv,
  executeCustomerCrmAction,
  getStoreCustomersTelemetry,
} from '@/lib/data/customers-service';

describe('Seller CRM Customers Service & Multi-Tenant Isolation', () => {
  it('returns zero customers for an isolated fresh store without leaking artisancrafts data', async () => {
    const freshStore = `fresh_crm_${Date.now()}`;
    const res = await getStoreCustomersTelemetry(freshStore);
    expect(res.storeId).toBe(freshStore);
    expect(res.customers).toEqual([]);
    expect(res.summary.totalCustomers).toBe(0);
    expect(res.summary.totalRevenueInr).toBe(0);
  });

  it('persists manual customers, notes, tags, tier overrides, wallet credits, COD blocks, and CSV export', async () => {
    const storeId = `crm_test_${Date.now()}`;
    const created = await addManualCustomer(storeId, {
      name: 'Rohan Kapoor',
      email: 'rohan.kapoor@test.in',
      phone: '+91 98111 22334',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411001',
      addressLine1: 'Flat 12B, Koregaon Park',
      note: 'Interested in bulk corporate gifting',
    });
    expect(created.success).toBe(true);

    await executeCustomerCrmAction(storeId, 'UPDATE_CUSTOMER_TAGS', {
      customerId: created.customerId,
      tag: 'VIP',
    });
    await executeCustomerCrmAction(storeId, 'UPDATE_LOYALTY_TIER', {
      customerId: created.customerId,
      loyaltyTier: 'GOLD',
    });
    await executeCustomerCrmAction(storeId, 'ADJUST_WALLET_CREDIT', {
      customerId: created.customerId,
      creditDelta: 500,
    });
    await executeCustomerCrmAction(storeId, 'BLOCK_CUSTOMER', {
      customerId: created.customerId,
    });
    await executeCustomerCrmAction(storeId, 'ADD_CUSTOMER_NOTE', {
      customerId: created.customerId,
      noteText: 'Prefers evening delivery after 6 PM',
    });

    const telemetry = await getStoreCustomersTelemetry(storeId);
    expect(telemetry.customers.length).toBe(1);
    const cust = telemetry.customers[0];
    expect(cust.name).toBe('Rohan Kapoor');
    expect(cust.loyaltyTier).toBe('GOLD');
    expect(cust.walletCreditBalance).toBe(500);
    expect(cust.codBlocked).toBe(true);
    expect(cust.isSuspicious).toBe(true);
    expect(cust.tags).toContain('VIP');
    expect(cust.notes.length).toBe(2);
    expect(cust.notes[0].text).toBe('Prefers evening delivery after 6 PM');
    expect(cust.incompleteAddressFlag).toBe(false);

    const csv = buildCustomersCsv(telemetry.customers);
    expect(csv).toContain('Rohan Kapoor');
    expect(csv).toContain('GOLD');
    expect(csv).toContain('VIP');
  });
});
