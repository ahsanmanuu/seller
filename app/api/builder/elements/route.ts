import { NextRequest, NextResponse } from 'next/server';
import { BOOTSTRAP_CATALOG, BOOTSTRAP_CATEGORIES } from '@/lib/data/bootstrap-catalog';
import {
  getCustomHtmlComponents,
  saveCustomHtmlComponent,
  deleteCustomHtmlComponent,
} from '@/lib/data/custom-components';
import { extractStoreIdFromRequest } from '@/lib/security/tenant';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const storeId = extractStoreIdFromRequest(req, undefined, 'artisancrafts') || 'artisancrafts';
    const category = searchParams.get('category');
    const search = searchParams.get('q')?.toLowerCase();

    // Fetch user-saved custom components
    const customComponents = await getCustomHtmlComponents(storeId);

    // Filter built-in catalog
    let catalog = [...BOOTSTRAP_CATALOG];
    if (category && category !== 'all' && category !== 'custom') {
      catalog = catalog.filter((c) => c.category === category);
    }
    if (search) {
      catalog = catalog.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.description.toLowerCase().includes(search) ||
          c.tags.some((t) => t.toLowerCase().includes(search)) ||
          c.bootstrapClasses.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({
      success: true,
      categories: BOOTSTRAP_CATEGORIES,
      catalog: category === 'custom' ? [] : catalog,
      customComponents:
        category && category !== 'all' && category !== 'custom'
          ? customComponents.filter((c) => c.category === category)
          : customComponents,
      totalCatalog: BOOTSTRAP_CATALOG.length,
      totalCustom: customComponents.length,
    });
  } catch (error: any) {
    console.error('Error fetching builder elements:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch elements' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.name || !body.htmlMarkup) {
      return NextResponse.json(
        { success: false, error: 'Name and HTML Markup are required' },
        { status: 400 }
      );
    }

    const storeId = extractStoreIdFromRequest(req, body, 'artisancrafts') || 'artisancrafts';
    const saved = await saveCustomHtmlComponent({
      id: body.id,
      storeId,
      name: body.name,
      category: body.category || 'custom',
      description: body.description || '',
      icon: body.icon || 'code_blocks',
      htmlMarkup: body.htmlMarkup,
      bootstrapClasses: body.bootstrapClasses || '',
      customCss: body.customCss || '',
      customJs: body.customJs || '',
      customAttributes: body.customAttributes || '{}',
    });

    return NextResponse.json({
      success: true,
      component: saved,
      message: 'Custom HTML component saved successfully',
    });
  } catch (error: any) {
    console.error('Error saving builder element:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to save element' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const storeId = extractStoreIdFromRequest(req, undefined, 'artisancrafts') || 'artisancrafts';
    if (!id) {
      return NextResponse.json({ success: false, error: 'Element ID is required' }, { status: 400 });
    }

    const success = await deleteCustomHtmlComponent(id, storeId);
    if (!success) {
      return NextResponse.json({ success: false, error: 'Element not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Element deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting builder element:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete element' },
      { status: 500 }
    );
  }
}

