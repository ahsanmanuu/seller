import { NextRequest, NextResponse } from 'next/server';
import { contactService } from '@/lib/data/contact';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { fullName, email, phone, topic, inquiry } = body;
    const storeId = extractStoreIdFromRequest(request, body, 'artisancrafts');

    if (!fullName || !email || !inquiry) {
      return NextResponse.json(
        {
          success: false,
          error: 'Full name, email address, and inquiry message are required.',
        },
        { status: 400 }
      );
    }

    const saved = await contactService.submitInquiry({
      fullName,
      email,
      phone,
      topic,
      inquiry,
      storeId,
    });

    // Silent buyer->CRM mapping: also capture as a storefront lead (respects the
    // seller's autoCaptureFromStorefront toggle; duplicates merge). Never alters this response.
    try {
      const { ingestLeadWebhookEvent } = await import('@/lib/data/lead-generation-service');
      void ingestLeadWebhookEvent(normalizeTenantStoreId(storeId || 'artisancrafts', 'artisancrafts'), {
        type: 'lead_capture',
        name: String(fullName),
        phone: phone ? String(phone) : undefined,
        email: String(email),
        source: 'STOREFRONT_FORM',
        productInterest: topic ? String(topic) : 'Store Inquiry',
        message: String(inquiry),
      }).catch(() => {});
    } catch {}

    return NextResponse.json(
      {
        success: true,
        message: 'Inquiry received by artisan concierge. We will respond within 24 hours.',
        data: saved,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to submit inquiry' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const storeId = extractStoreIdFromRequest(request);
    const list = await contactService.listInquiries(storeId);
    return NextResponse.json({ success: true, count: list.length, data: list });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, status } = body;
    const storeId = extractStoreIdFromRequest(request, body);

    if (!id || !status || !['unread', 'contacted', 'resolved'].includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Valid inquiry id and status (unread, contacted, resolved) are required.' },
        { status: 400 }
      );
    }

    const updated = await contactService.updateStatus(id, status, storeId);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Inquiry not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update inquiry' },
      { status: 500 }
    );
  }
}


