import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  buildSocialMediaCsv,
  buildSocialMediaPdfBuffer,
  buildSocialMediaXlsxBuffer,
  bulkCreateSocialPosts,
  getBuyerStorefrontSocialConfig,
  getSocialMediaHub,
  listAllSocialMediaOverviews,
  reactToSocialPost,
  replyToSocialComment,
  replyToSocialMessage,
  saveSocialAccountConfig,
  syncSocialMediaToSellerPublishedStores,
  writeSocialMediaToPublishedDir,
} from '@/lib/data/social-media-service';

describe('Seller Store Settings -> Social Media, Google Business Profile & Bulk Publishing Hub', () => {
  it('configures WhatsApp, Facebook, Instagram, YouTube, and Google Business Profile (Individual/API/MCP) with masked tokens & tenant isolation', async () => {
    const storeA = `soc_a_${Date.now()}`;
    const storeB = `soc_b_${Date.now()}`;

    await saveSocialAccountConfig(storeA, {
      platform: 'google_business',
      mode: 'API_MCP',
      connected: true,
      handleOrUrl: 'https://maps.google.com/?cid=12345',
      accountId: 'ChIJ_gbp_9988',
      accessToken: 'ya29.gbp-secret-token-4455',
    });

    await saveSocialAccountConfig(storeA, {
      platform: 'youtube',
      mode: 'API_MCP',
      connected: true,
      handleOrUrl: 'https://youtube.com/@storea',
      accountId: 'UC_yt_1122',
      accessToken: 'AIza-yt-secret-7788',
    });

    const hubA = await getSocialMediaHub(storeA);
    const hubB = await getSocialMediaHub(storeB);

    const gbpA = hubA.state.accounts.find((a) => a.platform === 'google_business');
    const ytA = hubA.state.accounts.find((a) => a.platform === 'youtube');

    expect(hubA.state.accounts.length).toBe(5);
    expect(hubA.state.accounts.every((a) => a.homeUrl.startsWith('https://') && a.signupUrl.startsWith('https://'))).toBe(true);
    expect(gbpA?.connected).toBe(true);
    expect(gbpA?.mode).toBe('API_MCP');
    expect(gbpA?.hasToken).toBe(true);
    expect((gbpA as any).accessToken).toBeUndefined();
    expect(ytA?.connected).toBe(true);

    // Store B remains isolated
    const gbpB = hubB.state.accounts.find((a) => a.platform === 'google_business');
    expect(gbpB?.connected).toBe(false);
    expect(gbpB?.accountId).toBe('');
  });

  it('supports bulk posting, likes/dislikes, trend & probability scoring, comment/DM replies, and published store sync', async () => {
    const storeId = `soc_pub_${Date.now()}`;
    const bulk = await bulkCreateSocialPosts(storeId, [
      {
        platforms: ['whatsapp', 'facebook', 'instagram', 'youtube', 'google_business'],
        title: 'Festive Mega Launch',
        caption: 'Shop handcrafted decor with free delivery!',
      },
    ]);

    expect(bulk.createdPosts.length).toBe(5);
    const firstPost = bulk.createdPosts[0];
    expect(firstPost.viralProbabilityScore).toBeGreaterThan(0);

    const liked = await reactToSocialPost(storeId, firstPost.id, 'like');
    expect(liked.post.likes).toBe(firstPost.likes + 1);

    const hub = await getSocialMediaHub(storeId);
    const postWithCmt = hub.state.posts.find((p) => p.comments.length > 0)!;
    const cmtReply = await replyToSocialComment(storeId, postWithCmt.id, postWithCmt.comments[0].id, 'Yes, we ship pan-India!');
    expect(cmtReply.post.comments[0].replyText).toBe('Yes, we ship pan-India!');

    const dmReply = await replyToSocialMessage(storeId, hub.state.messages[0].id, 'Sharing bulk quote now!');
    expect(dmReply.message.status).toBe('REPLIED');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-soc-pub-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'data', 'settings.json'), JSON.stringify({ storeId }, null, 2), 'utf-8');
      await writeSocialMediaToPublishedDir(storeId, tmpDir);

      const socJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'social-media.json'), 'utf-8'));
      const settingsJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'settings.json'), 'utf-8'));

      expect(socJson.accounts.length).toBe(5);
      expect(socJson.accounts.every((a: any) => a.accessToken === undefined)).toBe(true);
      expect(settingsJson.social.storeId).toBe(storeId);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('exports CSV, XLSX, and PDF social media engagement reports', async () => {
    const storeId = `soc_exp_${Date.now()}`;
    const hub = await getSocialMediaHub(storeId);
    const csv = buildSocialMediaCsv(hub);
    const xlsx = buildSocialMediaXlsxBuffer(hub);
    const pdf = buildSocialMediaPdfBuffer(hub);

    expect(csv).toContain('Viral Prob');
    expect(xlsx.subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(pdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('wires Store Settings Social UI and publishStorefront hook cleanly', () => {
    const settingsHubJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'),
      'utf-8'
    );
    const publishTs = fs.readFileSync(
      path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'),
      'utf-8'
    );

    expect(settingsHubJs).toContain('loadSocialMediaHub');
    expect(settingsHubJs).toContain('/api/seller/social-media');
    expect(settingsHubJs).toContain('soc-accounts-grid');
    expect(settingsHubJs).toContain('publishBulkSocialPostHub');
    expect(settingsHubJs).toContain('importBulkSocialPostsFile');
    expect(publishTs).toContain('writeSocialMediaToPublishedDir');
  });

  it('maps social media settings across Seller Store, Seller Builder, Buyer storefront, and Admin oversight', async () => {
    const storeId = `soc_map_${Date.now()}`;
    await saveSocialAccountConfig(storeId, {
      platform: 'instagram',
      mode: 'API_MCP',
      connected: true,
      handleOrUrl: 'https://instagram.com/teststore',
      accountId: 'ig_990011',
      accessToken: 'ig_secret_token_xyz',
    });

    const bpDir = path.resolve(process.cwd(), 'data', 'blueprints');
    if (!fs.existsSync(bpDir)) fs.mkdirSync(bpDir, { recursive: true });
    const bpPath = path.join(bpDir, `${storeId}.json`);
    fs.writeFileSync(bpPath, JSON.stringify({ storeId, sections: [] }, null, 2), 'utf-8');
    try {
      await syncSocialMediaToSellerPublishedStores(storeId);
      const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
      expect(bp.socialMedia?.storeId).toBe(storeId);
      expect(bp.socialMedia?.accounts?.some((a: any) => a.platform === 'instagram')).toBe(true);
      expect(JSON.stringify(bp.socialMedia)).not.toContain('ig_secret_token_xyz');
    } finally {
      if (fs.existsSync(bpPath)) fs.unlinkSync(bpPath);
    }

    const buyerCfg = await getBuyerStorefrontSocialConfig(storeId);
    expect(buyerCfg.storeId).toBe(storeId);
    expect(buyerCfg.connectedAccounts.some((a) => a.platform === 'instagram')).toBe(true);
    expect(JSON.stringify(buyerCfg)).not.toContain('ig_secret_token_xyz');

    const overviews = listAllSocialMediaOverviews();
    expect(overviews.some((o) => o.storeId === storeId)).toBe(true);

    expect(
      fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'buyer', 'social-media', 'route.ts'))
    ).toBe(true);
    expect(
      fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'social-media', 'route.ts'))
    ).toBe(true);
  });
});
