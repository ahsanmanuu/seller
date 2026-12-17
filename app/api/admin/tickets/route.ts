import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import {
  appendSupportReply,
  findSupportTicket,
  listAllSupportTickets,
  updateSupportTicketMeta,
} from '@/lib/data/support-service';
import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';

export const dynamic = 'force-dynamic';

const adminGate = requireAdminApiGate;

// GET /api/admin/tickets — every store's tickets, newest activity first.
export async function GET(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  await ensureHydratedFromSupabase().catch(() => false);
  const tickets = listAllSupportTickets();
  const kpis = {
    total: tickets.length,
    open: tickets.filter((t) => t.status === 'OPEN').length,
    inProgress: tickets.filter((t) => t.status === 'IN_PROGRESS').length,
    resolved: tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length,
    urgent: tickets.filter((t) => t.priority === 'URGENT' && t.status !== 'RESOLVED' && t.status !== 'CLOSED').length,
  };
  return NextResponse.json({ success: true, count: tickets.length, kpis, tickets }, { headers: { 'Cache-Control': 'no-store' } });
}

// POST /api/admin/tickets { action: 'reply' | 'update_status', conversationId, ... }
export async function POST(request: NextRequest) {
  const gate = adminGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const conversationId = String(body.conversationId || body.ticketId || '');
    const found = conversationId ? findSupportTicket(conversationId) : null;
    if (!found) return NextResponse.json({ success: false, error: 'Ticket not found' }, { status: 404 });

    if (String(body.action || '') === 'reply') {
      const updated = appendSupportReply(found.storeId, {
        conversationId: found.conversation.id,
        sender: 'SELLER',
        senderName: String(body.senderName || 'SellerHub Admin'),
        text: String(body.text || ''),
      });
      return NextResponse.json({ success: true, ticket: updated });
    }
    if (String(body.action || '') === 'update_status') {
      const updated = updateSupportTicketMeta(found.storeId, {
        conversationId: found.conversation.id,
        status: body.status,
        priority: body.priority,
        assignedAgent: body.assignedAgent,
      });
      return NextResponse.json({ success: true, ticket: updated });
    }
    return NextResponse.json({ success: false, error: 'Unsupported admin ticket action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin ticket operation failed' }, { status: 400 });
  }
}
