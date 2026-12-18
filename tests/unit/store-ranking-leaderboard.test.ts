import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import {
  getLast12MonthBuckets,
  normalizeCategorySlug,
  getStoreRankings,
  toggleStoreLike,
  buildRankingsCsv,
  StoreRankingItem,
} from '../../lib/data/store-ranking-service';

describe('Store Leaderboard Service & UI', () => {
  it('generates 12 ordered monthly buckets ending with current month', () => {
    const fixedDate = new Date(2026, 11, 10); // Dec 2026
    const buckets = getLast12MonthBuckets(fixedDate);
    expect(buckets).toHaveLength(12);
    expect(buckets[0]).toEqual({ key: '2026-01', label: 'Jan 26' });
    expect(buckets[11]).toEqual({ key: '2026-12', label: 'Dec 26' });
  });

  it('normalizes store categories into canonical filter slugs and Material icons', () => {
    expect(normalizeCategorySlug('Banarasi Handloom & Crafts').categorySlug).toBe('heritage');
    expect(normalizeCategorySlug('Banarasi Handloom & Crafts').icon).toBe('museum');
    expect(normalizeCategorySlug('Audio & Spatial Tech').categorySlug).toBe('tech');
    expect(normalizeCategorySlug('Audio & Spatial Tech').icon).toBe('devices');
    expect(normalizeCategorySlug('Ayurvedic Wellness').categorySlug).toBe('wellness');
    expect(normalizeCategorySlug('Artisan Spices & Coffee').categorySlug).toBe('gourmet');
    expect(normalizeCategorySlug('Fine Gold Jewelry').categorySlug).toBe('jewelry');
    expect(normalizeCategorySlug('Leather Footwear').categorySlug).toBe('footwear');
    expect(normalizeCategorySlug('Pet Supplies & Toys')).toMatchObject({
      category: 'Pet Supplies & Toys',
      categorySlug: 'pet-supplies-and-toys',
      icon: 'category',
    });
  });

  it('aggregates live store rankings, summary KPIs, and dynamic categories', async () => {
    const result = await getStoreRankings();
    expect(result.rankings.length).toBeGreaterThan(0);
    expect(result.monthlyLabels).toHaveLength(12);
    expect(result.summary.totalStores).toBe(result.rankings.length);
    expect(result.categoryCounts.all).toBe(result.rankings.length);
    expect(Array.isArray(result.categories)).toBe(true);
    expect(result.categories[0]).toMatchObject({ slug: 'all', icon: 'apps', tone: 'indigo' });

    // Ensure ranks are sequential 1..N
    result.rankings.forEach((item, idx) => {
      expect(item.rank).toBe(idx + 1);
      expect(item.metrics.monthlySales).toHaveLength(12);
      expect(item.metrics.monthlyOrders).toHaveLength(12);
    });
  });

  it('persists store upvotes via toggleStoreLike without throwing', () => {
    const first = toggleStoreLike('artisancrafts', 1);
    expect(first.slug).toBe('artisancrafts');
    expect(first.likes).toBeGreaterThanOrEqual(1);

    const reverted = toggleStoreLike('artisancrafts', -1);
    expect(reverted.likes).toBe(first.likes - 1);
  });

  it('builds RFC-4180 CSV with formula injection protection', () => {
    const mockRows: StoreRankingItem[] = [
      {
        rank: 1,
        id: 'store-1',
        slug: 'vanarsigali',
        name: '=HYPERLINK("bad") Store',
        tagline: 'Heritage, Silk & Craft',
        category: 'Heritage Crafts',
        categorySlug: 'heritage',
        categoryTone: 'amber',
        icon: 'museum',
        logoUrl: '',
        established: '2025',
        rating: 4.9,
        reviewCount: 42,
        verified: true,
        isPublished: true,
        storefrontUrl: 'http://localhost:4100/vanarsigali/',
        metrics: {
          monthlyRevenueInr: 125000,
          totalRevenueInr: 450000,
          ordersCount: 38,
          deliveredOrdersCount: 35,
          cancelledOrdersCount: 1,
          purchasedCount: 54,
          productCount: 18,
          likes: 120,
          dislikes: 1,
          growthPercent: 18.4,
          popularityScore: 92.5,
          deliverySlaDays: 1.5,
          onTimeRate: 97.4,
          deliveryScore: 92,
          complaintsCount: 0,
          complaintScore: 100,
          membershipPlan: 'SellerHub 0% Commission Plan',
          membershipScore: 35,
          monthlySales: new Array(12).fill(0),
          monthlyOrders: new Array(12).fill(0),
        },
      },
    ];

    const csv = buildRankingsCsv(mockRows);
    const lines = csv.split('\r\n');
    expect(lines[0]).toContain('Rank,Store Slug,Store Name,Category');
    expect(lines[1]).toContain(`"'=HYPERLINK(""bad"") Store"`);
    expect(lines[1]).toContain('vanarsigali');
  });

  it('wires dynamic KPIs, live auto-sync, and zero-safe charts in store_ranking.html', () => {
    const htmlPath = path.resolve(process.cwd(), 'stitch-designs', 'store_ranking.html');
    const html = fs.readFileSync(htmlPath, 'utf-8');

    expect(html).toContain('id="kpi-ranking-stores"');
    expect(html).toContain('id="kpi-ranking-revenue"');
    expect(html).toContain('id="kpi-ranking-quality"');
    expect(html).toContain('id="kpi-ranking-sla"');
    expect(html).toContain('id="ranking-category-pills"');
    expect(html).toContain('id="my-store-rank-banner"');
    expect(html).toContain('ranking-layout-shell');
    expect(html).toContain('whitespace-nowrap shrink-0');
    expect(html).toContain('/api/stores/rankings');
    expect(html).toContain('/api/admin/stores/export/csv');
    expect(html).toContain('startLiveAutoSync');

    // Hardcoded fake fallbacks removed
    expect(html).not.toContain('48.25');
    expect(html).not.toContain('Nov 25');
  });
});
