import { NextRequest, NextResponse } from 'next/server';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { prisma } from '@/lib/prisma';
import { findWarranty, listBuyerWarranties, requestWarrantyService, withStatus } from '@/lib/data/warranty-service';

export const dynamic = 'force-dynamic';

function resolveEmail(request: NextRequest, body?: any): string {
  let email = String(body?.email || new URL(request.url).searchParams.get('email') || '').trim().toLowerCase();
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  if (bearer) {
    const verified = verifyBuyerToken(bearer);
    if (verified?.email) email = verified.email.toLowerCase();
  }
  return email;
}

// GET /api/buyer/warranties?email= — vault derived from delivered orders ×
// seller product warranty specs (auto-synced silently).
export async function GET(request: NextRequest) {
  try {
    const email = resolveEmail(request);
    if (!email) return NextResponse.json({ success: true, warranties: [] });
    const warranties = await listBuyerWarranties(email);
    const names = new Map<string, string>();
    try {
      const stores = await prisma.store.findMany({ select: { id: true, slug: true, name: true } });
      for (const s of stores as any[]) {
        if (s.id) names.set(String(s.id), s.name);
        if (s.slug) names.set(String(s.slug), s.name);
      }
    } catch {}
    const shaped = warranties.map((w: any) => ({
      ...w,
      storeName: names.get(String(w.storeId || '')) || names.get(String(w.storeId || '').replace(/^store_/, '')) || w.storeId,
    }));
    return NextResponse.json(
      { success: true, count: shaped.length, warranties: shaped },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load warranties' }, { status: 500 });
  }
}

// POST /api/buyer/warranties { action:'request_service', warrantyId, serviceType, issue, email }
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    if (String(body.action || '') !== 'request_service') {
      return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
    }
    const email = resolveEmail(request, body);
    const warrantyId = String(body.warrantyId || '');
    const existing = warrantyId ? findWarranty(warrantyId) : null;
    if (!existing) return NextResponse.json({ success: false, error: 'Warranty not found' }, { status: 404 });
    if (email && existing.customerEmail !== email) {
      return NextResponse.json({ success: false, error: 'Warranty does not belong to this buyer' }, { status: 403 });
    }
    const updated = requestWarrantyService(warrantyId, {
      serviceType: String(body.serviceType || 'SERVICE'),
      issue: String(body.issue || ''),
    });
    return NextResponse.json({ success: true, warranty: withStatus(updated) }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to register claim' }, { status: 400 });
  }
}
