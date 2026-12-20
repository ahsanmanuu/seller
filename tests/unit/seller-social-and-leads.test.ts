import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  generateAiSocialPostDraft,
  bulkCreateSocialPosts,
  trackSocialPurchaseClick,
} from '@/lib/data/social-media-service';
import {
  getLeadGenerationHub,
  updateLeadGenConfig,
  createLeadRecord,
  updateLeadRecord,
  deleteLeadRecord,
  replyToLead,
  answerLeadQuestion,
  upsertCompetitor,
  runAiLeadAnalysis,
  writeLeadSettingsToPublishedDir,
  buildLeadsCsv,
  buildLeadsXlsxBuffer,
  buildLeadsPdfBuffer,
} from '@/lib/data/lead-generation-service';

const ROOT_DIR = process.cwd();
const STORE_A = 'test-leads-social-alpha';
const STORE_B = 'test-leads-social-beta';

describe('Seller Social Media Studio & Lead Generation AI CRM', () => {
  beforeEach(() => {
    for (const fileName of ['seller-leads.json', 'seller-social-media.json']) {
      const f = path.join(ROOT_DIR, 'data', fileName);
      if (fs.existsSync(f)) {
        try {
          const raw = JSON.parse(fs.readFileSync(f, 'utf-8'));
          delete raw[STORE_A];
          delete raw[STORE_B];
          fs.writeFileSync(f, JSON.stringify(raw, null, 2));
        } catch {
          // ignore
        }
      }
    }
  });

  it('generates AI social posts (photo/video/text/product) and tracks purchase-through-link clicks & revenue', async () => {
    const draft = await generateAiSocialPostDraft(STORE_A, {
      mediaType: 'PRODUCT',
      platform: 'instagram',
      productId: 'prod_brass_1',
      productTitle: 'Royal Brass Diya Set',
      productPriceInr: 1499,
    });
    expect(draft.title).toContain('Royal Brass Diya Set');
    expect(draft.purchaseLink).toContain('prod_brass_1');

    const created = await bulkCreateSocialPosts(STORE_A, [
      {
        platforms: ['instagram', 'whatsapp'],
        mediaType: 'PRODUCT',
        title: draft.title,
        caption: draft.caption,
        purchaseLink: draft.purchaseLink,
        productId: 'prod_brass_1',
        productTitle: 'Royal Brass Diya Set',
        productPriceInr: 1499,
        aiGenerated: true,
      },
    ]);
    expect(created.createdPosts.length).toBe(2);
    const post = created.createdPosts[0];
    const beforeClicks = post.clicks;

    const tracked = await trackSocialPurchaseClick(STORE_A, post.id, true);
    expect(tracked.post.clicks).toBe(beforeClicks + 1);
    expect(tracked.post.conversionsCount).toBeGreaterThanOrEqual(1);
    expect(tracked.post.revenueInr).toBeGreaterThan(0);
  });

  it('manages leads, scheduling, reminders, AI replies, Q&A, competitors, and tenant isolation', async () => {
    const hubA = await getLeadGenerationHub(STORE_A);
    expect(hubA.state.leads.length).toBeGreaterThanOrEqual(2);
    expect(hubA.state.competitors.length).toBeGreaterThanOrEqual(1);

    const created = await createLeadRecord(STORE_A, {
      name: 'Kabir Malhotra',
      phone: '+91 98700 11223',
      email: 'kabir@example.in',
      source: 'INSTAGRAM',
      potentialScore: 88,
      estimatedValueInr: 3500,
      scheduledDate: '2026-12-15',
      scheduledTime: '15:30',
      reminderAt: '2026-12-15T15:00',
      reminderNote: 'Send festive quote',
    });
    expect(created.lead.name).toBe('Kabir Malhotra');

    const updated = await updateLeadRecord(STORE_A, created.lead.id, { status: 'QUALIFIED', potentialScore: 95 });
    expect(updated.lead.status).toBe('QUALIFIED');
    expect(updated.lead.potentialScore).toBe(95);

    const replied = await replyToLead(STORE_A, created.lead.id, '', true);
    expect(replied.lead.messages.some((m) => m.sender === 'AI_LEAD_AGENT')).toBe(true);

    const leadWithQ = hubA.state.leads.find((l) => l.questions.some((q) => !q.answer));
    if (leadWithQ) {
      const q = leadWithQ.questions.find((x) => !x.answer)!;
      const answered = await answerLeadQuestion(STORE_A, leadWithQ.id, q.id, '', true);
      expect(answered.lead.questions.find((x) => x.id === q.id)?.answer).toContain('AI Lead Agent');
    }

    await upsertCompetitor(STORE_A, {
      name: 'Rival Artisans',
      websiteOrHandle: 'https://rival.example.in',
      avgPriceDiffPercent: 12,
      opportunityScore: 90,
      weaknesses: 'No GST invoice automation',
    });

    const analysis = await runAiLeadAnalysis(STORE_A);
    expect(analysis.analyzedLeads).toBeGreaterThanOrEqual(3);

    await updateLeadGenConfig(STORE_A, { leadCaptureHeadline: 'Custom Alpha Headline' });
    const hubB = await getLeadGenerationHub(STORE_B);
    expect(hubB.state.config.leadCaptureHeadline).not.toBe('Custom Alpha Headline');

    const del = await deleteLeadRecord(STORE_A, created.lead.id);
    expect(del.deleted).toBe(true);
  });

  it('writes lead-config.json to published dir and exports CSV, XLSX, and PDF', async () => {
    const tempOutDir = path.join(ROOT_DIR, 'data', 'temp-test-published-leads');
    fs.mkdirSync(path.join(tempOutDir, 'data'), { recursive: true });
    fs.writeFileSync(path.join(tempOutDir, 'data', 'settings.json'), JSON.stringify({ storeName: 'Lead Store' }));
    try {
      await writeLeadSettingsToPublishedDir(STORE_A, tempOutDir);
      expect(fs.existsSync(path.join(tempOutDir, 'data', 'lead-config.json'))).toBe(true);
      const settings = JSON.parse(fs.readFileSync(path.join(tempOutDir, 'data', 'settings.json'), 'utf-8'));
      expect(settings.leadGeneration.storeId).toBe(STORE_A);
    } finally {
      fs.rmSync(tempOutDir, { recursive: true, force: true });
    }

    const hub = await getLeadGenerationHub(STORE_A);
    expect(buildLeadsCsv(hub)).toContain('Ananya Deshmukh');
    expect(buildLeadsXlsxBuffer(hub).subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(buildLeadsPdfBuffer(hub).subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('wires sidebar links, dedicated HTML pages, routes, and publish hook cleanly', () => {
    const platformJs = fs.readFileSync(path.join(ROOT_DIR, 'public', 'static', 'platform_theme.js'), 'utf-8');
    const publishTs = fs.readFileSync(path.join(ROOT_DIR, 'lib', 'generator', 'publish.ts'), 'utf-8');

    expect(platformJs).toContain('href="/seller/social-media"');
    expect(platformJs).toContain('href="/seller/leads"');
    expect(platformJs.match(/'\/seller\/social-media'/g)?.length).toBeGreaterThanOrEqual(2);
    expect(platformJs.match(/'\/seller\/leads'/g)?.length).toBeGreaterThanOrEqual(2);
    expect(fs.existsSync(path.join(ROOT_DIR, 'app', 'seller', 'social-media', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT_DIR, 'app', 'seller', 'leads', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT_DIR, 'stitch-designs', 'seller_social_media.html'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT_DIR, 'stitch-designs', 'seller_leads.html'))).toBe(true);
    expect(publishTs).toContain('writeLeadSettingsToPublishedDir');
  });
});
