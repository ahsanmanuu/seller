import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Buyer Final Order Real-Time Payment Gateway Pipeline', () => {
  it('swaps checkout layout to Order Summary on LEFT and Delivery/Payment on RIGHT without dummy card inputs', () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'components/registry/definitions/commerce.tsx'),
      'utf8'
    );
    expect(src).toContain('LEFT Column: Order Summary');
    expect(src).toContain('RIGHT Column: Delivery Address, Courier & Real-Time Seller Payment Details');
    expect(src).not.toContain('4000 1234 5678 9010');
    expect(src).not.toContain('artisancrafts@upi');
    expect(src).toContain('id="checkout-payment-pipeline-modal"');
    expect(src).toContain('Sellerz');
    expect(src).toContain('id="confirmed-store-name"');
  });

  it('wires storefront checkout JS to /api/buyer/payments pipeline modal instead of blind paid flag', () => {
    const js = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf8');
    expect(js).toContain("fetch('/api/buyer/payments'");
    expect(js).toContain('openPaymentPipelineModal');
    expect(js).toContain('ensurePaymentPipelineModal');
    expect(js).toContain("redirectTarget: '_modal'");
    expect(js).not.toContain("if (tx.checkoutUrl) { window.open(tx.checkoutUrl");
    expect(js).toContain("sellerhub:realtime");
    expect(js).toContain("modal.style.display = 'flex';");
    expect(js).toContain("modal.style.backdropFilter = 'blur(14px)';");
    expect(js).toContain("verifiedPaymentTx.status === 'PAID' ? 'paid' : 'pending'");
    expect(js).toContain("getElementById('confirmed-store-name')");

    const css = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/css.ts'), 'utf8');
    expect(css).toContain('#checkout-payment-pipeline-modal.hidden');
    expect(css).toContain('backdrop-filter: blur(14px) !important;');

    const pubRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/published/[...slug]/route.ts'), 'utf8');
    expect(pubRoute).toContain('sellerhub-pay-modal-overlay-fix');
    expect(pubRoute).toContain('sellerhub-pay-modal-portal-fix');

    const mw = fs.readFileSync(path.resolve(process.cwd(), 'middleware.ts'), 'utf8');
    expect(mw).toContain("'/api/buyer/payments'");
  });

  it('verifies paymentTransactionId server-side in POST /api/orders before marking paid', () => {
    const route = fs.readFileSync(path.resolve(process.cwd(), 'app/api/orders/route.ts'), 'utf8');
    expect(route).toContain('getBuyerPaymentTransaction');
    expect(route).toContain("paymentStatus = 'paid';");
    expect(route).toContain("paymentStatus = 'pending';");
  });

  it('includes buyer_payment_transactions table, RLS, unique UTR index, and realtime publication', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/032_buyer_payment_transactions.sql'),
      'utf8'
    );
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS public.buyer_payment_transactions');
    expect(sql).toContain('idx_buyer_pay_tx_utr_unique');
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('buyer_payment_transactions');

    const rt = fs.readFileSync(path.resolve(process.cwd(), 'app/api/realtime/events/route.ts'), 'utf8');
    expect(rt).toContain("'buyer_payment_transactions'");
  });

  it('uses isolated SELLER_TO_BUYER decrypted gateway credentials in payment-gateways-service', () => {
    const svc = fs.readFileSync(
      path.resolve(process.cwd(), 'lib/data/payment-gateways-service.ts'),
      'utf8'
    );
    expect(svc).toContain('export async function getDecryptedSellerGatewayCredentials');
    expect(svc).toContain('resolveSellerStoreGatewayScope(rawStoreId');
    expect(svc).toContain('6000');
    expect(svc).toContain('skipCloudSeed: !hydratedOk');
  });

  it('checks Bearer and cookie tokens independently, falls back to same-tenant direct_upi, and syncs checkout tabs', () => {
    const route = fs.readFileSync(
      path.resolve(process.cwd(), 'app/api/buyer/payments/route.ts'),
      'utf8'
    );
    expect(route).toContain('(bearerToken ? verifyBuyerToken(bearerToken) : null) || (cookieToken ? verifyBuyerToken(cookieToken) : null)');

    const paySvc = fs.readFileSync(
      path.resolve(process.cwd(), 'lib/data/buyer-payment-service.ts'),
      'utf8'
    );
    expect(paySvc).toContain("getDecryptedSellerGatewayCredentials(storeId, 'direct_upi')");

    const js = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf8');
    expect(js).toContain('function pickBestGatewayForTab');
    expect(js).toContain('function syncActiveCheckoutGatewayMeta');
    expect(js).toContain('pay-pipe-copy-vpa');
    expect(js).toContain('pay-pipe-qr-fallback');
    expect(js).toContain("tbl === 'payment_gateways' || tbl === 'sync_app_state'");

    const rt = fs.readFileSync(path.resolve(process.cwd(), 'app/api/realtime/events/route.ts'), 'utf8');
    expect(rt).toContain("'payment_gateways'");
    expect(rt).toContain("'sync_app_state'");
  });

  it('prevents cachedCheckoutProducts TDZ crash and self-heals already-published store.js bundles', () => {
    const js = fs.readFileSync(path.resolve(process.cwd(), 'lib/generator/js.ts'), 'utf8');
    const declPos = js.indexOf('var cachedCheckoutProducts = [];');
    const callPos = js.indexOf('renderCheckoutTotals();');
    expect(declPos).toBeGreaterThan(-1);
    expect(declPos).toBeLessThan(callPos);
    expect(js).not.toContain('let cachedCheckoutProducts = [];');
    expect(js).toContain('function resolveCheckoutItemMeta(item)');
    expect(js).toContain('function formatCheckoutInr(val)');

    const pubRoute = fs.readFileSync(path.resolve(process.cwd(), 'app/published/[...slug]/route.ts'), 'utf8');
    expect(pubRoute).toContain("replaceAll('let cachedCheckoutProducts = [];', 'var cachedCheckoutProducts = [];')");
  });
});
