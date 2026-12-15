import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { describe, it, expect } from 'vitest';
import {
  buildFeedbackCsv,
  buildFeedbackExcelBuffer,
  buildFeedbackPdfBuffer,
  getStoreFeedbackDashboard,
  replyToFeedback,
  sendFeedbackReminder,
  submitCustomerFeedback,
  updateFeedbackSettings,
} from '../../lib/data/feedback-service';

describe('Seller Feedback, Product Ratings, Reminders & Bonus Points', () => {
  it('isolates reviews, reminders, and bonus points strictly per storeId', async () => {
    const ts = Date.now();
    const storeA = `fb_iso_a_${ts}`;
    const storeB = `fb_iso_b_${ts}`;

    const res = submitCustomerFeedback(storeA, {
      productTitle: 'Banarasi Silk Saree',
      orderNumber: `ORD-${ts}`,
      customerName: 'Ananya Roy',
      customerEmail: 'ananya@buyer.in',
      rating: 5,
      title: 'Exquisite handloom weave',
      comment: 'Pure silk and fast delivery!',
    });

    expect(res.pointsAwarded).toBe(75); // 50 base + 25 verified
    expect(res.totalCustomerPoints).toBe(75);

    const dashA = await getStoreFeedbackDashboard(storeA);
    const dashB = await getStoreFeedbackDashboard(storeB);

    expect(dashA.kpis.totalReviews).toBe(1);
    expect(dashA.kpis.avgRating).toBe(5);
    expect(dashA.kpis.totalBonusPointsIssued).toBe(75);
    expect(dashB.kpis.totalReviews).toBe(0);
    expect(dashB.kpis.totalBonusPointsIssued).toBe(0);
  });

  it('dispatches multi-channel reminders (Notification, Email, Mobile) and completes on submission', async () => {
    const storeId = `fb_rem_${Date.now()}`;
    updateFeedbackSettings(storeId, {
      bonusPointsPerReview: 60,
      verifiedBonusPoints: 40,
      reminderDelayHours: 12,
    });

    const rem = sendFeedbackReminder(storeId, {
      customerName: 'Vikram Singh',
      customerEmail: 'vikram@buyer.in',
      customerPhone: '+91 9811122233',
      orderNumber: 'ORD-5501',
      productTitle: 'Brass Temple Diya',
      channels: ['NOTIFICATION', 'EMAIL', 'MOBILE'],
    });
    expect(rem.channels).toEqual(['NOTIFICATION', 'EMAIL', 'MOBILE']);
    expect(rem.message).toContain('100 Bonus Loyalty Points');

    const sub = submitCustomerFeedback(storeId, {
      productTitle: 'Brass Temple Diya',
      orderNumber: 'ORD-5501',
      customerName: 'Vikram Singh',
      customerEmail: 'vikram@buyer.in',
      rating: 5,
      comment: 'Loved the craftsmanship!',
    });
    expect(sub.pointsAwarded).toBe(100);

    const replied = replyToFeedback(storeId, {
      reviewId: sub.review.id,
      sellerReply: 'Thank you Vikram for supporting Indian artisans!',
    });
    expect(replied.sellerReply).toContain('Thank you Vikram');

    const dash = await getStoreFeedbackDashboard(storeId);
    expect(dash.reminders[0].status).toBe('COMPLETED');
  });

  it('generates valid Excel (.xlsx), PDF (.pdf), and formula-safe CSV exports', async () => {
    const storeId = `fb_exp_${Date.now()}`;
    submitCustomerFeedback(storeId, {
      productTitle: 'Craft Lamp',
      customerName: '=CMD("bad") Reviewer',
      customerEmail: 'rev@buyer.in',
      rating: 4,
      comment: 'Very nice finish',
    });
    const dash = await getStoreFeedbackDashboard(storeId);

    const xlsxBuf = buildFeedbackExcelBuffer(dash);
    const zip = new AdmZip(xlsxBuf);
    const entries = zip.getEntries().map((e) => e.entryName);
    expect(entries).toContain('xl/workbook.xml');
    expect(entries).toContain('xl/worksheets/sheet1.xml');
    expect(entries).toContain('xl/worksheets/sheet2.xml');

    const pdfBuf = buildFeedbackPdfBuffer(dash);
    const pdfText = pdfBuf.toString('utf-8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);

    const csv = buildFeedbackCsv(dash.reviews);
    expect(csv).toContain(`"'=CMD(""bad"") Reviewer"`);
  });

  it('wires /seller/feedback sidebar links and print/pdf/excel controls', () => {
    const fbHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_feedback.html'),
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

    expect(fbHtml).toContain("exportFeedback('pdf')");
    expect(fbHtml).toContain("exportFeedback('xlsx')");
    expect(fbHtml).toContain('@media print');
    expect(fbHtml).toContain('/api/seller/feedback');

    expect(dashboardHtml).toContain('href="/seller/feedback"');
    expect(platformThemeJs).toContain('href="/seller/feedback"');
    expect(platformThemeJs).toContain("'/seller/feedback'");
  });
});
