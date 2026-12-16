import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { isSupabaseConfigured, supabaseAdmin } from '@/lib/storage/supabase-storage';
import { resolveRuntimeDataFile, atomicWriteJsonFile, LEGACY_DOT_DATA_DIR } from '@/lib/data/runtime-paths';
import { extractStoreIdFromRequest, getTenantStoreAliases, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';

export interface WishlistRecord {
  id: string;
  storeId: string;
  userEmail: string;
  productId: string;
  title: string;
  price: number;
  basePrice: number;
  image: string;
  category: string;
  createdAt: string;
}

const FALLBACK_FILE = resolveRuntimeDataFile('wishlist.json', [
  path.join(LEGACY_DOT_DATA_DIR, 'wishlist.json'),
]);

function loadFallbackWishlist(): WishlistRecord[] {
  try {
    if (!fs.existsSync(FALLBACK_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFallbackWishlist(items: WishlistRecord[]): void {
  try {
    atomicWriteJsonFile(FALLBACK_FILE, items);
  } catch (e) {
    console.warn('[WishlistAPI] Fallback save warning:', e);
  }
}

function resolveUserEmail(request: NextRequest, body?: any): string | undefined {
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (token) {
    const verified = verifyBuyerToken(token);
    if (verified?.email) return verified.email.toLowerCase();
  }
  const { searchParams } = new URL(request.url);
  const raw = body?.email || body?.userEmail || searchParams.get('email') || '';
  return raw ? String(raw).trim().toLowerCase() : undefined;
}

export async function GET(request: NextRequest) {
  try {
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request), 'artisancrafts');
    const userEmail = resolveUserEmail(request);
    if (!userEmail) {
      return NextResponse.json({ success: true, data: [] });
    }

    const aliases = getTenantStoreAliases(storeId);
    let items: WishlistRecord[] = [];

    try {
      const dbRows = await (prisma as any).wishlistItem.findMany({
        where: { storeId: { in: aliases }, userEmail },
        orderBy: { createdAt: 'desc' },
      });
      if (Array.isArray(dbRows) && dbRows.length > 0) {
        items = dbRows.map((r: any) => ({
          ...r,
          createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
        }));
      }
    } catch {}

    if (items.length === 0 && isSupabaseConfigured() && supabaseAdmin) {
      try {
        const { data: supaRows } = await supabaseAdmin
          .from('wishlist_items')
          .select('*')
          .in('store_id', aliases)
          .eq('user_email', userEmail)
          .order('created_at', { ascending: false });
        if (Array.isArray(supaRows) && supaRows.length > 0) {
          items = supaRows.map((r: any) => ({
            id: r.id,
            storeId: r.store_id,
            userEmail: r.user_email,
            productId: r.product_id,
            title: r.title,
            price: r.price,
            basePrice: r.base_price,
            image: r.image,
            category: r.category,
            createdAt: r.created_at,
          }));
        }
      } catch {}
    }

    if (items.length === 0) {
      items = loadFallbackWishlist().filter(
        (w) => w.userEmail.toLowerCase() === userEmail && isTenantMatch(w.storeId, storeId)
      );
    }

    return NextResponse.json({ success: true, count: items.length, data: items });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request, body), 'artisancrafts');
    const userEmail = resolveUserEmail(request, body);
    const productId = String(body.productId || body.id || '').trim();
    const action = body.action || 'toggle';

    if (!userEmail || !productId) {
      return NextResponse.json(
        { success: false, error: 'userEmail and productId are required' },
        { status: 400 }
      );
    }

    const aliases = getTenantStoreAliases(storeId);
    const fallback = loadFallbackWishlist();
    const existingIdx = fallback.findIndex(
      (w) => w.userEmail.toLowerCase() === userEmail && isTenantMatch(w.storeId, storeId) && w.productId === productId
    );

    const shouldRemove = action === 'remove' || (action === 'toggle' && existingIdx >= 0);

    if (shouldRemove) {
      try {
        await (prisma as any).wishlistItem.deleteMany({
          where: { storeId: { in: aliases }, userEmail, productId },
        });
      } catch {}
      if (isSupabaseConfigured() && supabaseAdmin) {
        try {
          await supabaseAdmin
            .from('wishlist_items')
            .delete()
            .in('store_id', aliases)
            .eq('user_email', userEmail)
            .eq('product_id', productId);
        } catch {}
      }
      const next = fallback.filter(
        (w) => !(w.userEmail.toLowerCase() === userEmail && isTenantMatch(w.storeId, storeId) && w.productId === productId)
      );
      saveFallbackWishlist(next);
      return NextResponse.json({
        success: true,
        removed: true,
        data: next.filter((w) => w.userEmail.toLowerCase() === userEmail && isTenantMatch(w.storeId, storeId)),
      });
    }

    const record: WishlistRecord = {
      id: `wish_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      storeId,
      userEmail,
      productId,
      title: String(body.title || body.name || 'Artisan Creation'),
      price: Number(body.price) || 0,
      basePrice: Number(body.basePrice) || Math.round((Number(body.price) || 0) / 100),
      image: String(body.image || ''),
      category: String(body.category || 'Masterpiece'),
      createdAt: new Date().toISOString(),
    };

    try {
      await (prisma as any).wishlistItem.upsert({
        where: { storeId_userEmail_productId: { storeId, userEmail, productId } },
        update: {
          title: record.title,
          price: record.price,
          basePrice: record.basePrice,
          image: record.image,
          category: record.category,
        },
        create: {
          id: record.id,
          storeId: record.storeId,
          userEmail: record.userEmail,
          productId: record.productId,
          title: record.title,
          price: record.price,
          basePrice: record.basePrice,
          image: record.image,
          category: record.category,
        },
      });
    } catch {}

    if (isSupabaseConfigured() && supabaseAdmin) {
      try {
        await supabaseAdmin.from('wishlist_items').upsert(
          {
            id: record.id,
            store_id: record.storeId,
            user_email: record.userEmail,
            product_id: record.productId,
            title: record.title,
            price: record.price,
            base_price: record.basePrice,
            image: record.image,
            category: record.category,
          },
          { onConflict: 'store_id,user_email,product_id' }
        );
      } catch {}
    }

    if (existingIdx >= 0) {
      fallback[existingIdx] = record;
    } else {
      fallback.unshift(record);
    }
    saveFallbackWishlist(fallback);

    return NextResponse.json({
      success: true,
      removed: false,
      item: record,
      data: fallback.filter((w) => w.userEmail.toLowerCase() === userEmail && isTenantMatch(w.storeId, storeId)),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId') || searchParams.get('id') || '';
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request), 'artisancrafts');
    const userEmail = resolveUserEmail(request);

    if (!userEmail || !productId) {
      return NextResponse.json({ success: false, error: 'userEmail and productId are required' }, { status: 400 });
    }

    const aliases = getTenantStoreAliases(storeId);
    try {
      await (prisma as any).wishlistItem.deleteMany({
        where: { storeId: { in: aliases }, userEmail, productId },
      });
    } catch {}
    if (isSupabaseConfigured() && supabaseAdmin) {
      try {
        await supabaseAdmin
          .from('wishlist_items')
          .delete()
          .in('store_id', aliases)
          .eq('user_email', userEmail)
          .eq('product_id', productId);
      } catch {}
    }

    const next = loadFallbackWishlist().filter(
      (w) => !(w.userEmail.toLowerCase() === userEmail && isTenantMatch(w.storeId, storeId) && w.productId === productId)
    );
    saveFallbackWishlist(next);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
