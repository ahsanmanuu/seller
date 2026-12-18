import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { signAdminToken, ADMIN_SESSION_COOKIE } from '../../lib/auth/admin-auth';
import {
  upgradeDashboardMembership,
  renewDashboardMembership,
} from '../../lib/data/kyc-service';
import { getStoreWalletSummary } from '../../lib/data/wallet-service';
import { getAdminTransactions } from '../../lib/data/admin-transactions-service';
import { getEscrowLedger } from '../../lib/data/admin-escrow-service';
import { resolveAdminInvoiceTarget } from '../../lib/data/invoice-service';
import { GET as getAdminInvoice } from '../../app/api/admin/invoice/route';
import { POST as postAdminInvoiceDispatch } from '../../app/api/admin/invoice/dispatch/route';

describe('SuperAdmin Plan Subscription Wallet/Transactions Sync & Invoice Auth Fix', () => {
  it('reflects seller plan subscription and renewal immediately in seller wallet, superadmin transactions, and escrow wallet profit', async () => {
    const storeId = `plan_sync_${Date.now()}`;

    await upgradeDashboardMembership(storeId, 'PRO_MERCHANT', 'MONTHLY');

    const wallet = await getStoreWalletSummary(storeId);
    const planTxn = wallet.transactions.find((t) => t.type === 'PLAN_SUBSCRIPTION');
    expect(planTxn).toBeDefined();
    expect(planTxn!.grossInr).toBe(750);
    expect(planTxn!.title).toContain('Pro Merchant');

    const adminTxns = await getAdminTransactions(30);
    const row = adminTxns.rows.find((r) => r.storeId === storeId && r.entryType === 'PLAN_SUBSCRIPTION');
    expect(row).toBeDefined();
    expect(row!.payment.amountPaise).toBe(75000);
    expect(row!.payment.status).toBe('paid');
    expect(adminTxns.stats.paidPaise).toBeGreaterThanOrEqual(75000);

    const escrowBeforeRenew = await getEscrowLedger(30);
    expect(escrowBeforeRenew.totals.subscriptionRevenuePaise).toBeGreaterThanOrEqual(75000);

    await renewDashboardMembership(storeId, 1);
    const escrowAfterRenew = await getEscrowLedger(30);
    expect(escrowAfterRenew.totals.subscriptionRevenuePaise).toBeGreaterThanOrEqual(150000);
  });

  it('authenticates invoice preview & dispatch via SuperAdmin session cookie without ADMIN_API_TOKEN prompt and supports plan invoices', async () => {
    const storeId = `plan_inv_${Date.now()}`;
    await upgradeDashboardMembership(storeId, 'sovereign_enterprise', 'MONTHLY');
    const wallet = await getStoreWalletSummary(storeId);
    const planTxn = wallet.transactions.find((t) => t.type === 'PLAN_SUBSCRIPTION');
    expect(planTxn).toBeDefined();

    const target = await resolveAdminInvoiceTarget(planTxn!.id);
    expect(target).toBeDefined();
    expect(target.total).toBe(550000);

    const prevToken = process.env.ADMIN_API_TOKEN;
    const prevEnv = process.env.NODE_ENV;
    process.env.ADMIN_API_TOKEN = 'test_server_secret_only';
    (process.env as any).NODE_ENV = 'production';
    try {
      const adminCookie = signAdminToken({ email: 'superadmin@sellerhub.in' });
      const previewReq = new NextRequest(
        `http://localhost:3000/api/admin/invoice?orderId=${encodeURIComponent(planTxn!.id)}`,
        {
          headers: { cookie: `${ADMIN_SESSION_COOKIE}=${adminCookie}` },
        }
      );
      const previewRes = await getAdminInvoice(previewReq);
      expect(previewRes.status).toBe(200);
      const previewData = await previewRes.json();
      expect(previewData.success).toBe(true);
      expect(previewData.invoice.total).toBe(550000);

      const dispatchReq = new NextRequest('http://localhost:3000/api/admin/invoice/dispatch', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: `${ADMIN_SESSION_COOKIE}=${adminCookie}`,
        },
        body: JSON.stringify({ orderId: planTxn!.id, storeId, email: 'seller@example.in' }),
      });
      const dispatchRes = await postAdminInvoiceDispatch(dispatchReq);
      expect(dispatchRes.status).toBe(200);
      const dispatchData = await dispatchRes.json();
      expect(dispatchData.success).toBe(true);
      expect(dispatchData.invoiceNumber).toBeTruthy();
    } finally {
      if (prevToken === undefined) delete process.env.ADMIN_API_TOKEN;
      else process.env.ADMIN_API_TOKEN = prevToken;
      (process.env as any).NODE_ENV = prevEnv;
    }
  });

  it('removes blocking ADMIN_API_TOKEN window.prompt dialog from superadmin_console.html', () => {
    for (const rel of ['stitch-designs/superadmin_console.html', 'public/static/superadmin_console.html']) {
      const html = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');
      expect(html).not.toContain("Enter the ADMIN_API_TOKEN configured on the server:");
      expect(html).toContain('revealAdminSessionGate');
      expect(html).toContain('esc-pl-subscriptions');
      expect(html).toContain('PLAN_SUBSCRIPTION');
    }

    for (const routeRel of [
      'app/api/admin/invoice/route.ts',
      'app/api/admin/catalog/route.ts',
      'app/api/admin/leads/route.ts',
      'app/api/admin/social-media/route.ts',
    ]) {
      const src = fs.readFileSync(path.resolve(process.cwd(), routeRel), 'utf-8');
      expect(src).toContain('requireAdminApiGate');
      expect(src).not.toContain('function adminGate');
    }
  });
});
