import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  bulkCreateSocialPosts,
  deleteSocialMediaAsset,
  deleteSocialPost,
  duplicateSocialPost,
  getSocialMediaHub,
  ingestSocialWebhookEvent,
  markSocialMessageRead,
  processDueScheduledSocialPosts,
  reactToSocialPost,
  registerSocialMediaAsset,
  replyToSocialComment,
  replyToSocialMessage,
  saveSocialAccountConfig,
  syncSocialMediaToSellerPublishedStores,
  updateSocialPost,
  updateSocialTrackingConfig,
  generateAiSocialPostDraft,
  trackSocialPurchaseClick,
} from '@/lib/data/social-media-service';

export const dynamic = 'force-dynamic';

// Signed seller cookie wins over client-supplied storeId (existing demo fallback
// retained only when no valid seller session is present).
function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    return normalizeTenantStoreId(cookieStore);
  }
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') {
    return explicit;
  }
  return explicit || 'artisancrafts';
}

const platformSchema = z.enum(['whatsapp', 'facebook', 'instagram', 'youtube', 'google_business']);
const mediaTypeSchema = z.enum(['PHOTO', 'VIDEO', 'TEXT', 'PRODUCT']);
const statusSchema = z.enum(['PUBLISHED', 'SCHEDULED', 'DRAFT']);

const postItemSchema = z.object({
  platforms: z.array(platformSchema).optional(),
  platform: platformSchema.optional(),
  mediaType: mediaTypeSchema.optional(),
  title: z.string().max(300).optional(),
  caption: z.string().max(5000).optional(),
  mediaUrl: z.string().max(4000).optional(),
  productId: z.string().max(200).optional(),
  productTitle: z.string().max(300).optional(),
  productPriceInr: z.coerce.number().nonnegative().optional(),
  purchaseLink: z.string().max(4000).optional(),
  aiGenerated: z.boolean().optional(),
  status: statusSchema.optional(),
  scheduledFor: z.string().max(100).optional(),
});

function badRequest(error: unknown) {
  const message = error instanceof z.ZodError ? error.issues.map((i) => i.message).join('; ') : (error as any)?.message || 'Social media operation failed';
  return NextResponse.json({ success: false, error: message }, { status: 400 });
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const sp = request.nextUrl.searchParams;
    const hub = await getSocialMediaHub(storeId, {
      platform: sp.get('platform') || 'all',
      status: sp.get('status') || 'all',
      search: sp.get('search') || '',
    });
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/social-media] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load social media hub' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || 'save_tracking').trim();

    if (action === 'save_account') {
      const parsed = z.object({ platform: platformSchema }).safeParse(body);
      if (!parsed.success) return badRequest(parsed.error);
      const res = await saveSocialAccountConfig(storeId, {
        platform: body.platform,
        mode: body.mode,
        connected: body.connected,
        handleOrUrl: body.handleOrUrl,
        accountId: body.accountId,
        accessToken: body.accessToken,
        mcpEndpoint: body.mcpEndpoint,
      });
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'save_tracking') {
      const res = await updateSocialTrackingConfig(storeId, {
        metaPixelId: body.metaPixelId,
        googleAnalyticsId: body.googleAnalyticsId,
        autoSyncCatalog: body.autoSyncCatalog,
        showStorefrontWidget: body.showStorefrontWidget,
        autoSyncPublishedStores: body.autoSyncPublishedStores,
      });
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'create_post' || action === 'bulk_post' || action === 'import_posts') {
      const rawItems = Array.isArray(body.items) ? body.items : [body];
      const parsed = z.array(postItemSchema).safeParse(rawItems);
      if (!parsed.success) return badRequest(parsed.error);
      const res = await bulkCreateSocialPosts(storeId, parsed.data as any);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'update_post') {
      if (!body.postId) return badRequest(new Error('postId is required.'));
      const parsed = postItemSchema.omit({ platforms: true }).safeParse(body);
      if (!parsed.success) return badRequest(parsed.error);
      const res = await updateSocialPost(storeId, String(body.postId), parsed.data as any);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'publish_post') {
      if (!body.postId) return badRequest(new Error('postId is required.'));
      const res = await updateSocialPost(storeId, String(body.postId), { status: 'PUBLISHED' });
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'delete_post') {
      if (!body.postId) return badRequest(new Error('postId is required.'));
      const res = await deleteSocialPost(storeId, String(body.postId));
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'duplicate_post') {
      if (!body.postId) return badRequest(new Error('postId is required.'));
      const parsed = statusSchema.safeParse(body.asStatus || 'DRAFT');
      if (!parsed.success) return badRequest(parsed.error);
      const res = await duplicateSocialPost(storeId, String(body.postId), parsed.data);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'reply_comment') {
      const res = await replyToSocialComment(storeId, body.postId, body.commentId, body.replyText);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'reply_message') {
      const res = await replyToSocialMessage(storeId, body.messageId, body.replyText);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'mark_message_read') {
      const res = await markSocialMessageRead(storeId, body.messageId ? String(body.messageId) : undefined);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'register_media') {
      const parsed = z.object({
        url: z.string().min(1).max(4000),
        kind: z.enum(['IMAGE', 'VIDEO', 'OTHER']).optional(),
        fileName: z.string().max(500).optional(),
        mimeType: z.string().max(200).optional(),
      }).safeParse(body);
      if (!parsed.success) return badRequest(parsed.error);
      const res = await registerSocialMediaAsset(storeId, parsed.data);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'delete_media') {
      if (!body.assetId) return badRequest(new Error('assetId is required.'));
      const res = await deleteSocialMediaAsset(storeId, String(body.assetId));
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'react_post') {
      const res = await reactToSocialPost(storeId, body.postId, body.reaction === 'dislike' ? 'dislike' : 'like');
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'ai_generate_post') {
      const parsed = z.object({
        mediaType: mediaTypeSchema.optional(),
        platform: platformSchema.optional(),
      }).safeParse(body);
      if (!parsed.success) return badRequest(parsed.error);
      const draft = await generateAiSocialPostDraft(storeId, {
        mediaType: body.mediaType,
        platform: body.platform,
        productId: body.productId,
        productTitle: body.productTitle,
        productPriceInr: body.productPriceInr ? Number(body.productPriceInr) : undefined,
        topic: body.topic,
      });
      return NextResponse.json({ success: true, draft });
    }

    if (action === 'track_purchase_click') {
      const res = await trackSocialPurchaseClick(storeId, body.postId, Boolean(body.simulateConversion));
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncSocialMediaToSellerPublishedStores(storeId);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, syncedSlugs, ...hub });
    }

    if (action === 'process_scheduled') {
      const publishedCount = await processDueScheduledSocialPosts(storeId);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, publishedCount, ...hub });
    }

    if (action === 'webhook_event') {
      const res = await ingestSocialWebhookEvent(storeId, body.event);
      const hub = await getSocialMediaHub(storeId);
      return NextResponse.json({ success: true, ...res, ...hub });
    }

    return NextResponse.json({ success: false, error: 'Unsupported social media action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/social-media] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Social media operation failed' },
      { status: 400 }
    );
  }
}
