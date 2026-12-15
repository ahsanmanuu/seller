import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { ordersService } from '@/lib/data/orders';
import { normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  appendSupportReply,
  createSupportConversation,
  findSupportTicket,
  listBuyerSupportTickets,
} from '@/lib/data/support-service';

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

function normalizeCategory(raw: any) {
  const v = String(raw || '').toUpperCase();
  if (v === 'ORDER_ISSUE' || v === 'RETURN_REFUND' || v === 'PAYMENT_PAYOUT' || v === 'PRODUCT_QUERY' || v === 'TECHNICAL') return v;
  if (v === 'WARRANTY' || v === 'PRODUCT_QUALITY' || v === 'CUSTOMIZATION') return 'PRODUCT_QUERY';
  return 'TECHNICAL';
}

function normalizePriority(raw: any) {
  const v = String(raw || '').toUpperCase();
  return v === 'URGENT' || v === 'HIGH' || v === 'LOW' ? v : 'NORMAL';
}

async function storeNameMap() {
  const map = new Map<string, string>();
  try {
    const stores = await prisma.store.findMany({ select: { id: true, slug: true, name: true } });
    for (const s of stores as any[]) {
      if (s.id) map.set(String(s.id), s.name);
      if (s.slug) map.set(String(s.slug), s.name);
    }
  } catch {}
  return map;
}

function shape(t: any, names: Map<string, string>) {
  return {
    id: t.id,
    ticketNumber: t.ticketNumber,
    storeId: t.storeId,
    storeName: names.get(String(t.storeId)) || t.storeId,
    subject: t.subject,
    category: t.category,
    priority: t.priority,
    status: t.status,
    orderNumber: t.orderNumber || '',
    assignedAgent: t.assignedAgent || '',
    message: t.messages?.[0]?.text || '',
    messages: t.messages || [],
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

// GET /api/buyer/tickets?email=... (Bearer optional; valid token overrides email)
export async function GET(request: NextRequest) {
  try {
    const email = resolveEmail(request);
    if (!email) return NextResponse.json({ success: true, tickets: [] });
    const [tickets, names] = await Promise.all([listBuyerSupportTickets(email), storeNameMap()]);
    return NextResponse.json(
      { success: true, count: tickets.length, tickets: tickets.map((t) => shape(t, names)) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load tickets' }, { status: 500 });
  }
}

// POST /api/buyer/tickets  { action: 'create' | 'reply', ... }
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = resolveEmail(request, body);
    if (!email) {
      return NextResponse.json({ success: false, error: 'Buyer email is required' }, { status: 400 });
    }
    const action = String(body.action || 'create');

    if (action === 'reply') {
      const conversationId = String(body.conversationId || body.ticketId || '');
      const found = conversationId ? findSupportTicket(conversationId) : null;
      if (!found) return NextResponse.json({ success: false, error: 'Ticket not found' }, { status: 404 });
      if (String(found.conversation.customerEmail || '').trim().toLowerCase() !== email) {
        return NextResponse.json({ success: false, error: 'Ticket does not belong to this buyer' }, { status: 403 });
      }
      const updated = appendSupportReply(found.storeId, {
        conversationId: found.conversation.id,
        sender: 'CUSTOMER',
        senderName: String(body.senderName || found.conversation.customerName || email),
        text: String(body.text || ''),
      });
      const names = await storeNameMap();
      return NextResponse.json({ success: true, ticket: shape(updated, names) });
    }

    // action === 'create' — map to the specific store: explicit storeId wins,
    // then the store of the referenced order, then the default store.
    let storeId = normalizeTenantStoreId(String(body.storeId || ''), '');
    const orderNumber = String(body.orderNumber || '').trim();
    if (orderNumber) {
      try {
        const orders = await ordersService.list();
        const match = (orders as any[]).find(
          (o) => String(o.orderNumber || o.id || '').toLowerCase() === orderNumber.toLowerCase()
        );
        if (match?.storeId) storeId = normalizeTenantStoreId(String(match.storeId), storeId);
      } catch {}
    }
    if (!storeId) storeId = 'artisancrafts';

    const created = createSupportConversation(storeId, {
      customerName: String(body.customerName || body.name || email.split('@')[0]),
      customerEmail: email,
      customerPhone: body.customerPhone || body.phone,
      orderNumber: orderNumber || undefined,
      subject: String(body.subject || ''),
      message: String(body.message || ''),
      channel: 'PLATFORM_SUPPORT',
      category: normalizeCategory(body.category) as any,
      priority: normalizePriority(body.priority) as any,
    });
    const names = await storeNameMap();
    return NextResponse.json({ success: true, ticket: shape(created, names) }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create ticket' }, { status: 400 });
  }
}
