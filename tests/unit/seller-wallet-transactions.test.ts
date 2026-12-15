import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { describe, it, expect } from 'vitest';
import {
  buildWalletCsv,
  buildWalletExcelBuffer,
  buildWalletPdfBuffer,
  deletePayoutAccount,
  getStoreWalletSummary,
  requestWalletPayout,
  savePayoutAccount,
  StoreWalletResponse,
  WalletTransaction,
} from '../../lib/data/wallet-service';
import { ordersService } from '../../lib/data/orders';

describe('Seller Transactions & Wallet Service, Exports & UI', () => {
  it('isolates wallet balances, payout accounts, and transactions strictly per storeId', async () => {
    const uniqueSuffix = Date.now();
    const storeA = `wallet_iso_a_${uniqueSuffix}`;
    const storeB = `wallet_iso_b_${uniqueSuffix}`;

    await ordersService.create({
      storeId: storeA,
      orderNumber: `ORD-WA-${uniqueSuffix}`,
      customerName: 'Aarav Store A',
      email: 'aarav@example.com',
      status: 'confirmed',
      paymentStatus: 'paid',
      fulfillmentStatus: 'delivered',
      total: 4200,
      currency: 'INR',
      items: [],
    });

    const summaryA = await getStoreWalletSummary(storeA);
    const summaryB = await getStoreWalletSummary(storeB);

    expect(summaryA.balances.availableBalanceInr).toBeGreaterThanOrEqual(4200);
    expect(summaryA.transactions.some((t) => t.referenceId.includes(`ORD-WA-${uniqueSuffix}`))).toBe(true);
    expect(summaryB.transactions.some((t) => t.referenceId.includes(`ORD-WA-${uniqueSuffix}`))).toBe(false);
    expect(summaryB.balances.availableBalanceInr).toBe(0);
  });

  it('enforces idempotent payout requests and rejects overdrafts', async () => {
    const storeId = `wallet_pay_${Date.now()}`;
    await ordersService.create({
      storeId,
      orderNumber: `ORD-PAY-${Date.now()}`,
      customerName: 'Payout Tester',
      email: 'payout@example.com',
      status: 'confirmed',
      paymentStatus: 'paid',
      fulfillmentStatus: 'delivered',
      total: 3000,
      currency: 'INR',
      items: [],
    });

    const acc = savePayoutAccount(storeId, {
      type: 'UPI',
      upiId: 'merchant@okicici',
      makeDefault: true,
    });
    expect(acc.isDefault).toBe(true);

    const idemKey = `idem_${Date.now()}`;
    const first = await requestWalletPayout(storeId, {
      amountInr: 1200,
      accountId: acc.id,
      idempotencyKey: idemKey,
    });
    expect(first.duplicate).toBe(false);
    expect(first.payout.amountInr).toBe(1200);

    // Retry with same idempotencyKey must not double-withdraw
    const second = await requestWalletPayout(storeId, {
      amountInr: 1200,
      accountId: acc.id,
      idempotencyKey: idemKey,
    });
    expect(second.duplicate).toBe(true);
    expect(second.payout.id).toBe(first.payout.id);

    const after = await getStoreWalletSummary(storeId);
    expect(after.balances.availableBalanceInr).toBe(1800);

    // Overdraft rejected
    await expect(
      requestWalletPayout(storeId, { amountInr: 5000, accountId: acc.id })
    ).rejects.toThrow(/Insufficient available balance/i);

    const remaining = deletePayoutAccount(storeId, acc.id);
    expect(remaining.some((a) => a.id === acc.id)).toBe(false);
  });

  it('builds valid Excel (.xlsx), PDF (.pdf), and formula-safe CSV exports', () => {
    const sampleTxn: WalletTransaction = {
      id: 'txn_1',
      referenceId: 'ORD-1001',
      storeId: 'artisancrafts',
      type: 'ORDER_CREDIT',
      direction: 'CREDIT',
      status: 'SETTLED',
      title: 'Order Payment (#1001)',
      subtitle: 'Settled to Wallet',
      customerOrBank: '=CMD("bad") Buyer',
      paymentMethod: 'Bharat UPI',
      grossInr: 2500,
      feeInr: 0,
      taxInr: 0,
      netInr: 2500,
      createdAt: '2026-12-10T10:00:00.000Z',
    };

    const mockSummary: StoreWalletResponse = {
      storeId: 'artisancrafts',
      storeName: 'Artisan Crafts',
      balances: {
        availableBalanceInr: 2500,
        pendingClearanceInr: 0,
        totalGrossSalesInr: 2500,
        totalSettledCreditsInr: 2500,
        totalWithdrawnInr: 0,
        totalRefundsInr: 0,
        totalFeesInr: 0,
        platformCommissionRate: 0,
        settledOrdersCount: 1,
        pendingOrdersCount: 0,
      },
      transactions: [sampleTxn],
      payoutAccounts: [],
      payouts: [],
      payoutSettings: { cadence: 'DAILY_T1', minPayoutInr: 500, autoPayoutEnabled: true },
      monthlyCashflow: [],
      lastSyncedAt: '2026-12-10T10:05:00.000Z',
    };

    // Real XLSX check via AdmZip
    const xlsxBuf = buildWalletExcelBuffer(mockSummary);
    const zip = new AdmZip(xlsxBuf);
    const entryNames = zip.getEntries().map((e) => e.entryName);
    expect(entryNames).toContain('xl/workbook.xml');
    expect(entryNames).toContain('xl/worksheets/sheet1.xml');
    expect(entryNames).toContain('xl/worksheets/sheet2.xml');
    const sheet1 = zip.readAsText('xl/worksheets/sheet1.xml');
    expect(sheet1).toContain('ORD-1001');

    // Real PDF check
    const pdfBuf = buildWalletPdfBuffer(mockSummary);
    const pdfText = pdfBuf.toString('utf-8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);
    expect(pdfText).toContain('ORD-1001');

    // Formula-safe CSV check
    const csv = buildWalletCsv([sampleTxn]);
    expect(csv).toContain(`"'=CMD(""bad"") Buyer"`);
  });

  it('wires /seller/wallet sidebar links and print/pdf/excel controls cleanly', () => {
    const walletHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_wallet.html'),
      'utf-8'
    );
    const dashboardHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_dashboard.html'),
      'utf-8'
    );
    const platformThemeJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'platform_theme.js'),
      'utf-8'
    );

    expect(walletHtml).toContain("exportWallet('pdf')");
    expect(walletHtml).toContain("exportWallet('xlsx')");
    expect(walletHtml).toContain('printWalletStatement()');
    expect(walletHtml).toContain('@media print');
    expect(walletHtml).toContain('/api/seller/wallet');

    expect(dashboardHtml).toContain('href="/seller/wallet"');
    expect(platformThemeJs).toContain('href="/seller/wallet"');
    expect(platformThemeJs).toContain("'/seller/wallet'");
  });
});
