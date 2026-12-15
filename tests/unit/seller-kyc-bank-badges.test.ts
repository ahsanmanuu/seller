import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');

describe('Seller KYC & bank/wallet status badges', () => {
  const kycHtml = read('stitch-designs/seller_kyc.html');
  const walletHtml = read('stitch-designs/seller_wallet.html');

  it('KYC page header has KYC status badge and bank account status badge with live semantics', () => {
    expect(kycHtml).toContain('id="kyc-status-badge"');
    expect(kycHtml).toContain('class="bank-account-status-badge');
    // header pill + bank section both carry the bank badge class
    expect(kycHtml.match(/bank-account-status-badge/g)?.length).toBeGreaterThanOrEqual(3);
    expect(kycHtml).toContain('aria-live="polite"');
  });

  it('KYC page renders bank badge from existing k.bank data inside renderKycDashboard (driven by silent sync)', () => {
    expect(kycHtml).toContain("querySelectorAll('.bank-account-status-badge')");
    expect(kycHtml).toContain('Bank Account: Verified');
    expect(kycHtml).toContain('Bank Account: Pending Verification');
    expect(kycHtml).toContain('Bank Account: Not Added');
    expect(kycHtml).toContain('k.bank.accountNumberMasked');
    // existing silent sync flow untouched
    expect(kycHtml).toContain("fetch(`/api/seller/kyc");
    expect(kycHtml).toContain('loadKycData(true)');
  });

  it('Wallet page header has KYC and payout account badges', () => {
    expect(walletHtml).toContain('id="wallet-kyc-badge"');
    expect(walletHtml).toContain('id="wallet-account-badge"');
  });

  it('Wallet account badge derives from existing payoutAccounts verified/isDefault in renderWalletDashboard', () => {
    expect(walletHtml).toContain('renderWalletAccountBadge()');
    expect(walletHtml).toContain('a.isDefault');
    expect(walletHtml).toContain('Payout Account: Verified');
    expect(walletHtml).toContain('Payout Account: Pending Verification');
    expect(walletHtml).toContain('Payout Account: Not Added');
    expect(walletHtml).toContain('def.accountNumberMasked');
    // existing wallet ledger flow untouched
    expect(walletHtml).toContain("fetch(`/api/seller/wallet");
    expect(walletHtml).toContain('loadWalletData(true)');
  });

  it('badges sit on the right side in distinct solid style, not the glass pill row', () => {
    const distinct = 'rounded-xl border-2 px-3 py-2';
    expect(kycHtml).toContain(`id="kyc-status-badge" aria-live="polite" class="inline-flex items-center gap-1.5 ${distinct}`);
    expect(kycHtml).toContain(`bank-account-status-badge inline-flex items-center gap-1.5 ${distinct}`);
    expect(walletHtml).toContain(`id="wallet-kyc-badge" aria-live="polite" class="inline-flex items-center gap-1.5 ${distinct}`);
    expect(walletHtml).toContain(`id="wallet-account-badge" aria-live="polite" class="inline-flex items-center gap-1.5 ${distinct}`);
    // JS-rendered states keep the distinct style after sync re-renders
    expect(kycHtml).toContain(`shadow-md bg-emerald-500 border-emerald-300 text-white`);
    expect(walletHtml).toContain(`shadow-md bg-emerald-500 border-emerald-300 text-white`);
    // badges are no longer inside the left pill row markup next to the store pill
    expect(kycHtml.indexOf('id="kyc-status-badge"')).toBeGreaterThan(kycHtml.indexOf('id="kyc-store-pill"'));
    expect(walletHtml.indexOf('id="wallet-kyc-badge"')).toBeGreaterThan(walletHtml.indexOf('id="wallet-store-pill"'));
  });

  it('Wallet KYC badge reads the existing KYC endpoint additively with an in-flight guard', () => {
    expect(walletHtml).toContain('loadWalletKycBadge');
    expect(walletHtml).toContain('walletKycBadgeInflight');
    expect(walletHtml).toContain("fetch(`/api/seller/kyc");
    expect(walletHtml).toContain('renderWalletKycBadge(data.kyc)');
    // badge refresh piggybacks on the existing wallet sync entry point
    expect(walletHtml).toContain('loadWalletKycBadge();\n    }');
  });
});
