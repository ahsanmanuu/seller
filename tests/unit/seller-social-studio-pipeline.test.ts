import { describe, expect, it } from 'vitest';
import {
  bulkCreateSocialPosts,
  deleteSocialMediaAsset,
  deleteSocialPost,
  duplicateSocialPost,
  getSocialMediaHub,
  ingestSocialWebhookEvent,
  markSocialMessageRead,
  processDueScheduledSocialPosts,
  registerSocialMediaAsset,
  replyToSocialMessage,
  saveSocialAccountConfig,
  subscribeSocialMedia,
  updateSocialPost,
} from '@/lib/data/social-media-service';

const uniq = (p: string) => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

describe('Social Media Studio pipeline (seller -> builder/published -> buyer/admin)', () => {
  it('scheduled/draft posts start with zero metrics and flip to published when due', async () => {
    const storeId = uniq('soc_sched');
    const past = new Date(Date.now() - 1000).toISOString();
    const created = await bulkCreateSocialPosts(storeId, [
      { platform: 'instagram', title: 'Due Reel', caption: 'ship it', status: 'SCHEDULED', scheduledFor: past },
      { platform: 'instagram', title: 'Future Reel', caption: 'later', status: 'SCHEDULED', scheduledFor: new Date(Date.now() + 86400000).toISOString() },
      { platform: 'instagram', title: 'Draft Idea', caption: 'wip', status: 'DRAFT' },
    ]);
    const due = created.createdPosts.find((p) => p.title === 'Due Reel')!;
    expect(due.likes).toBe(0);
    expect(due.reach).toBe(0);
    expect(due.viralProbabilityScore).toBe(0);

    const flipped = await processDueScheduledSocialPosts(storeId);
    expect(flipped).toBe(1);

    const hub = await getSocialMediaHub(storeId);
    const dueAfter = hub.state.posts.find((p) => p.id === due.id)!;
    expect(dueAfter.status).toBe('PUBLISHED');
    expect(hub.kpis.scheduledCount).toBe(1);
    expect(hub.kpis.draftCount).toBe(1);
  });

  it('edits, publishes, duplicates and deletes posts', async () => {
    const storeId = uniq('soc_crud');
    const created = await bulkCreateSocialPosts(storeId, [
      { platform: 'facebook', title: 'Old Title', caption: 'old caption', status: 'DRAFT' },
    ]);
    const post = created.createdPosts[0];

    const edited = await updateSocialPost(storeId, post.id, { title: 'New Title', caption: 'new caption', mediaUrl: 'https://cdn.example.com/a.jpg' });
    expect(edited.post.title).toBe('New Title');

    const hubAfterEdit = await getSocialMediaHub(storeId);
    expect(hubAfterEdit.state.mediaAssets.some((a) => a.url === 'https://cdn.example.com/a.jpg')).toBe(true);

    const published = await updateSocialPost(storeId, post.id, { status: 'PUBLISHED' });
    expect(published.post.status).toBe('PUBLISHED');
    expect(published.post.reach).toBeGreaterThan(0);

    const copy = await duplicateSocialPost(storeId, post.id);
    expect(copy.post.id).not.toBe(post.id);
    expect(copy.post.status).toBe('DRAFT');
    expect(copy.post.likes).toBe(0);

    const removed = await deleteSocialPost(storeId, copy.post.id);
    expect(removed.deletedPostId).toBe(copy.post.id);
    const hub = await getSocialMediaHub(storeId);
    expect(hub.state.posts.some((p) => p.id === copy.post.id)).toBe(false);
  });

  it('validates platforms, empty replies and media library register/delete', async () => {
    const storeId = uniq('soc_val');
    await expect(
      bulkCreateSocialPosts(storeId, [{ platform: 'myspace' as any, title: 'x', caption: 'y' }])
    ).rejects.toThrow(/Unsupported social platform/);

    const hub = await getSocialMediaHub(storeId);
    await expect(replyToSocialMessage(storeId, hub.state.messages[0].id, '   ')).rejects.toThrow(/Reply text is required/);

    const reg = await registerSocialMediaAsset(storeId, { url: 'https://cdn.example.com/clip.mp4', fileName: 'clip.mp4', mimeType: 'video/mp4' });
    expect(reg.asset.kind).toBe('VIDEO');
    const del = await deleteSocialMediaAsset(storeId, reg.asset.id);
    expect(del.deletedAssetId).toBe(reg.asset.id);
  });

  it('marks messages read without pretending a reply was sent, and notifies subscribers on save', async () => {
    const storeId = uniq('soc_read');
    const seen: string[] = [];
    const unsub = subscribeSocialMedia(storeId, (id) => seen.push(id));
    try {
      const before = await getSocialMediaHub(storeId);
      const unreadBefore = before.kpis.unreadMessagesCount;
      const res = await markSocialMessageRead(storeId, before.state.messages[0].id);
      expect(res.updatedCount).toBe(1);
      const after = await getSocialMediaHub(storeId);
      expect(after.kpis.unreadMessagesCount).toBe(unreadBefore - 1);
      expect(after.state.messages[0].status).toBe('UNREAD');
      expect(after.state.messages[0].readAt).toBeTruthy();
      expect(after.state.revision).toBeGreaterThan(before.state.revision);
      expect(seen).toContain(storeId);
    } finally {
      unsub();
    }
  });

  it('ingests webhook comment/message/metric/follower events into the same hub state', async () => {
    const storeId = uniq('soc_hook');
    const created = await bulkCreateSocialPosts(storeId, [
      { platform: 'instagram', title: 'Hook Post', caption: 'caption' },
    ]);
    const postId = created.createdPosts[0].id;

    const c = await ingestSocialWebhookEvent(storeId, {
      type: 'comment', platform: 'instagram', postId, author: '@buyer1', text: 'Is COD available?', sentiment: 'QUESTION',
    });
    expect(c.post?.comments[0].text).toBe('Is COD available?');
    expect(c.post?.commentsCount).toBe(1);

    const m = await ingestSocialWebhookEvent(storeId, {
      type: 'message', platform: 'whatsapp', senderName: 'Buyer', senderHandle: '+919999999999', text: 'Bulk price please',
    });
    expect(m.message?.status).toBe('UNREAD');

    const met = await ingestSocialWebhookEvent(storeId, { type: 'metric', postId, likes: 9999, clicks: 5 });
    expect(met.post?.likes).toBeGreaterThanOrEqual(9999);
    expect(met.post?.clicks).toBe(created.createdPosts[0].clicks + 5);

    await ingestSocialWebhookEvent(storeId, { type: 'follower_sync', platform: 'instagram', followerCount: 12000 });
    const hub = await getSocialMediaHub(storeId);
    expect(hub.state.accounts.find((a) => a.platform === 'instagram')?.followerCount).toBe(12000);
    expect(hub.state.lastWebhookAt).toBeTruthy();
  });

  it('never returns a raw access token from saveSocialAccountConfig', async () => {
    const storeId = uniq('soc_tok');
    const res = await saveSocialAccountConfig(storeId, {
      platform: 'instagram',
      connected: true,
      accessToken: 'ig-live-secret-123456',
    });
    expect((res.account as any).accessToken).toBeUndefined();
    expect(res.account.hasToken).toBe(true);
    expect(res.account.accessTokenMasked).not.toContain('live-secret');
  });
});
