import { NextRequest, NextResponse } from 'next/server';
import { generateBlueprintPipeline } from '@/lib/ai/generate-blueprint';
import { resolveCategoryKey, TemplateCategory } from '@/lib/ai/fallback-templates';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const answers = body.answers || {};
    const storeId = body.storeId;
    const provider = body.provider;

    const result = await generateBlueprintPipeline({
      answers,
      storeId,
      provider,
    });

    return NextResponse.json(
      {
        success: true,
        blueprint: result.blueprint,
        source: result.source,
        provider: result.provider,
        category: result.category,
        savedRecordId: result.savedRecordId,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[API /api/ai/generate-blueprint] Generation error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to generate StoreBlueprint.',
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const categoryParam = url.searchParams.get('category') || 'general';
  const resolved = resolveCategoryKey(categoryParam);

  const availableCategories: TemplateCategory[] = [
    'fashion',
    'beauty',
    'electronics',
    'grocery',
    'furniture',
    'jewelry',
    'fitness',
    'books',
    'toys',
    'general',
  ];

  return NextResponse.json({
    status: 'ok',
    endpoint: '/api/ai/generate-blueprint',
    availableCategories,
    resolvedCategory: resolved,
  });
}

