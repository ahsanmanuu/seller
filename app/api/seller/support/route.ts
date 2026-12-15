import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { aiChatConfigService } from '@/lib/data/ai-chat-config';
import {
  appendSupportReply,
  createSupportConversation,
  generateAiSuggestedReply,
  getStoreSupportDashboard,
  updateSupportTicketMeta,
} from '@/lib/data/support-service';

export const dynamic = 'force-dynamic';

function resolveTargetStoreId(request: NextRequest, body?: any): string {
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') {
    return explicit;
  }
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) {
    return normalizeTenantStoreId(cookieStore);
  }
  return explicit || 'artisancrafts';
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveTargetStoreId(request);
    const { searchParams } = new URL(request.url);
    const data = await getStoreSupportDashboard(storeId, {
      status: searchParams.get('status') || 'ALL',
      priority: searchParams.get('priority') || 'ALL',
      channel: searchParams.get('channel') || 'ALL',
      search: searchParams.get('search') || '',
    });
    return NextResponse.json({ success: true, ...data });
  } catch (err: any) {
    console.error('[GET /api/seller/support] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load support center' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveTargetStoreId(request, body);
    const action = String(body.action || '').trim();

    if (action === 'create_ticket') {
      const created = createSupportConversation(storeId, {
        customerName: body.customerName,
        customerEmail: body.customerEmail,
        customerPhone: body.customerPhone,
        orderNumber: body.orderNumber,
        subject: body.subject,
        message: body.message,
        channel: body.channel,
        category: body.category,
        priority: body.priority,
      });
      const dashboard = await getStoreSupportDashboard(storeId);
      return NextResponse.json({ success: true, conversation: created, ...dashboard });
    }

    if (action === 'send_reply') {
      const updated = appendSupportReply(storeId, {
        conversationId: String(body.conversationId || ''),
        sender: body.sender || 'SELLER',
        senderName: body.senderName,
        text: String(body.text || ''),
        attachmentUrl: body.attachmentUrl,
        attachmentName: body.attachmentName,
      });
      const dashboard = await getStoreSupportDashboard(storeId);
      return NextResponse.json({ success: true, conversation: updated, ...dashboard });
    }

    if (action === 'ai_suggest_reply') {
      const dashboard = await getStoreSupportDashboard(storeId);
      const conv = dashboard.conversations.find((c) => c.id === body.conversationId);
      if (!conv) {
        return NextResponse.json({ success: false, error: 'Conversation not found' }, { status: 404 });
      }
      const suggestion = generateAiSuggestedReply(conv, dashboard.storeName);
      return NextResponse.json({ success: true, suggestion });
    }

    if (action === 'update_status') {
      const updated = updateSupportTicketMeta(storeId, {
        conversationId: String(body.conversationId || ''),
        status: body.status,
        priority: body.priority,
        csatRating: body.csatRating !== undefined ? Number(body.csatRating) : undefined,
        assignedAgent: body.assignedAgent,
      });
      const dashboard = await getStoreSupportDashboard(storeId);
      return NextResponse.json({ success: true, conversation: updated, ...dashboard });
    }

    if (action === 'update_chat_config') {
      await aiChatConfigService.updateConfig(storeId, body.chatConfig || body);
      const dashboard = await getStoreSupportDashboard(storeId);
      return NextResponse.json({ success: true, ...dashboard });
    }

    return NextResponse.json({ success: false, error: 'Unsupported support action' }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/support] Error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Support operation failed' },
      { status: 400 }
    );
  }
}
