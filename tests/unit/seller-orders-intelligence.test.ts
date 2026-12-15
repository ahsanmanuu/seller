import { describe, it, expect } from 'vitest';
import { ordersService } from '@/lib/data/orders';
import {
  buildGstInvoicesCsv,
  cancelSellerOrder,
  executeSellerOrderAction,
  getOrdersCalendarSummary,
  getOrdersVelocitySeries,
  querySellerOrders,
} from '@/lib/data/orders-intelligence-service';

describe('Seller Orders Intelligence & Logistics Lifecycle', () => {
  it('isolates orders per store and returns zero orders for fresh stores', async () => {
    const freshStore = `fresh_orders_${Date.now()}`;
    const res = await querySellerOrders(freshStore);
    expect(res.storeId).toBe(freshStore);
    expect(res.orders).toEqual([]);
    expect(res.counts.all).toBe(0);
    expect(res.metrics.totalGmv).toBe(0);
  });

  it('persists courier AWB assignment, status updates, NDR resolution, notes, calendar, velocity, GST CSV, and cancellation', async () => {
    const storeId = `ord_test_${Date.now()}`;
    const created = await ordersService.create({
      storeId,
      customerName: 'Kavya Nair',
      email: 'kavya@test.in',
      phone: '+91 98222 11445',
      total: 3500,
      currency: 'INR',
      status: 'confirmed',
      paymentStatus: 'paid',
      fulfillmentStatus: 'processing',
      shippingAddress: {
        recipientName: 'Kavya Nair',
        addressLine1: '18 Indiranagar 100ft Rd',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
      },
      items: [
        {
          id: 'it_1',
          orderId: 'tmp',
          productId: 'prod_1',
          quantity: 1,
          price: 3500,
          product: { id: 'prod_1', name: 'Handloom Silk Runner', price: 3500, category: 'Textiles' },
        },
      ],
    });

    await executeSellerOrderAction(storeId, 'ASSIGN_COURIER', {
      orderId: created.id,
      carrier: 'Delhivery Surface',
    });
    await executeSellerOrderAction(storeId, 'UPDATE_STATUS', {
      orderId: created.id,
      orderStatus: 'NDR_PENDING',
    });
    await executeSellerOrderAction(storeId, 'RESOLVE_NDR', {
      orderId: created.id,
      ndrResolution: 'REATTEMPT_TOMORROW',
      ndrReason: 'Customer confirmed morning slot',
    });
    await executeSellerOrderAction(storeId, 'ADD_ORDER_NOTE', {
      orderId: created.id,
      noteText: 'Fragile wrap verified',
    });

    const listed = await querySellerOrders(storeId);
    expect(listed.orders.length).toBe(1);
    const ord = listed.orders[0];
    expect(ord.logistics.carrier).toBe('Delhivery Surface');
    expect(ord.logistics.awbNumber.startsWith('DL')).toBe(true);
    expect(ord.orderStatus).toBe('OUT_FOR_DELIVERY');
    expect(ord.notes[0].text).toBe('Fragile wrap verified');

    const cal = await getOrdersCalendarSummary(storeId, new Date().toISOString().slice(0, 7));
    expect(Object.keys(cal.dailySummary).length).toBe(1);

    const vel = await getOrdersVelocitySeries(storeId, { preset: '7d' });
    expect(vel.velocitySeries.length).toBeGreaterThan(0);

    const csv = buildGstInvoicesCsv(listed.orders, 'Kavya Store', '29ABCDE1234F1Z5');
    expect(csv).toContain('29ABCDE1234F1Z5');
    expect(csv).toContain('Delhivery Surface');

    const cancelled = await cancelSellerOrder(storeId, created.id, {
      reason: 'CUSTOMER_REQUEST',
      autoRestock: false,
      refundMode: 'UPI_INSTANT',
    });
    expect(cancelled.success).toBe(true);
    expect(cancelled.order?.orderStatus).toBe('CANCELLED');
  });
});
