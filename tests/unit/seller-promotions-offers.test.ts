import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { describe, it, expect } from 'vitest';
import {
  buildPromosCsv,
  buildPromosExcelBuffer,
  buildPromosPdfBuffer,
  createStorePromo,
  getStorePromoDashboard,
  redeemPromoAndAwardPoints,
  sendPromoReminder,
  toggleStorePromo,
} from '../../lib/data/promo-campaign-service';
import { promotionsService } from '../../lib/data/promotions';

describe('Seller Offers, Promos, Reminders & Bonus Points', () => {
  it('creates promos, isolates per storeId, and syncs to checkout promotionsService', async () => {
    const ts = Date.now();
    const storeA = `promo_iso_a_${ts}`;
    const storeB = `promo_iso_b_${ts}`;

    const created = createStorePromo(storeA, {
      code: `VIP${String(ts).slice(-4)}`,
      title: 'VIP Festival Offer',
      discountType: 'percentage',
      discountValue: 20,
      minSpend: 500,
      bonusPointsOnRedeem: 150,
    });

    const dashA = await getStorePromoDashboard(storeA);
    const dashB = await getStorePromoDashboard(storeB);

    expect(dashA.promos.some((p) => p.code === created.code)).toBe(true);
    expect(dashB.promos.some((p) => p.code === created.code)).toBe(false);

    const validation = await promotionsService.validatePromoCode(created.code, 1000, 0, storeA);
    expect(validation.valid).toBe(true);
    expect(validation.discountAmount).toBe(200);
  });

  it('dispatches Notification/Email/Mobile reminders and awards bonus points on redemption', async () => {
    const ts = Date.now();
    const storeId = `promo_flow_${ts}`;
    const promo = createStorePromo(storeId, {
      code: `SAVE${String(ts).slice(-4)}`,
      title: 'Special Saver',
      discountType: 'fixed',
      discountValue: 100,
      minSpend: 499,
      bonusPointsOnRedeem: 120,
    });

    const rem = sendPromoReminder(storeId, {
      promoId: promo.id,
      customerName: 'Neha Patel',
      customerEmail: 'neha@buyer.in',
      customerPhone: '+91 9822233344',
      channels: ['NOTIFICATION', 'EMAIL', 'MOBILE'],
    });
    expect(rem.channels).toEqual(['NOTIFICATION', 'EMAIL', 'MOBILE']);
    expect(rem.status).toBe('SENT');

    const redeemed = redeemPromoAndAwardPoints(storeId, {
      promoCode: promo.code,
      customerName: 'Neha Patel',
      customerEmail: 'neha@buyer.in',
    });
    expect(redeemed.pointsAwarded).toBe(120);
    expect(redeemed.totalCustomerPoints).toBe(120);

    const toggled = toggleStorePromo(storeId, promo.id);
    expect(toggled.active).toBe(false);

    const dash = await getStorePromoDashboard(storeId);
    expect(dash.reminders[0].status).toBe('REDEEMED');
    expect(dash.kpis.totalBonusPointsAwarded).toBe(120);
  });

  it('generates valid Excel (.xlsx), PDF (.pdf), and formula-safe CSV exports', async () => {
    const ts = Date.now();
    const storeId = `promo_exp_${ts}`;
    createStorePromo(storeId, {
      code: `EXP${String(ts).slice(-4)}`,
      title: '=CMD("bad") Promo',
      discountType: 'percentage',
      discountValue: 10,
      minSpend: 200,
    });
    const dash = await getStorePromoDashboard(storeId);

    const xlsxBuf = buildPromosExcelBuffer(dash);
    const zip = new AdmZip(xlsxBuf);
    const entries = zip.getEntries().map((e) => e.entryName);
    expect(entries).toContain('xl/workbook.xml');
    expect(entries).toContain('xl/worksheets/sheet1.xml');
    expect(entries).toContain('xl/worksheets/sheet2.xml');

    const pdfBuf = buildPromosPdfBuffer(dash);
    const pdfText = pdfBuf.toString('utf-8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);

    const csv = buildPromosCsv(dash.promos);
    expect(csv).toContain(`"'=CMD(""bad"") Promo"`);
  });

  it('wires /seller/promotions sidebar links and print/pdf/excel controls', () => {
    const promoHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_promotions.html'),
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

    expect(promoHtml).toContain("exportPromos('pdf')");
    expect(promoHtml).toContain("exportPromos('xlsx')");
    expect(promoHtml).toContain('@media print');
    expect(promoHtml).toContain('/api/seller/promotions');

    expect(dashboardHtml).toContain('href="/seller/promotions"');
    expect(platformThemeJs).toContain('href="/seller/promotions"');
    expect(platformThemeJs).toContain("'/seller/promotions'");
  });
});
