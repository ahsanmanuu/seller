import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveAuthenticatedSellerStoreId } from '@/lib/auth/seller-auth';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import {
  addLeadAttachment,
  addLeadQuestion,
  bulkImportLeads,
  completeLeadReminder,
  createLeadRecord,
  deleteCompetitor,
  deleteLeadAttachment,
  deleteLeadRecord,
  getLeadGenerationHub,
  ingestLeadWebhookEvent,
  replyToLead,
  answerLeadQuestion,
  runAiLeadAnalysis,
  syncLeadSettingsToPublishedStores,
  updateLeadGenConfig,
  updateLeadRecord,
  upsertCompetitor,
} from '@/lib/data/lead-generation-service';

export const dynamic = 'force-dynamic';

// Signed seller cookie wins over client-supplied storeId (existing demo fallback
// retained only when no valid seller session is present).
function resolveStore(request: NextRequest, body?: any): string {
  const cookieStore = resolveAuthenticatedSellerStoreId(request);
  if (cookieStore) return normalizeTenantStoreId(cookieStore);
  const explicit = extractStoreIdFromRequest(request, body);
  if (explicit && explicit !== 'store_artisan_01') return normalizeTenantStoreId(explicit, 'artisancrafts');
  return normalizeTenantStoreId(explicit || 'artisancrafts', 'artisancrafts');
}

const sourceSchema = z.enum(['WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE_BUSINESS', 'STOREFRONT_FORM', 'AI_AGENT']);
const statusSchema = z.enum(['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL_SENT', 'CONVERTED', 'LOST']);
const contactEmail = z.string().max(200).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Invalid email address');
const contactPhone = z.string().max(40).refine((v) => !v || v.replace(/\D/g, '').length >= 7, 'Invalid phone number');

const leadFields = {
  name: z.string().max(200).optional(),
  phone: contactPhone.optional(),
  email: contactEmail.optional(),
  source: sourceSchema.optional(),
  status: statusSchema.optional(),
  potentialScore: z.coerce.number().optional(),
  estimatedValueInr: z.coerce.number().nonnegative().optional(),
  productInterest: z.string().max(500).optional(),
  scheduledDate: z.string().max(30).optional(),
  scheduledTime: z.string().max(20).optional(),
  reminderAt: z.string().max(40).optional(),
  reminderNote: z.string().max(1000).optional(),
  assignedAgent: z.string().max(200).optional(),
  lastMessage: z.string().max(5000).optional(),
  notes: z.string().max(5000).optional(),
  tags: z.array(z.string().max(40)).max(12).optional(),
  attachments: z.array(z.object({
    name: z.string().max(200).optional(),
    url: z.string().min(1).max(4000),
    mimeType: z.string().max(100).optional(),
  })).max(10).optional(),
};
const leadCreateSchema = z.object(leadFields);
const leadPatchSchema = z.object(leadFields);

const configSchema = z.object({
  autoCaptureFromStorefront: z.boolean().optional(),
  autoAiReplyEnabled: z.boolean().optional(),
  reminderChannel: z.enum(['WHATSAPP', 'EMAIL', 'BOTH']).optional(),
  defaultFollowUpHours: z.coerce.number().nonnegative().optional(),
  highPotentialThreshold: z.coerce.number().optional(),
  leadAgentId: z.string().max(200).optional(),
  leadCaptureHeadline: z.string().max(300).optional(),
  autoSyncPublishedStores: z.boolean().optional(),
});

function badRequest(error: unknown) {
  const message = error instanceof z.ZodError ? error.issues.map((i) => i.message).join('; ') : (error as any)?.message || 'Lead action failed';
  return NextResponse.json({ success: false, error: message }, { status: 400 });
}

async function hubResponse(storeId: string, extra: Record<string, unknown> = {}) {
  const hub = await getLeadGenerationHub(storeId);
  return NextResponse.json({ success: true, ...extra, ...hub });
}

export async function GET(request: NextRequest) {
  try {
    const storeId = resolveStore(request);
    const sp = request.nextUrl.searchParams;
    const hub = await getLeadGenerationHub(storeId, {
      status: sp.get('status') || 'all',
      source: sp.get('source') || 'all',
      search: sp.get('search') || '',
      date: sp.get('date') || '',
    });
    return NextResponse.json({ success: true, ...hub });
  } catch (err: any) {
    console.error('[GET /api/seller/leads] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load Lead Generation Hub' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const storeId = resolveStore(request, body);
    const action = String(body.action || 'save_config');

    if (action === 'save_config') {
      const parsed = configSchema.safeParse(body.config || body);
      if (!parsed.success) return badRequest(parsed.error);
      const { syncedSlugs } = await updateLeadGenConfig(storeId, parsed.data);
      return hubResponse(storeId, { syncedSlugs });
    }

    if (action === 'create_lead' || action === 'capture_lead') {
      const parsed = leadCreateSchema.safeParse(body.lead || body);
      if (!parsed.success) return badRequest(parsed.error);
      const { lead, deduplicated } = await createLeadRecord(storeId, parsed.data as any);
      return hubResponse(storeId, { lead, deduplicated });
    }

    if (action === 'bulk_import') {
      const parsed = z.array(leadCreateSchema).max(500).safeParse(body.items);
      if (!parsed.success) return badRequest(parsed.error);
      const res = await bulkImportLeads(storeId, parsed.data as any);
      return hubResponse(storeId, { ...res, leads: undefined });
    }

    if (action === 'update_lead') {
      const parsed = leadPatchSchema.safeParse(body.patch || body);
      if (!parsed.success) return badRequest(parsed.error);
      const { lead } = await updateLeadRecord(storeId, String(body.leadId || ''), parsed.data as any);
      return hubResponse(storeId, { lead });
    }

    if (action === 'delete_lead') {
      await deleteLeadRecord(storeId, String(body.leadId || ''));
      return hubResponse(storeId);
    }

    if (action === 'reply_lead') {
      const { lead } = await replyToLead(storeId, String(body.leadId || ''), String(body.message || ''), Boolean(body.viaAiAgent));
      return hubResponse(storeId, { lead });
    }

    if (action === 'answer_question') {
      const { lead } = await answerLeadQuestion(storeId, String(body.leadId || ''), String(body.questionId || ''), String(body.answer || ''), Boolean(body.viaAiAgent));
      return hubResponse(storeId, { lead });
    }

    if (action === 'add_question') {
      const { lead } = await addLeadQuestion(storeId, String(body.leadId || ''), String(body.question || ''));
      return hubResponse(storeId, { lead });
    }

    if (action === 'add_attachment') {
      const parsed = z.object({ name: z.string().max(200).optional(), url: z.string().min(1).max(4000), mimeType: z.string().max(100).optional() }).safeParse(body.attachment || body);
      if (!parsed.success) return badRequest(parsed.error);
      const { lead } = await addLeadAttachment(storeId, String(body.leadId || ''), parsed.data);
      return hubResponse(storeId, { lead });
    }

    if (action === 'delete_attachment') {
      const { lead } = await deleteLeadAttachment(storeId, String(body.leadId || ''), String(body.attachmentId || ''));
      return hubResponse(storeId, { lead });
    }

    if (action === 'complete_reminder') {
      const { lead } = await completeLeadReminder(storeId, String(body.leadId || ''));
      return hubResponse(storeId, { lead });
    }

    if (action === 'webhook_event') {
      const res = await ingestLeadWebhookEvent(storeId, body.event);
      return hubResponse(storeId, { ...res });
    }

    if (action === 'upsert_competitor') {
      const { competitor } = await upsertCompetitor(storeId, body.competitor || body);
      return hubResponse(storeId, { competitor });
    }

    if (action === 'delete_competitor') {
      await deleteCompetitor(storeId, String(body.compId || body.competitorId || ''));
      return hubResponse(storeId);
    }

    if (action === 'run_ai_analysis') {
      const analysis = await runAiLeadAnalysis(storeId);
      return hubResponse(storeId, { analysis });
    }

    if (action === 'sync_published') {
      const syncedSlugs = await syncLeadSettingsToPublishedStores(storeId);
      return hubResponse(storeId, { syncedSlugs });
    }

    return NextResponse.json({ success: false, error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    console.error('[POST /api/seller/leads] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Lead action failed' }, { status: 400 });
  }
}
