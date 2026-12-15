import { NextRequest, NextResponse } from 'next/server';
import { requireAdminApiGate } from '@/lib/auth/admin-api-guard';
import { prisma } from '@/lib/prisma';
import { getTenantStoreAliases } from '@/lib/security/tenant';
import {
  autoHealthCheckAiAgents,
  listAllAiAgentStates,
  resolveAiStateStoreId,
} from '@/lib/data/ai-agents-service';
import {
  pushStoreAlertNotification,
  sendReminderEmail,
  dispatchReminderChannelMessage,
} from '@/lib/data/notification-service';
import { listAllKycRecords } from '@/lib/data/kyc-service';

export const dynamic = 'force-dynamic';

// POST /api/admin/agent-load/action
// { storeId, slug?, action: 'health_check' }
// { storeId, slug?, action: 'notify_seller', channel: 'sms'|'whatsapp'|'email' }
// Resolves the canonical AI-agents state key server-side (slug/id aliases),
// so health checks and seller alerts always hit the store's real agents.
export async function POST(request: NextRequest) {
  const gate = requireAdminApiGate(request);
  if (gate) return gate;
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();
    const states = listAllAiAgentStates();
    const canonical =
      resolveAiStateStoreId(String(body.storeId || ''), states) ||
      resolveAiStateStoreId(String(body.slug || ''), states);
    if (!canonical) {
      return NextResponse.json(
        { success: false, error: 'AI agents are not configured for this store' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    const state = states.find((s) => s.storeId === canonical);

    if (action === 'health_check') {
      // autoHealthCheckAiAgents recomputes health from provider status,
      // critical issues and latency via the existing pipeline.
      const health = await autoHealthCheckAiAgents(canonical);
      const fresh = listAllAiAgentStates().find((s) => s.storeId === canonical);
      return NextResponse.json(
        {
          success: true,
          storeId: canonical,
          healthyAgentsCount: health.healthyAgentsCount,
          avgHealthScorePercent: health.avgHealthScorePercent,
          activeAgents: (fresh?.agents || []).filter((a) => a.enabled).length,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (action === 'notify_seller') {
      const channelRaw = String(body.channel || '').trim().toLowerCase();
      if (!['sms', 'whatsapp', 'email'].includes(channelRaw)) {
        return NextResponse.json(
          { success: false, error: 'channel must be sms, whatsapp or email' },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      const channel = channelRaw as 'sms' | 'whatsapp' | 'email';
      const logs: any[] = Array.isArray(state?.logs) ? state.logs : [];
      const critical: any[] = Array.isArray(state?.criticalIssues) ? state.criticalIssues : [];
      const downAgents = (state?.agents || [])
        .map((a: any) => {
          const errorLogs = logs.filter((l: any) => l.agentId === a.id && l.status === 'ERROR').length;
          const criticalOpen = critical.filter((c: any) => c.agentId === a.id && !c.resolved).length;
          const isDown = Boolean(a.enabled) && (a.healthStatus !== 'HEALTHY' || criticalOpen > 0);
          return { agent: a, errorLogs, criticalOpen, isDown };
        })
        .filter((x) => x.isDown);
      if (downAgents.length === 0) {
        return NextResponse.json(
          { success: true, storeId: canonical, channel, sent: false, error: 'no-down-agents', downAgents: [] },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      // Seller contact: StoreSettings (store phone/email) -> KYC owner -> store ownerEmail
      const aliases = new Set(getTenantStoreAliases(canonical).map((a) => a.toLowerCase()));
      aliases.add(canonical.toLowerCase());
      const slugHint = String(body.slug || '').trim().toLowerCase();
      if (slugHint) { aliases.add(slugHint); aliases.add(`store_${slugHint}`); }
      let seller = { name: '', phone: '', email: '' };
      try {
        const settings = await prisma.storeSettings.findMany({
          select: { storeId: true, email: true, phone: true },
        });
        const st = settings.find((s: any) => aliases.has(String(s.storeId || '').toLowerCase()));
        if (st) seller = { name: '', phone: String(st.phone || ''), email: String(st.email || '') };
      } catch {}
      if (!seller.phone || !seller.email) {
        try {
          const kycs = await listAllKycRecords();
          const kyc = kycs.find((k) => getTenantStoreAliases(k.storeId).some((a) => aliases.has(a.toLowerCase())));
          if (kyc) {
            seller = {
              name: seller.name || String(kyc.owner?.fullName || ''),
              phone: seller.phone || String(kyc.owner?.phone || ''),
              email: seller.email || String(kyc.owner?.email || ''),
            };
          }
        } catch {}
      }
      if (!seller.email) {
        try {
          const stores = await prisma.store.findMany({ select: { id: true, slug: true, ownerEmail: true } });
          const row = stores.find((s: any) => aliases.has(String(s.id || '').toLowerCase()) || aliases.has(String(s.slug || '').toLowerCase()));
          if (row?.ownerEmail) seller.email = String(row.ownerEmail);
        } catch {}
      }

      const storeName = String(body.storeName || canonical);
      const list = downAgents
        .slice(0, 6)
        .map(
          (x) =>
            `${x.agent.name} (${x.agent.healthStatus || 'UNKNOWN'} ${Number(x.agent.healthScore || 0)}%` +
            `${x.errorLogs ? `, ${x.errorLogs} errors` : ''}${x.criticalOpen ? `, ${x.criticalOpen} critical` : ''})`
        )
        .join('; ');
      const more = downAgents.length > 6 ? ` and ${downAgents.length - 6} more` : '';
      const message = `SellerHub Alert: ${downAgents.length} AI agent(s) need attention at ${storeName}: ${list}${more}. Please review and fix them in your Seller AI Agents dashboard.`;

      type SendResult = { sent: boolean; mode?: string; provider?: string; messageId?: string; previewUrl?: string; error?: string };
      let result: SendResult;
      if (channel === 'email') {
        if (!seller.email) {
          result = { sent: false, error: 'missing-email' };
        } else {
          const r = await sendReminderEmail(canonical, {
            to: seller.email,
            subject: `AI agents need attention at ${storeName}`,
            text: message,
          });
          result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId, previewUrl: r.previewUrl };
        }
      } else {
        if (!seller.phone) {
          result = { sent: false, error: 'missing-phone' };
        } else {
          const r = dispatchReminderChannelMessage(canonical, { channel, recipient: seller.phone, text: message });
          pushStoreAlertNotification(canonical, {
            source: 'ADMIN',
            severity: 'WARN',
            title: 'AI agent alert sent',
            message: `${message} (via ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} to ${seller.phone})`,
            actionUrl: '/seller/ai-agents',
          });
          result = { sent: r.success, mode: r.mode, provider: r.provider, messageId: r.messageId };
        }
      }

      return NextResponse.json(
        {
          success: true,
          storeId: canonical,
          channel,
          ...result,
          downAgents: downAgents.map((x) => ({
            id: x.agent.id,
            name: x.agent.name,
            healthStatus: x.agent.healthStatus || '',
            healthScore: Number(x.agent.healthScore || 0),
            errorLogs: x.errorLogs,
            criticalOpen: x.criticalOpen,
          })),
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported action' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Agent action failed' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
