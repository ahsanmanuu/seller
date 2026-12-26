import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Seller Wallet Individual & Collective Ledger Receipt Printing', () => {
  it('keeps stitch-designs and public/static seller_wallet.html byte-synced', () => {
    const stitch = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_wallet.html'), 'utf8');
    const pub = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_wallet.html'), 'utf8');
    expect(stitch).toBe(pub);
  });

  it('removes the print-hiding bug on #receipt-modal and uses dedicated #ledger-receipt-print-sheet', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_wallet.html'), 'utf8');
    expect(html).toContain('body.printing-ledger-receipts > *:not(#ledger-receipt-print-sheet)');
    expect(html).toContain('id="ledger-receipt-print-sheet"');
    expect(html).toContain('body:not(.printing-ledger-receipts) #receipt-modal');
    expect(html).not.toMatch(/#account-modal,\s*#receipt-modal\s*\{/);
  });

  it('supports individual 1-click receipt print and collective checkbox selection print', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_wallet.html'), 'utf8');
    expect(html).toContain('printSingleLedgerReceipt(ACTIVE_RECEIPT_TXN_ID)');
    expect(html).toContain('printSelectedReceipts()');
    expect(html).toContain('id="txn-select-all"');
    expect(html).toContain('id="txn-selected-badge"');
    expect(html).toContain('id="btn-print-selected-receipts"');
    expect(html).toContain('toggleTxnSelection');
    expect(html).toContain('toggleAllTxns');
    expect(html).toContain('buildLedgerReceiptCardHtml');
    expect(html).toContain('printLedgerReceipts');
    expect(html).toContain("window.addEventListener('sellerhub:realtime'");
  });
});
