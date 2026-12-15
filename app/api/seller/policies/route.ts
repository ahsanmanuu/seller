import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { policyService, NormalizedPolicyHub, getPolicyVersion, listPolicyVersions } from '@/lib/data/policy-service';
import { getPolicyAcceptanceStats } from '@/lib/data/policy-acceptances';
import { blueprintStorage } from '@/lib/data/blueprint-storage';
import { publishStorefront } from '@/lib/generator/publish';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import { resolveSellerTargetStoreId } from '@/lib/auth/seller-auth';

export const dynamic = 'force-dynamic';

async function resolveStoreInfo(requestedStoreId?: string) {
  const normalizedRequested = normalizeTenantStoreId(requestedStoreId || 'artisancrafts', 'artisancrafts');
  let storeId = normalizedRequested;
  let storeName = normalizedRequested === 'artisancrafts' ? 'ArtisanCrafts' : normalizedRequested;
  let storeSlug = normalizedRequested;
  let blueprint: any = null;

  try {
    const res = await blueprintStorage.load({ storeId: normalizedRequested });
    if (res.success && res.data) {
      storeId = res.data.storeId || storeId;
      blueprint = res.data.blueprint;
      storeName = blueprint?.store?.name || res.data.storeName || storeName;
      storeSlug = normalizeTenantStoreId(blueprint?.store?.slug || storeId, normalizedRequested);
    }
  } catch (err) {
    console.warn('[api/seller/policies] Error loading blueprint:', err);
  }

  const baseDir = path.resolve(process.cwd(), 'published');
  const isPublished = fs.existsSync(path.join(baseDir, storeSlug, 'index.html'));
  const publishedUrl = isPublished ? `/published/${storeSlug}/index.html` : '/preview/index.html';

  return { storeId, storeName, storeSlug, blueprint, isPublished, publishedUrl };
}

async function syncBuilderAndRepublish(storeInfo: Awaited<ReturnType<typeof resolveStoreInfo>>, hub: NormalizedPolicyHub) {
  let blueprintSynced = false;
  let republished = false;
  let pagesGenerated: string[] = [];

  if (!storeInfo.blueprint) {
    return { blueprintSynced, republished, pagesGenerated };
  }

  try {
    const bp = JSON.parse(JSON.stringify(storeInfo.blueprint));
    let modified = false;

    const walkAndSyncFaq = (nodes: any[]) => {
      if (!Array.isArray(nodes)) return;
      for (const node of nodes) {
        if (node?.type === 'faq') {
          node.props = {
            ...(node.props || {}),
            title: hub.faqTitle || 'Frequently Asked Questions',
            items: (hub.faqItems || []).map((f) => ({
              question: f.question,
              answer: f.answer,
              category: f.category || 'General',
            })),
          };
          modified = true;
        }
        if (Array.isArray(node?.children)) {
          walkAndSyncFaq(node.children);
        }
      }
    };

    if (Array.isArray(bp.pages)) {
      for (const page of bp.pages) {
        if (Array.isArray(page.sections)) {
          walkAndSyncFaq(page.sections);
        }
      }
    }

    if (modified) {
      const saveRes = await blueprintStorage.save({
        storeId: storeInfo.storeId,
        blueprint: bp,
      });
      blueprintSynced = saveRes.success;
    } else {
      blueprintSynced = true;
    }

    const pubRes = await publishStorefront({
      blueprint: bp,
      storeId: storeInfo.storeSlug,
    });
    if (pubRes.success) {
      republished = true;
      pagesGenerated = pubRes.pagesGenerated || [];
    }
  } catch (err) {
    console.warn('[api/seller/policies] Builder/publish sync warning:', err);
  }

  return { blueprintSynced, republished, pagesGenerated };
}

export async function GET(request: NextRequest) {
  try {
    const requestedStoreId = resolveSellerTargetStoreId(request, undefined, 'artisancrafts');
    const storeInfo = await resolveStoreInfo(requestedStoreId);

    const sp = request.nextUrl.searchParams;
    if (sp.get('versions') === '1') {
      return NextResponse.json({ success: true, storeId: storeInfo.storeSlug, versions: listPolicyVersions(storeInfo.storeSlug) });
    }
    if (sp.get('version')) {
      const snapshot = getPolicyVersion(storeInfo.storeSlug, Number(sp.get('version')));
      if (!snapshot) {
        return NextResponse.json({ success: false, error: 'Policy version not found.' }, { status: 404 });
      }
      return NextResponse.json({ success: true, storeId: storeInfo.storeSlug, version: snapshot.version, savedAt: snapshot.savedAt, data: snapshot.hub });
    }
    if (sp.get('acceptances') === '1') {
      return NextResponse.json({ success: true, storeId: storeInfo.storeSlug, acceptances: getPolicyAcceptanceStats(storeInfo.storeSlug) });
    }

    const hub = await policyService.get(storeInfo.storeSlug);

    return NextResponse.json({
      success: true,
      data: hub,
      store: {
        id: storeInfo.storeId,
        slug: storeInfo.storeSlug,
        name: storeInfo.storeName,
        isPublished: storeInfo.isPublished,
        publishedUrl: storeInfo.publishedUrl,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load store policies.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const requestedStoreId = resolveSellerTargetStoreId(request, body, 'artisancrafts');
    const storeInfo = await resolveStoreInfo(requestedStoreId);

    if (String(body.action || '') === 'restore_version') {
      const restored = await policyService.restoreVersion(storeInfo.storeSlug, Number(body.version));
      if (!restored) {
        return NextResponse.json({ success: false, error: 'Policy version not found.' }, { status: 404 });
      }
      const syncRes = await syncBuilderAndRepublish(storeInfo, restored.hub);
      return NextResponse.json({
        success: true,
        data: restored.hub,
        version: restored.version,
        sync: { supabaseSynced: restored.supabaseSynced, ...syncRes },
        store: {
          id: storeInfo.storeId,
          slug: storeInfo.storeSlug,
          name: storeInfo.storeName,
          publishedUrl: storeInfo.publishedUrl,
        },
      });
    }

    const { storeId: _ignore, action: _action, ...policyPayload } = body;
    const { hub, supabaseSynced, version } = await policyService.save(storeInfo.storeSlug, policyPayload);
    const syncRes = await syncBuilderAndRepublish(storeInfo, hub);

    return NextResponse.json({
      success: true,
      data: hub,
      version,
      sync: {
        supabaseSynced,
        ...syncRes,
      },
      store: {
        id: storeInfo.storeId,
        slug: storeInfo.storeSlug,
        name: storeInfo.storeName,
        publishedUrl: storeInfo.publishedUrl,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to save store policies.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  return POST(request);
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    let body: any = {};
    try {
      body = await request.json();
    } catch {}

    const storeIdParam = resolveSellerTargetStoreId(request, body, 'artisancrafts');
    const tab = body.tab || searchParams.get('tab');
    const clauseId = body.clauseId || searchParams.get('clauseId');
    const faqId = body.faqId || searchParams.get('faqId');
    const customId = body.customId || searchParams.get('customId');

    const storeInfo = await resolveStoreInfo(storeIdParam);
    const current = await policyService.get(storeInfo.storeSlug);
    const patch: Record<string, any> = {};

    if (faqId) {
      patch.faqItems = current.faqItems.filter((item) => item.id !== faqId);
    } else if (customId) {
      patch.customSections = current.customSections.filter(
        (sec) => sec.id !== customId && sec.slug !== customId
      );
    } else if (clauseId && tab) {
      if (tab === 'privacy') {
        patch.privacyClauses = current.privacyClauses.filter((c) => c.id !== clauseId);
      } else if (tab === 'transit') {
        patch.transitClauses = current.transitClauses.filter((c) => c.id !== clauseId);
      } else if (tab === 'terms') {
        patch.termsClauses = current.termsClauses.filter((c) => c.id !== clauseId);
      }
    } else {
      return NextResponse.json(
        { success: false, error: 'Missing faqId, customId, or tab+clauseId to delete.' },
        { status: 400 }
      );
    }

    const { hub, supabaseSynced } = await policyService.save(storeInfo.storeSlug, patch);
    const syncRes = await syncBuilderAndRepublish(storeInfo, hub);

    return NextResponse.json({
      success: true,
      data: hub,
      sync: {
        supabaseSynced,
        ...syncRes,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete policy item.' },
      { status: 500 }
    );
  }
}
