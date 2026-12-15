import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { describe, it, expect } from 'vitest';
import {
  addStoreLocation,
  buildKycCsv,
  buildKycExcelBuffer,
  buildKycPdfBuffer,
  getStoreKyc,
  isValidIfsc,
  isValidPan,
  adminVerifyBankSettings,
  getBuyerStoreKycTrustBadge,
  getDashboardMembershipSummary,
  recordKycDocumentUpload,
  removeStoreLocation,
  renewDashboardMembership,
  reviewKyc,
  saveKycBankSettings,
  saveKycOwnerInfo,
  submitKycForVerification,
  updateStoreLocation,
  updateStoreMembership,
  upgradeDashboardMembership,
  writeKycToPublishedDir,
} from '../../lib/data/kyc-service';
import { getStoreWalletSummary } from '../../lib/data/wallet-service';

describe('Seller KYC, Bank Settlement, Lossless Uploads, Locations & Membership', () => {
  it('validates PAN and IFSC formats and isolates KYC records per storeId', async () => {
    expect(isValidPan('ABCDE1234F')).toBe(true);
    expect(isValidPan('BAD123')).toBe(false);
    expect(isValidIfsc('HDFC0001234')).toBe(true);
    expect(isValidIfsc('INVALID')).toBe(false);

    const ts = Date.now();
    const storeA = `kyc_iso_a_${ts}`;
    const storeB = `kyc_iso_b_${ts}`;

    await saveKycOwnerInfo(storeA, {
      fullName: 'Rohan Sharma',
      email: 'rohan@storea.in',
      phone: '+91 9876543210',
      panNumber: 'ABCDE1234F',
    });

    const kycA = await getStoreKyc(storeA);
    const kycB = await getStoreKyc(storeB);

    expect(kycA.owner.fullName).toBe('Rohan Sharma');
    expect(kycA.owner.panNumber).toBe('ABCDE1234F');
    expect(kycB.owner.panNumber).toBe('');
  });

  it('saves verified bank settings and silently syncs payout destination to wallet-service', async () => {
    const storeId = `kyc_bank_${Date.now()}`;
    const updated = await saveKycBankSettings(storeId, {
      accountHolderName: 'Varanasi Crafts Pvt Ltd',
      bankName: 'HDFC Bank',
      accountNumber: '50200012345678',
      ifscCode: 'HDFC0001234',
      accountType: 'CURRENT',
      upiId: 'varanasi@okhdfcbank',
      settlementCycle: 'DAILY_T1',
      autoSettlementEnabled: true,
    });

    expect(updated.bank.verified).toBe(true);
    expect(updated.bank.accountNumberMasked).toContain('5678');

    const wallet = await getStoreWalletSummary(storeId);
    expect(
      wallet.payoutAccounts.some(
        (a) => a.type === 'BANK' && a.ifsc === 'HDFC0001234' && a.isDefault
      )
    ).toBe(true);
  });

  it('persists lossless document compression metadata, store locations, and membership expiry', async () => {
    const storeId = `kyc_full_${Date.now()}`;
    await recordKycDocumentUpload(storeId, {
      docType: 'OWNER_PHOTO',
      url: `/uploads/${storeId}/logos/owner.webp`,
      fileName: 'owner.webp',
      mimeType: 'image/webp',
      originalSizeKb: 420,
      compressedSizeKb: 110,
      savedPercent: 73.8,
      lossless: true,
    });

    const withLoc = await addStoreLocation(storeId, {
      label: 'Jaipur Warehouse',
      type: 'WAREHOUSE',
      addressLine1: 'MI Road 42',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
    });
    expect(withLoc.locations.some((l) => l.label === 'Jaipur Warehouse')).toBe(true);

    const addedLoc = withLoc.locations.find((l) => l.label === 'Jaipur Warehouse');
    if (addedLoc) {
      const afterRemove = await removeStoreLocation(storeId, addedLoc.id);
      expect(afterRemove.locations.some((l) => l.id === addedLoc.id)).toBe(false);
    }

    const withMembership = await updateStoreMembership(storeId, {
      planType: 'PRO_MERCHANT',
      billingCycle: 'ANNUAL',
      durationMonths: 12,
      renewNow: true,
    });
    expect(withMembership.membership.planType).toBe('PRO_MERCHANT');
    expect(withMembership.membership.durationMonths).toBe(12);
    expect(withMembership.membership.daysRemaining).toBeGreaterThanOrEqual(364);
  });

  it('generates valid Excel (.xlsx), PDF (.pdf), and formula-safe CSV exports for KYC dossier', async () => {
    const storeId = `kyc_exp_${Date.now()}`;
    await saveKycOwnerInfo(storeId, {
      fullName: '=CMD("bad") Owner',
      email: 'owner@test.in',
      phone: '9876543210',
      panNumber: 'ABCDE1234F',
    });
    const record = await getStoreKyc(storeId);

    const xlsxBuf = buildKycExcelBuffer(record);
    const zip = new AdmZip(xlsxBuf);
    const entries = zip.getEntries().map((e) => e.entryName);
    expect(entries).toContain('xl/workbook.xml');
    expect(entries).toContain('xl/worksheets/sheet1.xml');
    expect(entries).toContain('xl/worksheets/sheet2.xml');

    const pdfBuf = buildKycPdfBuffer(record);
    const pdfText = pdfBuf.toString('utf-8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);

    const csv = buildKycCsv(record);
    expect(csv).toContain(`"'=CMD(""bad"") Owner"`);
  });

  it('wires /seller/kyc sidebar links, lossless compression, and print/pdf/excel controls', () => {
    const kycHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_kyc.html'),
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

    expect(kycHtml).toContain('compressImageLosslessClient');
    expect(kycHtml).toContain('/api/seller/kyc/upload');
    expect(kycHtml).toContain("exportKyc('pdf')");
    expect(kycHtml).toContain("exportKyc('xlsx')");
    expect(kycHtml).toContain('@media print');

    expect(dashboardHtml).toContain('href="/seller/kyc"');
    expect(platformThemeJs).toContain('href="/seller/kyc"');
    expect(platformThemeJs).toContain("'/seller/kyc'");
  });

  it('requires uploaded KYC document before submission and maps Bank & KYC across Builder, Buyer, and Admin', async () => {
    const storeId = `kyc_guard_${Date.now()}`;

    await expect(submitKycForVerification(storeId)).rejects.toThrow(/mandatory KYC documents/i);

    await expect(
      saveKycBankSettings(storeId, { accountHolderName: 'Test Owner', accountNumber: '123', ifscCode: 'BAD' })
    ).rejects.toThrow();

    await saveKycBankSettings(storeId, {
      accountHolderName: 'Guard Test Pvt Ltd',
      bankName: 'ICICI Bank',
      accountNumber: '00040511223344',
      ifscCode: 'ICIC0000004',
    });

    await recordKycDocumentUpload(storeId, {
      docType: 'PAN_CARD',
      url: `/uploads/${storeId}/banners/pan.webp`,
      fileName: 'pan.webp',
      mimeType: 'image/webp',
      originalSizeKb: 200,
      compressedSizeKb: 80,
      savedPercent: 60,
      lossless: true,
    });
    await recordKycDocumentUpload(storeId, {
      docType: 'AADHAAR_FRONT',
      url: `/uploads/${storeId}/banners/aadhaar_front.webp`,
      fileName: 'aadhaar_front.webp',
      mimeType: 'image/webp',
      originalSizeKb: 210,
      compressedSizeKb: 82,
      savedPercent: 61,
      lossless: true,
    });
    await recordKycDocumentUpload(storeId, {
      docType: 'AADHAAR_BACK',
      url: `/uploads/${storeId}/banners/aadhaar_back.webp`,
      fileName: 'aadhaar_back.webp',
      mimeType: 'image/webp',
      originalSizeKb: 210,
      compressedSizeKb: 82,
      savedPercent: 61,
      lossless: true,
    });

    // Still fails if Cancelled Cheque is missing
    await expect(submitKycForVerification(storeId)).rejects.toThrow(/Cancelled Cheque/i);

    await recordKycDocumentUpload(storeId, {
      docType: 'CANCELLED_CHEQUE',
      url: `/uploads/${storeId}/banners/cheque.webp`,
      fileName: 'cheque.webp',
      mimeType: 'image/webp',
      originalSizeKb: 180,
      compressedSizeKb: 70,
      savedPercent: 61,
      lossless: true,
    });

    const bpDir = path.resolve(process.cwd(), 'data', 'blueprints');
    if (!fs.existsSync(bpDir)) fs.mkdirSync(bpDir, { recursive: true });
    const bpPath = path.join(bpDir, `${storeId}.json`);
    fs.writeFileSync(bpPath, JSON.stringify({ storeId, sections: [] }, null, 2), 'utf-8');
    try {
      const submitted = await submitKycForVerification(storeId);
      expect(submitted.submittedAt).toBeTruthy();

      const reviewed = await reviewKyc(storeId, 'approve', 'All docs & bank verified', 'Admin');
      expect(reviewed.verificationStatus).toBe('VERIFIED');

      const bankOverride = await adminVerifyBankSettings(storeId, true, 'Admin confirmed bank');
      expect(bankOverride.bank.verified).toBe(true);

      const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
      expect(bp.kycBadge?.isVerifiedMerchant).toBe(true);
      expect(JSON.stringify(bp.kycBadge)).not.toContain('00040511223344');
    } finally {
      if (fs.existsSync(bpPath)) fs.unlinkSync(bpPath);
    }

    const buyerBadge = getBuyerStoreKycTrustBadge(storeId);
    expect(buyerBadge.isVerifiedMerchant).toBe(true);
    expect(buyerBadge.bankVerified).toBe(true);

    for (const dir of ['public/static', 'stitch-designs']) {
      const kycPageHtml = fs.readFileSync(path.resolve(process.cwd(), dir, 'seller_kyc.html'), 'utf-8');
      expect(kycPageHtml).toContain('openKycDocPreviewModal');
      expect(kycPageHtml).toContain('id="submit-kyc-btn"');
      expect(kycPageHtml).toContain('updateKycSubmitButtonState');
      expect(kycPageHtml).toContain('kyc-vault-mandatory-status');
      expect(kycPageHtml).toContain('kyc-rejection-alert-banner');
      expect(kycPageHtml).toContain('Re-upload Document');
      expect(kycPageHtml).toContain('GST Certificate (Optional)');
      expect(kycPageHtml).toContain('Shop License (Optional)');
      expect(kycPageHtml).toContain('openMembershipPlanPopup');
      expect(kycPageHtml).toContain('membership-plan-popup-modal');

      const adminConsoleHtml = fs.readFileSync(path.resolve(process.cwd(), dir, 'superadmin_console.html'), 'utf-8');
      expect(adminConsoleHtml).toContain('/api/admin/kyc?storeId=');
      expect(adminConsoleHtml).toContain('admin-modal-kyc-docs-grid');
      expect(adminConsoleHtml).toContain('admin-modal-bank-holder');
      expect(adminConsoleHtml).toContain('adminReviewKycAction');
    }

    const withLoc = await addStoreLocation(storeId, {
      label: 'Old Hub',
      type: 'WAREHOUSE',
      addressLine1: 'Line 1',
      city: 'Delhi',
      state: 'DL',
      pincode: '110001',
    });
    const locId = withLoc.locations[0].id;
    const editedLoc = await updateStoreLocation(storeId, locId, {
      label: 'New Flagship Hub',
      city: 'Noida',
      pincode: '201301',
    });
    expect(editedLoc.locations[0].label).toBe('New Flagship Hub');
    expect(editedLoc.locations[0].city).toBe('Noida');

    const cappedMem = await updateStoreMembership(storeId, {
      planType: 'SOVEREIGN_FREE_0_COMM',
      billingCycle: 'LIFETIME',
      durationMonths: 120,
      renewNow: true,
    });
    expect(cappedMem.membership.durationMonths).toBeLessThanOrEqual(12);
    expect(cappedMem.membership.billingCycle).toBe('MONTHLY');

    // Unified Dashboard <-> KYC Membership pipeline
    const upgraded = await upgradeDashboardMembership(storeId, 'bharat_pro', 'ANNUAL');
    expect(upgraded.membership.planId).toBe('bharat_pro');
    expect(upgraded.membership.planName).toBe('Bharat Pro');
    expect(upgraded.membership.platformFeePercent).toBe(1.5);
    const dashSummary = await getDashboardMembershipSummary(storeId);
    expect(dashSummary.membership.planId).toBe('bharat_pro');
    const renewed = await renewDashboardMembership(storeId, 12);
    expect(renewed.membership.remainingDays).toBeGreaterThan(365);

    const slugRoute = fs.readFileSync(
      path.resolve(process.cwd(), 'app', 'api', 'seller', '[...slug]', 'route.ts'),
      'utf-8'
    );
    expect(slugRoute).toContain('getDashboardMembershipSummary');
    expect(slugRoute).toContain('renewDashboardMembership');
    expect(slugRoute).toContain('upgradeDashboardMembership');

    const rejected = await reviewKyc(storeId, 'reject', 'PAN scan blurry', 'Admin');
    expect(rejected.verificationStatus).toBe('ACTION_REQUIRED');
    expect(rejected.adminReview?.status).toBe('REJECTED');

    const publishTs = fs.readFileSync(path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'), 'utf-8');
    expect(publishTs).toContain('writeKycToPublishedDir');

    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'buyer', 'kyc', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'kyc', 'route.ts'))).toBe(true);
  });
});
