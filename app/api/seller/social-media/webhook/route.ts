import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';
import { ingestSocialWebhookEvent } from '@/lib/data/social-media-service';

export const dynamic = 'force-dynamic';

const platformSchema = z.enum(['whatsapp', 'facebook', 'instagram', 'youtube', 'google_business']);

const eventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('comment'),
    platform: platformSchema,
    postId: z.string().optional(),
    author: z.string().min(1).max(200),
    text: z.string().min(1).max(5000),
    sentiment: z.enum(['POSITIVE', 'NEUTRAL', 'QUESTION']).optional(),
  }),
  z.object({
    type: z.literal('message'),
    platform: platformSchema,
    senderName: z.string().min(1).max(200),
    senderHandle: z.string().max(200).optional(),
    text: z.string().min(1).max(5000),
  }),
  z.object({
    type: z.literal('reaction'),
    platform: platformSchema.optional(),
    postId: z.string().min(1),
    reaction: z.enum(['like', 'dislike']),
    count: z.coerce.number().int().positive().max(100000).optional(),
  }),
  z.object({
    type: z.literal('metric'),
    platform: platformSchema.optional(),
    postId: z.string().min(1),
    likes: z.coerce.number().nonnegative().optional(),
    shares: z.coerce.number().nonnegative().optional(),
    reach: z.coerce.number().nonnegative().optional(),
    clicks: z.coerce.number().nonnegative().optional(),
  }),
  z.object({
    type: z.literal('follower_sync'),
    platform: platformSchema,
    followerCount: z.coerce.number().nonnegative(),
    handleOrUrl: z.string().max(1000).optional(),
    accountId: z.string().max(500).optional(),
  }),
]);

function webhookAuthorized(request: NextRequest): boolean {
  const configured = String(process.env.SOCIAL_WEBHOOK_SECRET || '').trim();
  if (!configured) return process.env.NODE_ENV !== 'production';
  const header = String(request.headers.get('x-social-webhook-secret') || '').trim();
  const auth = String(request.headers.get('authorization') || '').trim();
  const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const provided = header || bearer;
  if (!provided) return false;
  const a = Buffer.from(configured);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function GET() {
  return NextResponse.json({
    success: true,
    configured: Boolean(String(process.env.SOCIAL_WEBHOOK_SECRET || '').trim()),
    events: ['comment', 'message', 'reaction', 'metric', 'follower_sync'],
  });
}

// Platform/API/MCP and buyer-side ingestion point. Body: { storeId, event } or the event itself with ?storeId=.
export async function POST(request: NextRequest) {
  if (!webhookAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Webhook authentication required', code: 'WEBHOOK_UNAUTHORIZED' }, { status: 401 });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const rawEvent = body?.event && typeof body.event === 'object' ? body.event : body;
    const parsed = eventSchema.safeParse(rawEvent);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }
    const storeId = extractStoreIdFromRequest(request, body) || 'artisancrafts';
    const res = await ingestSocialWebhookEvent(storeId, parsed.data as any);
    return NextResponse.json({ success: true, ...res });
  } catch (err: any) {
    console.error('[POST /api/seller/social-media/webhook] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Webhook ingestion failed' }, { status: 400 });
  }
}
