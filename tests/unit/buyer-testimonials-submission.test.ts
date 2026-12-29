import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Buyer Portal Testimonial Submission (Mapped to Seller & SuperAdmin)', () => {
  it('provides authenticated /api/buyer/testimonials endpoint reusing shared testimonials service', () => {
    const route = fs.readFileSync(
      path.resolve(process.cwd(), 'app/api/buyer/testimonials/route.ts'),
      'utf8'
    );
    expect(route).toContain('verifyBuyerToken');
    expect(route).toContain('sovereign_buyer_session');
    expect(route).toContain("authorType: 'BUYER'");
    expect(route).toContain('createTestimonial');
    expect(route).toContain('deleteTestimonial');
    expect(route).toContain("source: 'BUYER_PORTAL'");
    expect(route).toContain('featuredStorefront: rating >= 4');
  });

  it('adds testimonial form, avatar upload, submitted list, and realtime sync in both user_dashboard.html copies', () => {
    const pub = fs.readFileSync(path.resolve(process.cwd(), 'public/static/user_dashboard.html'), 'utf8');
    const st = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/user_dashboard.html'), 'utf8');
    expect(pub).toBe(st);
    expect(pub).toContain('id="buyer-testimonials-section"');
    expect(pub).toContain('id="buyer-testimonial-form"');
    expect(pub).toContain('/api/buyer/testimonials');
    expect(pub).toContain('/api/testimonials/upload');
    expect(pub).toContain('uploadBuyerTestimonialAvatar');
    expect(pub).toContain('submitBuyerTestimonial');
    expect(pub).toContain('deleteBuyerTestimonial');
    expect(pub).toContain("tbl === 'testimonials' || tbl === 'orders'");
    expect(pub).toContain('No purchased stores yet — place an order first');
    expect(pub).not.toContain("storeId: get('btst-store') || 'artisancrafts'");
  });

  it('restricts Share a Store Testimonial strictly to stores the buyer has purchased from', () => {
    const route = fs.readFileSync(
      path.resolve(process.cwd(), 'app/api/buyer/testimonials/route.ts'),
      'utf8'
    );
    expect(route).toContain('const purchasedStoreMap = new Map');
    expect(route).toContain("code: 'PURCHASE_REQUIRED'");
    expect(route).toContain('status: 403');
    expect(route).not.toContain('const availableStores = Array.from(storeMap.values()).sort');
  });
});
