import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { ingestLeadWebhookEvent } from '@/lib/data/lead-generation-service';

export const dynamic = 'force-dynamic';

const captureSchema = z.object({
  name: z.string().max(200).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().max(200).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Invalid email address').optional(),
  source: z.enum(['WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE_BUSINESS', 'STOREFRONT_FORM', 'AI_AGENT']).optional(),
  productInterest: z.string().max(500).optional(),
  estimatedValueInr: z.coerce.number().nonnegative().optional(),
  message: z.string().max(5000).optional(),
  question: z.string().max(2000).optional(),
  website: z.string().max(500).optional(), // honeypot — bots fill this in
});

// Lightweight in-memory throttle per IP+store (single-instance dev/prod parity with existing patterns).
const hits = new Map<string, number[]>();
function rateLimited(key: string): boolean {
  const now = Date.now();
  const windowStart = now - 60000;
  const list = (hits.get(key) || []).filter((t) => t > windowStart);
  list.push(now);
  hits.set(key, list);
  return list.length > 10;
}

export async function GET() {
  return NextResponse.json({ success: true, endpoint: 'POST /api/public/leads', capture: 'name, phone|email, productInterest, message, question' });
}

// Buyer/storefront lead capture. Respects the seller's autoCaptureFromStorefront
// config inside ingestLeadWebhookEvent; duplicates merge into the existing lead.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = captureSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues.map((i) => i.message).join('; ') }, { status: 400 });
    }
    const data = parsed.data;
    if (data.website) {
      return NextResponse.json({ success: true, message: 'Thank you! Our team will reach out shortly.' }, { status: 201 });
    }
    if (!String(data.phone || '').trim() && !String(data.email || '').trim()) {
      return NextResponse.json({ success: false, error: 'Phone or email is required.' }, { status: 400 });
    }
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request, body) || 'artisancrafts', 'artisancrafts');
    const ip = String(request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    if (rateLimited(`${ip}:${storeId}`)) {
      return NextResponse.json({ success: false, error: 'Too many submissions. Please try again shortly.' }, { status: 429 });
    }
    const res = await ingestLeadWebhookEvent(storeId, {
      type: 'lead_capture',
      name: data.name,
      phone: data.phone,
      email: data.email,
      source: data.source || 'STOREFRONT_FORM',
      productInterest: data.productInterest,
      estimatedValueInr: data.estimatedValueInr,
      message: data.message,
      question: data.question,
    });
    return NextResponse.json(
      { success: true, captured: res.captured, deduplicated: Boolean(res.deduplicated), message: 'Thank you! Our team will reach out shortly.' },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[POST /api/public/leads] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Lead capture failed' }, { status: 400 });
  }
}
