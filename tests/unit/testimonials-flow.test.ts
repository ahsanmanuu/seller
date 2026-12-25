import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  classifySentiment,
  computeTestimonialSummary,
  createTestimonial,
  deleteTestimonial,
  getPublicTestimonials,
  listTestimonials,
  testimonialsToCsv,
  updateTestimonial,
} from '@/lib/data/testimonials-service';

const createdIds: string[] = [];

afterAll(async () => {
  for (const id of createdIds) {
    try { await deleteTestimonial(id, { actor: 'ADMIN' }); } catch {}
  }
});

describe('Multi-Tenant Realtime Testimonials Flow', () => {
  it('classifies sentiment accurately from star ratings', () => {
    expect(classifySentiment(5)).toBe('POSITIVE');
    expect(classifySentiment(4)).toBe('POSITIVE');
    expect(classifySentiment(3)).toBe('NEUTRAL');
    expect(classifySentiment(2)).toBe('NEGATIVE');
    expect(classifySentiment(1)).toBe('NEGATIVE');
  });

  it('enforces SELLER + BUYER on parent landing and strictly BUYER-only + tenant isolation on stores', async () => {
    const uniq = Date.now().toString(36);
    const storeA = `tst-store-a-${uniq}`;
    const storeB = `tst-store-b-${uniq}`;

    const sellerT = await createTestimonial({
      storeId: storeA,
      storeName: 'Store A Artisan',
      authorType: 'SELLER',
      authorName: 'Asha Verma',
      authorLocation: 'Jaipur, Rajasthan',
      authorAvatarUrl: 'https://example.com/asha.jpg',
      rating: 5,
      title: '0% commission transformed my margins',
      statement: 'SellerHub doubled our D2C conversions in 3 weeks!',
      featuredLanding: true,
      status: 'PUBLISHED',
    });
    createdIds.push(sellerT.id);

    const buyerA = await createTestimonial({
      storeId: storeA,
      storeName: 'Store A Artisan',
      authorType: 'BUYER',
      authorName: 'Rohan Mehta',
      authorLocation: 'Pune, Maharashtra',
      authorAvatarUrl: 'https://example.com/rohan.jpg',
      rating: 5,
      statement: 'Brass craftsmanship and packaging were extraordinary.',
      status: 'PUBLISHED',
      featuredStorefront: true,
    });
    createdIds.push(buyerA.id);

    const buyerNegA = await createTestimonial({
      storeId: storeA,
      storeName: 'Store A Artisan',
      authorType: 'BUYER',
      authorName: 'Dev Patel',
      rating: 2,
      statement: 'Courier delivery took longer than expected for my order.',
      status: 'PENDING',
    });
    createdIds.push(buyerNegA.id);

    const buyerB = await createTestimonial({
      storeId: storeB,
      storeName: 'Store B Silks',
      authorType: 'BUYER',
      authorName: 'Meera Nair',
      rating: 4,
      statement: 'Lovely silk drape and authentic weave certificate included.',
      status: 'PUBLISHED',
    });
    createdIds.push(buyerB.id);

    // 1. Parent landing MUST include BOTH Seller & Buyer published testimonials (no PENDING)
    const landing = await getPublicTestimonials({ scope: 'platform', limit: 20 });
    expect(landing.sellerTestimonials.some((t) => t.id === sellerT.id)).toBe(true);
    expect(landing.buyerTestimonials.some((t) => t.id === buyerA.id)).toBe(true);
    expect(landing.testimonials.some((t) => t.id === buyerNegA.id)).toBe(false);

    // 2. Store A public feed MUST contain ONLY Store A BUYER published testimonials (no SELLER, no Store B)
    const storeAFeed = await getPublicTestimonials({ scope: 'store', storeId: storeA, limit: 20 });
    expect(storeAFeed.sellerTestimonials.length).toBe(0);
    expect(storeAFeed.buyerTestimonials.some((t) => t.id === buyerA.id)).toBe(true);
    expect(storeAFeed.buyerTestimonials.some((t) => t.id === sellerT.id)).toBe(false);
    expect(storeAFeed.buyerTestimonials.some((t) => t.id === buyerB.id)).toBe(false);

    // 3. Dynamic KPI summary for Store A reflects buyer, seller, positive, negative accurately
    const storeAList = await listTestimonials({ storeId: storeA });
    expect(storeAList.summary.total).toBe(3);
    expect(storeAList.summary.sellerCount).toBe(1);
    expect(storeAList.summary.buyerCount).toBe(2);
    expect(storeAList.summary.positiveCount).toBe(2);
    expect(storeAList.summary.negativeCount).toBe(1);

    // 4. Seller tenant isolation blocks Store B mutating Store A's testimonial
    await expect(
      updateTestimonial(buyerA.id, { sellerReply: 'Spoofed' }, { actor: 'SELLER', storeId: storeB })
    ).rejects.toThrow(/Forbidden/i);

    // 5. Formula-safe CSV export
    const csv = testimonialsToCsv([
      { ...buyerA, statement: '=CMD("bad") test statement' },
    ]);
    expect(csv).toContain("'=CMD");

    // 6. Verify migration file exists
    expect(fs.existsSync(path.resolve(process.cwd(), 'migrations/025_create_testimonials_tables.sql'))).toBe(true);

    // 7. Verify landing_page.html interleaves SELLER + BUYER, shows photos, and has ZERO upload/submit UI
    const stitchLanding = fs.readFileSync(path.resolve(process.cwd(), 'stitch-designs/landing_page.html'), 'utf-8');
    const staticLanding = fs.readFileSync(path.resolve(process.cwd(), 'public/static/landing_page.html'), 'utf-8');
    expect(stitchLanding).toBe(staticLanding);
    expect(stitchLanding).not.toContain('landing-testimonial-modal');
    expect(stitchLanding).not.toContain('openLandingTestimonialModal');
    expect(stitchLanding).not.toContain('uploadLandingTestimonialAvatar');
    expect(stitchLanding).not.toContain('lt-avatar-file');
    expect(stitchLanding).not.toContain('Share Your Story');
    expect(stitchLanding).toContain('authorAvatarUrl');
    expect(stitchLanding).toContain('mediaUrls');
    expect(stitchLanding).toContain('window.tailwind = window.tailwind || {};');
    expect(stitchLanding).toContain('landing-seller-testimonials-section');
    expect(stitchLanding).toContain('landing-seller-testimonials-grid');
    expect(stitchLanding).toContain('landing-buyer-testimonials-section');
    expect(stitchLanding).toContain('landing-buyer-testimonials-grid');
    expect(fs.existsSync(path.resolve(process.cwd(), 'migrations/027_testimonials_realtime_bridge_and_seed.sql'))).toBe(true);
    expect(landing.testimonials.length).toBeGreaterThanOrEqual(2);
    expect(landing.testimonials[0].authorType).toBe('SELLER');
    expect(landing.testimonials[1].authorType).toBe('BUYER');
  });

  it('computes empty summary cleanly', () => {
    const s = computeTestimonialSummary([]);
    expect(s.total).toBe(0);
    expect(s.avgRating).toBe(0);
    expect(s.positiveCount).toBe(0);
    expect(s.negativeCount).toBe(0);
  });
});
