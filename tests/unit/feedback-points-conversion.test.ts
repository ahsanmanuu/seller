import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { convertPointsToRupees } from '@/lib/data/feedback-service';

describe('Feedback Bonus Points to Rupees (INR) Conversion', () => {
  it('converts bonus points to exact rounded INR equivalents safely', () => {
    expect(convertPointsToRupees(75, 10)).toBe(7.5);
    expect(convertPointsToRupees(50, 10)).toBe(5);
    expect(convertPointsToRupees(75, 1)).toBe(75);
    expect(convertPointsToRupees(100, 20)).toBe(5);
    expect(convertPointsToRupees(75, 100)).toBe(0.75);
    expect(convertPointsToRupees(-20, 10)).toBe(0);
    expect(convertPointsToRupees(75, 0)).toBe(7.5); // defaults safely to 10 pts/₹1
  });

  it('credits converted rupeesCredited (not raw points) to buyer wallet in buyer and seller routes', () => {
    const buyerApi = fs.readFileSync(path.resolve(process.cwd(), 'app/api/buyer/reviews/route.ts'), 'utf8');
    expect(buyerApi).toContain('amount: result.rupeesCredited');
    expect(buyerApi).toContain('adjustCashback: result.rupeesCredited');
    expect(buyerApi).toContain('totalReviewRupees');
    expect(buyerApi).not.toContain('amount: result.pointsAwarded');

    const sellerApi = fs.readFileSync(path.resolve(process.cwd(), 'app/api/seller/feedback/route.ts'), 'utf8');
    expect(sellerApi).toContain('amount: result.rupeesCredited');
    expect(sellerApi).toContain('adjustCashback: result.rupeesCredited');
    expect(sellerApi).not.toContain('amount: result.pointsAwarded');
  });

  it('ships migration 038 and keeps Seller/Buyer conversion UI synced with stitch-designs', () => {
    const sql = fs.readFileSync(
      path.resolve(process.cwd(), 'migrations/038_feedback_points_rupee_conversion.sql'),
      'utf8'
    );
    expect(sql).toContain('points_per_rupee');
    expect(sql).toContain('min_redeem_points');
    expect(sql).toContain('max_redeem_rupees_per_order');
    expect(sql).toContain('bonus_rupees_credited');

    const sf = fs.readFileSync(path.resolve(process.cwd(), 'public/static/seller_feedback.html'), 'utf8');
    const sfSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/seller_feedback.html'), 'utf8');
    expect(sf).toBe(sfSt);
    expect(sf).toContain('rule-pts-per-rupee');
    expect(sf).toContain('rule-min-redeem-pts');
    expect(sf).toContain('rule-max-redeem-inr');
    expect(sf).toContain('rule-conversion-preview');
    expect(sf).toContain('updateConversionPreview');

    const ud = fs.readFileSync(path.resolve(process.cwd(), 'public/static/user_dashboard.html'), 'utf8');
    const udSt = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/user_dashboard.html'), 'utf8');
    expect(ud).toBe(udSt);
    expect(ud).toContain('review-modal-reward-hint');
    expect(ud).toContain('wallet-review-bonus-badge');
    expect(ud).toContain('data.rupeesCredited');
  });
});
