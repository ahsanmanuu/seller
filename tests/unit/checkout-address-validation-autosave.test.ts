import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { NextRequest } from 'next/server';
import { generateStoreJs } from '../../lib/generator/js';
import { generateBuyerToken } from '../../lib/auth/buyer-auth';
import { POST as createOrder } from '../../app/api/orders/route';
import {
  GET as getAddresses,
  POST as saveAddress,
  DELETE as deleteAddress,
} from '../../app/api/buyer/addresses/route';
import { ordersService } from '../../lib/data/orders';
import { deleteBuyerAddress } from '../../lib/data/addresses';

describe('Checkout Signed-In No-Default Address, Mandatory Validation & Auto-Save Address Book Suite', () => {
  const testEmailA = `vitest.addr.a.${Date.now()}@artisancrafts.in`;
  const testEmailB = `vitest.addr.b.${Date.now()}@artisancrafts.in`;
  const createdOrderIds: string[] = [];
  const createdAddressIds: string[] = [];

  afterAll(async () => {
    for (const oid of createdOrderIds) {
      try {
        await ordersService.delete(oid);
      } catch {}
    }
    for (const aid of createdAddressIds) {
      try {
        await deleteBuyerAddress(aid);
      } catch {}
    }
  });

  it('1. checkout.html has no pre-filled city options or pre-selected map location', () => {
    const checkoutHtmlPath = path.join(process.cwd(), 'published', 'artisancrafts', 'checkout.html');
    expect(fs.existsSync(checkoutHtmlPath)).toBe(true);
    const html = fs.readFileSync(checkoutHtmlPath, 'utf8');

    // Address badge hint has unique ID (separate from #pincode-auto-hint)
    expect(html).toContain('id="checkout-address-badge-hint"');
    expect(html).toContain('id="pincode-auto-hint"');

    // #checkout-city starts with only empty prompt and __custom__ option
    const cityMatch = html.match(/<select[^>]*id="checkout-city"[\s\S]*?<\/select>/i);
    expect(cityMatch).not.toBeNull();
    const cityHtml = cityMatch![0];
    expect(cityHtml).not.toContain('value="Jaipur"');
    expect(cityHtml).not.toContain('value="Jodhpur"');
    expect(cityHtml).toContain('value="__custom__"');

    // Map modal does NOT pre-select Jaipur Royal Quarter before user clicks
    expect(html).toContain('id="map-picked-preview"');
    expect(html).toContain('None selected yet');
    expect(html).not.toContain(
      'btn-map-preset p-3 rounded-xl bg-slate-950 border border-emerald-500 bg-emerald-950/20'
    );
  });

  it('2. store.js compiles cleanly, never auto-fills saved address on checkout load/login, and guards null Cart active address', () => {
    const js = generateStoreJs();
    expect(() => new vm.Script(js)).not.toThrow();

    // Never auto-selects saved index 0 on checkout load or user sign-in
    expect(js).not.toContain('selectSavedAddress(0)');
    expect(js).toContain('selectSavedAddress(-1);');
    expect(js).toContain('syncCheckoutRemoteAddresses');
    expect(js).toContain('syncAddressSilently');
    expect(js).toContain('autoSaveAddressToAddressBook');
    expect(js).toContain('validateCheckoutAddress(true)');

    // Rejects server 4xx/5xx order failure cleanly without clearing cart
    expect(js).toContain('if (!orderRes.ok || (resData && resData.success === false))');
    expect(js).toContain('if (orderRejected)');

    // Fallback guard for Cart.getActiveAddress when drawer quick pincode button clicked
    expect(js).toContain('const cur = Cart.getActiveAddress() ||');
    expect(js).toContain('postalCode:');
  });

  it('3. POST /api/orders rejects missing or incomplete shipping addresses with HTTP 400', async () => {
    const tokenA = generateBuyerToken({
      id: 'buyer_test_a',
      email: testEmailA,
      name: 'Aarav Mehta',
      phone: '+91 9876543210',
      storeId: 'artisancrafts',
      createdAt: new Date().toISOString(),
    });
    const reqMissing = new NextRequest('http://localhost:3000/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        customerName: 'Aarav Mehta',
        email: testEmailA,
        total: 149900,
        items: [{ productId: 'prod_1', name: 'Diya', quantity: 1, price: 149900 }],
      }),
    });
    const resMissing = await createOrder(reqMissing);
    expect(resMissing.status).toBe(400);
    const dataMissing = await resMissing.json();
    expect(dataMissing.success).toBe(false);
    expect(dataMissing.missingFields?.street).toBe(true);
    expect(dataMissing.missingFields?.postalCode).toBe(true);

    const reqInvalidPin = new NextRequest('http://localhost:3000/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        customerName: 'Aarav Mehta',
        email: testEmailA,
        phone: '+91 9876543210',
        total: 149900,
        shippingAddress: {
          street: '14 Park Street',
          city: 'Kolkata',
          state: 'West Bengal',
          postalCode: '123',
        },
        items: [{ productId: 'prod_1', name: 'Diya', quantity: 1, price: 149900 }],
      }),
    });
    const resInvalidPin = await createOrder(reqInvalidPin);
    expect(resInvalidPin.status).toBe(400);
    const dataInvalidPin = await resInvalidPin.json();
    expect(dataInvalidPin.success).toBe(false);
    expect(dataInvalidPin.missingFields?.postalCode).toBe(true);
  });

  it('4. POST /api/orders confirms valid order and silently auto-saves address scoped per buyer', async () => {
    const tokenA = generateBuyerToken({
      id: 'buyer_test_a',
      email: testEmailA,
      name: 'Aarav Mehta',
      phone: '+91 9876543210',
      storeId: 'artisancrafts',
      createdAt: new Date().toISOString(),
    });

    const reqValid = new NextRequest('http://localhost:3000/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        customerName: 'Aarav Mehta',
        email: testEmailA,
        phone: '+91 9876543210',
        total: 249900,
        status: 'confirmed',
        paymentStatus: 'paid',
        fulfillmentStatus: 'processing',
        shippingAddress: {
          addressLine1: '14 Park Street, Middleton Row',
          city: 'Kolkata',
          state: 'West Bengal',
          postalCode: '700016',
          country: 'India',
        },
        items: [{ productId: 'prod_non_db_item', name: 'Lotus Urli', quantity: 1, price: 249900 }],
      }),
    });

    const res = await createOrder(reqValid);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data?.shippingAddress?.postalCode).toBe('700016');
    expect(json.savedAddress).toBeTruthy();
    expect(json.savedAddress.customerEmail).toBe(testEmailA);
    expect(json.savedAddress.isDefault).toBe(true);

    if (json.data?.id) createdOrderIds.push(json.data.id);
    if (json.savedAddress?.id) createdAddressIds.push(json.savedAddress.id);

    // Confirm address appears in GET /api/buyer/addresses for buyer A
    const getReqA = new NextRequest(
      `http://localhost:3000/api/buyer/addresses?email=${encodeURIComponent(testEmailA)}`,
      { headers: { Authorization: `Bearer ${tokenA}` } }
    );
    const getResA = await getAddresses(getReqA);
    const getJsonA = await getResA.json();
    expect(getResA.status).toBe(200);
    expect(getJsonA.addresses.length).toBe(1);
    expect(getJsonA.addresses[0].addressLine1).toBe('14 Park Street, Middleton Row');
    expect(getJsonA.addresses[0].postalCode).toBe('700016');
  });

  it('5. Buyer Address API enforces auth, PIN validation, per-user default isolation, and ownership on delete', async () => {
    const guestReq = new NextRequest('http://localhost:3000/api/buyer/addresses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipientName: 'Guest',
        addressLine1: '12 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
      }),
    });
    const guestRes = await saveAddress(guestReq);
    expect(guestRes.status).toBe(401);

    const tokenB = generateBuyerToken({
      id: 'buyer_test_b',
      email: testEmailB,
      name: 'Kavya Nair',
      storeId: 'artisancrafts',
      createdAt: new Date().toISOString(),
    });

    const badPinReq = new NextRequest('http://localhost:3000/api/buyer/addresses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({
        recipientName: 'Kavya Nair',
        addressLine1: '42 Marine Drive',
        city: 'Kochi',
        state: 'Kerala',
        postalCode: '6820',
      }),
    });
    const badPinRes = await saveAddress(badPinReq);
    expect(badPinRes.status).toBe(400);

    // First address for buyer B becomes their independent default without touching buyer A
    const firstBReq = new NextRequest('http://localhost:3000/api/buyer/addresses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({
        recipientName: 'Kavya Nair',
        addressLine1: '42 Marine Drive',
        city: 'Kochi',
        state: 'Kerala',
        postalCode: '682011',
      }),
    });
    const firstBRes = await saveAddress(firstBReq);
    expect(firstBRes.status).toBe(200);
    const firstBJson = await firstBRes.json();
    expect(firstBJson.address.isDefault).toBe(true);
    const addrIdB = firstBJson.address.id;
    createdAddressIds.push(addrIdB);

    // Cross-user delete attempt fails with 403
    const tokenA = generateBuyerToken({
      id: 'buyer_test_a',
      email: testEmailA,
      name: 'Aarav Mehta',
      storeId: 'artisancrafts',
      createdAt: new Date().toISOString(),
    });
    const hijackDelReq = new NextRequest(
      `http://localhost:3000/api/buyer/addresses?id=${encodeURIComponent(addrIdB)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenA}` },
      }
    );
    const hijackDelRes = await deleteAddress(hijackDelReq);
    expect(hijackDelRes.status).toBe(403);
  });
});

