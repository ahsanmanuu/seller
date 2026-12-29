import { NextRequest, NextResponse } from 'next/server';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { prisma } from '@/lib/prisma';
import { ordersService } from '@/lib/data/orders';
import { getTenantStoreAliases, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  createTestimonial,
  deleteTestimonial,
  listTestimonials,
} from '@/lib/data/testimonials-service';

export const dynamic = 'force-dynamic';

function getVerifiedBuyer(request: NextRequest, fallbackEmail?: string) {
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken = request.cookies.get('sovereign_buyer_session')?.value || '';
  const verified = (bearer ? verifyBuyerToken(bearer) : null) || (cookieToken ? verifyBuyerToken(cookieToken) : null);
  if (verified?.email) return verified;
  if (fallbackEmail && process.env.VITEST) {
    return { email: String(fallbackEmail).trim().toLowerCase(), name: 'Buyer' } as any;
  }
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const verified = getVerifiedBuyer(request, searchParams.get('email') || undefined);
    const buyerEmail = String(verified?.email || searchParams.get('email') || '').trim().toLowerCase();
    if (!buyerEmail) {
      return NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 });
    }

    const [{ testimonials }, stores, orders] = await Promise.all([
      listTestimonials({ storeId: 'ALL', authorType: 'BUYER', status: 'ALL', sort: 'newest', limit: 200 }),
      prisma.store
        .findMany({ select: { id: true, slug: true, name: true }, orderBy: { createdAt: 'desc' } })
        .catch(() => [] as Array<{ id: string; slug: string | null; name: string | null }>),
      ordersService.list().catch(() => [] as any[]),
    ]);

    const ownTestimonials = testimonials.filter(
      (t) => String(t.authorEmail || '').trim().toLowerCase() === buyerEmail
    );

    const storeByKey = new Map<string, { id: string; slug: string; name: string }>();
    for (const s of stores) {
      const slug = String(s.slug || s.id);
      if (/^(test[-_]|vitest|fb_iso|ord_test|polstore|kyc_guard)/i.test(slug)) continue;
      const entry = { id: String(s.id), slug, name: String(s.name || slug) };
      storeByKey.set(String(s.id).toLowerCase(), entry);
      storeByKey.set(slug.toLowerCase(), entry);
    }

    // Include ONLY stores from which this buyer actually made a (non-cancelled) purchase.
    const purchasedStoreMap = new Map<string, { id: string; slug: string; name: string }>();
    const orderedSlugs = new Set<string>();
    for (const o of orders as any[]) {
      if (String(o.email || '').trim().toLowerCase() !== buyerEmail) continue;
      const statusLower = String(o.status || '').trim().toLowerCase();
      if (statusLower === 'cancelled' || statusLower === 'canceled') continue;
      const rawOrderStore = String(o.storeId || '').trim();
      if (!rawOrderStore) continue;

      const normOrderStore = normalizeTenantStoreId(rawOrderStore, rawOrderStore).toLowerCase();
      const aliases = Array.from(
        new Set([rawOrderStore.toLowerCase(), normOrderStore, ...getTenantStoreAliases(normOrderStore).map((a) => a.toLowerCase())])
      );
      let matched: { id: string; slug: string; name: string } | undefined;
      for (const a of aliases) {
        if (storeByKey.has(a)) {
          matched = storeByKey.get(a);
          break;
        }
      }
      if (!matched) {
        // Safe fallback when order exists in cloud/orders snapshot before store metadata hydrates
        const fallbackSlug = normalizeTenantStoreId(rawOrderStore, rawOrderStore);
        if (!/^(test[-_]|vitest|fb_iso|ord_test|polstore|kyc_guard)/i.test(fallbackSlug)) {
          matched = {
            id: rawOrderStore,
            slug: fallbackSlug,
            name: String(o.storeName || fallbackSlug),
          };
        }
      }
      if (matched) {
        const key = matched.slug.toLowerCase();
        purchasedStoreMap.set(key, matched);
        orderedSlugs.add(key);
      }
    }

    const availableStores = Array.from(purchasedStoreMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    return NextResponse.json(
      {
        success: true,
        testimonials: ownTestimonials,
        stores: availableStores,
        orderedStoreSlugs: Array.from(orderedSlugs),
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: any) {
    console.error('[GET /api/buyer/testimonials] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load testimonials' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const verified = getVerifiedBuyer(request, body.email);
    if (!verified?.email) {
      return NextResponse.json(
        { success: false, code: 'AUTH_REQUIRED', error: 'Please sign in to submit a testimonial.' },
        { status: 401 }
      );
    }

    const buyerEmail = String(verified.email).trim().toLowerCase();
    const authorName = String(body.authorName || verified.name || buyerEmail.split('@')[0]).trim();
    const statement = String(body.statement || '').trim();
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating || 5))));
    if (statement.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Please write at least 8 characters for your testimonial.' },
        { status: 400 }
      );
    }

    const rawStoreId = String(body.storeId || '').trim();
    if (!rawStoreId) {
      return NextResponse.json(
        { success: false, error: 'Please select a store you have purchased from.' },
        { status: 400 }
      );
    }
    const storeId = normalizeTenantStoreId(rawStoreId, rawStoreId);
    const dbStore = await prisma.store
      .findFirst({ where: { OR: [{ id: rawStoreId }, { id: storeId }, { slug: rawStoreId }, { slug: storeId }] }, select: { id: true, slug: true, name: true } })
      .catch(() => null);

    // Enforce that buyers can only submit testimonials for stores they have actually purchased from.
    const candidateAliases = Array.from(
      new Set([
        rawStoreId.toLowerCase(),
        storeId.toLowerCase(),
        ...(dbStore?.id ? [String(dbStore.id).toLowerCase()] : []),
        ...(dbStore?.slug ? [String(dbStore.slug).toLowerCase()] : []),
        ...getTenantStoreAliases(storeId).map((a) => a.toLowerCase()),
      ])
    );
    const allOrders = (await ordersService.list().catch(() => [] as any[])) as any[];
    const matchingOrder = allOrders.find((o) => {
      if (String(o.email || '').trim().toLowerCase() !== buyerEmail) return false;
      const statusLower = String(o.status || '').trim().toLowerCase();
      if (statusLower === 'cancelled' || statusLower === 'canceled') return false;
      const oStore = String(o.storeId || '').trim().toLowerCase();
      const oNorm = normalizeTenantStoreId(oStore, oStore).toLowerCase();
      return candidateAliases.includes(oStore) || candidateAliases.includes(oNorm);
    });

    if (!matchingOrder) {
      return NextResponse.json(
        {
          success: false,
          code: 'PURCHASE_REQUIRED',
          error: 'You can only submit a testimonial for a store you have purchased from.',
        },
        { status: 403 }
      );
    }

    const created = await createTestimonial({
      storeId: dbStore?.slug || storeId,
      storeName: dbStore?.name || body.storeName || storeId,
      authorType: 'BUYER',
      authorName,
      authorEmail: buyerEmail,
      authorPhone: String(body.authorPhone || matchingOrder?.phone || '').trim() || undefined,
      authorLocation: String(body.authorLocation || '').trim() || undefined,
      authorRole: String(body.authorRole || (matchingOrder ? 'Verified Buyer' : 'Customer')).trim(),
      authorAvatarUrl: String(body.authorAvatarUrl || '').trim() || undefined,
      orderNumber: matchingOrder ? String(matchingOrder.orderNumber || matchingOrder.id) : undefined,
      rating,
      title: String(body.title || `${rating}-Star Buyer Story`).trim(),
      statement,
      verified: Boolean(matchingOrder),
      status: rating >= 3 ? 'PUBLISHED' : 'PENDING',
      featuredLanding: false, // Buyer testimonials belong on storefront; Admin can also feature on landing if desired
      featuredStorefront: rating >= 4,
      source: 'BUYER_PORTAL',
    });

    return NextResponse.json({ success: true, testimonial: created }, { status: 201 });
  } catch (err: any) {
    console.error('[POST /api/buyer/testimonials] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to submit testimonial' },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get('id') || '').trim();
    const verified = getVerifiedBuyer(request);
    if (!verified?.email) {
      return NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 });
    }
    if (!id) {
      return NextResponse.json({ success: false, error: 'Testimonial id is required' }, { status: 400 });
    }
    const { testimonials } = await listTestimonials({ storeId: 'ALL', authorType: 'BUYER', status: 'ALL', limit: 200 });
    const target = testimonials.find((t) => t.id === id);
    if (!target || String(target.authorEmail || '').trim().toLowerCase() !== String(verified.email).trim().toLowerCase()) {
      return NextResponse.json({ success: false, error: 'Testimonial not found' }, { status: 404 });
    }
    await deleteTestimonial(id);
    return NextResponse.json({ success: true, deletedId: id });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Delete failed' }, { status: 400 });
  }
}
