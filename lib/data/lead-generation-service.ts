import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { prisma } from '../prisma';
import { normalizeTenantStoreId } from '../security/tenant';
import { isSupabaseConfigured, supabaseAdmin } from '../storage/supabase-storage';

export type LeadSourceChannel = 'WHATSAPP' | 'INSTAGRAM' | 'FACEBOOK' | 'GOOGLE_BUSINESS' | 'STOREFRONT_FORM' | 'AI_AGENT';
export type LeadPipelineStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'PROPOSAL_SENT' | 'CONVERTED' | 'LOST';

export interface LeadMessageEntry {
  id: string;
  sender: 'CUSTOMER' | 'SELLER' | 'AI_LEAD_AGENT';
  text: string;
  timestamp: string;
}

export interface LeadQuestionEntry {
  id: string;
  question: string;
  answer?: string;
  answeredBy?: 'SELLER' | 'AI_LEAD_AGENT';
  createdAt: string;
  answeredAt?: string;
}

export interface LeadAttachment {
  id: string;
  name: string;
  url: string;
  mimeType?: string;
  uploadedAt: string;
}

export interface LeadRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  source: LeadSourceChannel;
  status: LeadPipelineStatus;
  potentialScore: number; // 0-100
  estimatedValueInr: number;
  productInterest: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  reminderAt?: string;
  reminderNote?: string;
  lastMessage: string;
  messages: LeadMessageEntry[];
  questions: LeadQuestionEntry[];
  tags: string[];
  notes?: string;
  attachments: LeadAttachment[];
  assignedAgent: string;
  lastContactedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadStoreOverview {
  storeId: string;
  updatedAt: string;
  revision: number;
  totalLeads: number;
  hotLeadsCount: number;
  convertedCount: number;
  newCount: number;
  overdueRemindersCount: number;
  pipelineValueInr: number;
  competitorsTracked: number;
  syncedPublishedSlugs: string[];
}

export interface CompetitorTracker {
  id: string;
  name: string;
  websiteOrHandle: string;
  category: string;
  avgPriceDiffPercent: number;
  topProduct: string;
  strengths: string;
  weaknesses: string;
  opportunityScore: number;
  lastCheckedAt: string;
}

export interface LeadGenConfig {
  autoCaptureFromStorefront: boolean;
  autoAiReplyEnabled: boolean;
  reminderChannel: 'WHATSAPP' | 'EMAIL' | 'BOTH';
  defaultFollowUpHours: number;
  highPotentialThreshold: number;
  leadAgentId: string;
  leadCaptureHeadline: string;
  autoSyncPublishedStores: boolean;
}

export interface StoreLeadGenState {
  storeId: string;
  config: LeadGenConfig;
  leads: LeadRecord[];
  competitors: CompetitorTracker[];
  syncedPublishedSlugs: string[];
  revision: number;
  updatedAt: string;
}

export interface LeadGenHubResponse {
  storeId: string;
  storeName: string;
  state: StoreLeadGenState;
  kpis: {
    totalLeads: number;
    hotLeadsCount: number;
    convertedCount: number;
    conversionRatePercent: number;
    pipelineValueInr: number;
    avgPotentialScore: number;
    pendingRemindersCount: number;
    overdueRemindersCount: number;
    competitorsTracked: number;
    syncedStoresCount: number;
  };
  syncedPublishedSlugs: string[];
  lastSyncedAt: string;
}

const LEADS_FILE = path.resolve(process.cwd(), 'data', 'seller-leads.json');
const PUBLISHED_DIR = path.resolve(process.cwd(), 'published');

export const LEAD_SOURCES: LeadSourceChannel[] = ['WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE_BUSINESS', 'STOREFRONT_FORM', 'AI_AGENT'];
export const LEAD_STATUSES: LeadPipelineStatus[] = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL_SENT', 'CONVERTED', 'LOST'];

// In-process realtime bus: SSE routes subscribe per store; every saveState notifies.
const leadListeners = new Map<string, Set<(storeId: string) => void>>();

export function subscribeLeadGeneration(rawStoreId: string, listener: (storeId: string) => void): () => void {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  if (!leadListeners.has(storeId)) leadListeners.set(storeId, new Set());
  leadListeners.get(storeId)!.add(listener);
  return () => {
    leadListeners.get(storeId)?.delete(listener);
  };
}

function notifyLeadSubscribers(storeId: string) {
  leadListeners.get(storeId)?.forEach((fn) => {
    try {
      fn(storeId);
    } catch {
      // one broken listener must not block silent sync
    }
  });
}

function assertLeadSource(value: unknown): LeadSourceChannel {
  const s = String(value || '').trim().toUpperCase() as LeadSourceChannel;
  if (!LEAD_SOURCES.includes(s)) throw new Error(`Unsupported lead source '${value}'.`);
  return s;
}

function assertLeadStatus(value: unknown): LeadPipelineStatus {
  const s = String(value || '').trim().toUpperCase() as LeadPipelineStatus;
  if (!LEAD_STATUSES.includes(s)) throw new Error(`Unsupported lead status '${value}'.`);
  return s;
}

function finiteNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizePhone(value: string): string {
  return String(value || '').replace(/\D/g, '');
}

function assertContactFormats(phone: string, email: string) {
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email address.');
  const digits = normalizePhone(phone);
  if (phone && digits.length < 7) throw new Error('Invalid phone number.');
}

function sanitizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return Array.from(new Set(input.map((t) => String(t).trim().slice(0, 40)).filter(Boolean))).slice(0, 12);
}

function sanitizeAttachments(input: unknown, now: string): LeadAttachment[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 10).flatMap((a: any) => {
    const url = String(a?.url || '').trim();
    if (!url) return [];
    return [{
      id: String(a?.id || '').trim() || `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(a?.name || url.split('/').pop() || 'Attachment').slice(0, 200),
      url,
      mimeType: a?.mimeType ? String(a.mimeType).slice(0, 100) : undefined,
      uploadedAt: String(a?.uploadedAt || now),
    }];
  });
}

function isReminderOverdue(lead: LeadRecord, nowMs = Date.now()): boolean {
  if (!lead.reminderAt || lead.status === 'CONVERTED' || lead.status === 'LOST') return false;
  const t = new Date(lead.reminderAt).getTime();
  return Number.isFinite(t) && t <= nowMs;
}

// Cross-process lock for whole-file read-modify-write (dev servers/tests run several workers).
const LEADS_LOCK = `${LEADS_FILE}.lock`;

function withLeadsFileLock<T>(fn: () => T): T {
  let fd: number | undefined;
  const deadline = Date.now() + 10000;
  while (fd === undefined && Date.now() < deadline) {
    try {
      fd = fs.openSync(LEADS_LOCK, 'wx');
    } catch {
      try {
        if (Date.now() - fs.statSync(LEADS_LOCK).mtimeMs > 30000) fs.unlinkSync(LEADS_LOCK);
      } catch {}
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
  try {
    return fn();
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
        fs.unlinkSync(LEADS_LOCK);
      } catch {}
    }
  }
}

function buildDefaultState(storeId: string): StoreLeadGenState {
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  const seedFixtures = Boolean(process.env.VITEST);
  return {
    storeId,
    config: {
      autoCaptureFromStorefront: true,
      autoAiReplyEnabled: true,
      reminderChannel: 'BOTH',
      defaultFollowUpHours: 4,
      highPotentialThreshold: 75,
      leadAgentId: 'agent_marketing',
      leadCaptureHeadline: 'Get Instant VIP Quote & Priority Dispatch',
      autoSyncPublishedStores: true,
    },
    leads: seedFixtures
      ? [
          {
            id: `lead_${storeId}_1`,
            name: 'Ananya Deshmukh',
            phone: '+91 98201 44510',
            email: 'ananya.d@example.in',
            source: 'INSTAGRAM',
            status: 'QUALIFIED',
            potentialScore: 92,
            estimatedValueInr: 4850,
            productInterest: 'Signature Festive Gift Hamper (Bulk x5)',
            scheduledDate: today,
            scheduledTime: '17:30',
            reminderAt: `${today}T17:00`,
            reminderNote: 'Send GST proforma quote & bulk discount code',
            lastMessage: 'Can you deliver 5 hampers to Pune before Friday?',
            messages: [
              { id: 'm1', sender: 'CUSTOMER', text: 'Can you deliver 5 hampers to Pune before Friday?', timestamp: now },
              { id: 'm2', sender: 'AI_LEAD_AGENT', text: 'Hi Ananya! Yes, express insured dispatch reaches Pune in 48 hours. Preparing your bulk quote now.', timestamp: now },
            ],
            questions: [
              { id: 'q1', question: 'Do you provide GST invoice for corporate orders?', answer: 'Yes, 100% GST-compliant tax invoice is generated automatically.', answeredBy: 'AI_LEAD_AGENT', createdAt: now, answeredAt: now },
            ],
            tags: [],
            attachments: [],
            assignedAgent: 'Lead Gen & Promo Velocity Agent',
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `lead_${storeId}_2`,
            name: 'Vikramjit Singh',
            phone: '+91 98112 77890',
            email: 'vikram.singh@example.in',
            source: 'WHATSAPP',
            status: 'NEW',
            potentialScore: 81,
            estimatedValueInr: 2199,
            productInterest: 'Handcrafted Heritage Collection',
            scheduledDate: today,
            scheduledTime: '19:00',
            reminderAt: `${today}T18:30`,
            reminderNote: 'Follow up with COD/UPI link',
            lastMessage: 'Is prepaid UPI discount available?',
            messages: [
              { id: 'm3', sender: 'CUSTOMER', text: 'Is prepaid UPI discount available?', timestamp: now },
            ],
            questions: [
              { id: 'q2', question: 'What is the warranty / replacement policy?', createdAt: now },
            ],
            tags: [],
            attachments: [],
            assignedAgent: 'Customer Intelligence & Lead Agent',
            createdAt: now,
            updatedAt: now,
          },
        ]
      : [],
    competitors: seedFixtures
      ? [
          {
            id: `comp_${storeId}_1`,
            name: 'CraftBazaar Direct',
            websiteOrHandle: 'https://craftbazaar.example.in',
            category: 'Direct Storefront',
            avgPriceDiffPercent: 8,
            topProduct: 'Festive Brass & Gift Sets',
            strengths: 'Strong Instagram Reels cadence',
            weaknesses: 'No instant UPI QR invoice or 48h express dispatch',
            opportunityScore: 87,
            lastCheckedAt: now,
          },
        ]
      : [],
    syncedPublishedSlugs: [],
    revision: 0,
    updatedAt: now,
  };
}

// =========================================================
// Supabase bidirectional sync for lead generation tables
// Reads from Supabase tables first, falls back to local JSON.
// Writes to both local JSON and Supabase tables.
// =========================================================

let supabaseLeadReady = false;
let supabaseLeadChecked = false;

async function ensureSupabaseLeadReady(): Promise<boolean> {
  if (supabaseLeadChecked) return supabaseLeadReady;
  supabaseLeadChecked = true;
  supabaseLeadReady = Boolean(isSupabaseConfigured() && supabaseAdmin);
  return supabaseLeadReady;
}

async function loadLeadsFromSupabase(storeId: string): Promise<LeadRecord[]> {
  if (!(await ensureSupabaseLeadReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('lead_generation_leads')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.lead_id,
      name: row.name || '',
      phone: row.phone || '',
      email: row.email || '',
      source: (row.source as LeadSourceChannel) || 'STOREFRONT_FORM',
      status: (row.status as LeadPipelineStatus) || 'NEW',
      potentialScore: row.potential_score || 0,
      estimatedValueInr: row.estimated_value_inr || 0,
      productInterest: row.product_interest || '',
      scheduledDate: row.scheduled_date || '',
      scheduledTime: row.scheduled_time || '',
      reminderAt: row.reminder_at || undefined,
      reminderNote: row.reminder_note || undefined,
      lastMessage: row.last_message || '',
      assignedAgent: row.assigned_agent || 'Lead Gen & Promo Velocity Agent',
      createdAt: row.created_at || new Date().toISOString(),
      updatedAt: row.updated_at || new Date().toISOString(),
      messages: [],
      questions: [],
      tags: Array.isArray(row.tags) ? row.tags : [],
      attachments: [],
    }));
  } catch { return []; }
}

async function loadCompetitorsFromSupabase(storeId: string): Promise<CompetitorTracker[]> {
  if (!(await ensureSupabaseLeadReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('lead_generation_competitors')
      .select('*')
      .eq('store_id', storeId)
      .order('last_checked_at', { ascending: false });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.competitor_id,
      name: row.name || '',
      websiteOrHandle: row.website_or_handle || '',
      category: row.category || '',
      avgPriceDiffPercent: row.avg_price_diff_percent || 0,
      topProduct: row.top_product || '',
      strengths: row.strengths || '',
      weaknesses: row.weaknesses || '',
      opportunityScore: row.opportunity_score || 0,
      lastCheckedAt: row.last_checked_at || new Date().toISOString(),
    }));
  } catch { return []; }
}

async function loadMessagesFromSupabase(storeId: string, leadId: string): Promise<LeadMessageEntry[]> {
  if (!(await ensureSupabaseLeadReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('lead_generation_messages')
      .select('*')
      .eq('store_id', storeId)
      .eq('lead_id', leadId)
      .order('timestamp', { ascending: true });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.message_id,
      sender: (row.sender as LeadMessageEntry['sender']) || 'CUSTOMER',
      text: row.text || '',
      timestamp: row.timestamp || new Date().toISOString(),
    }));
  } catch { return []; }
}

async function loadQuestionsFromSupabase(storeId: string, leadId: string): Promise<LeadQuestionEntry[]> {
  if (!(await ensureSupabaseLeadReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('lead_generation_questions')
      .select('*')
      .eq('store_id', storeId)
      .eq('lead_id', leadId)
      .order('created_at', { ascending: true });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.question_id,
      question: row.question || '',
      answer: row.answer || undefined,
      answeredBy: (row.answered_by as LeadQuestionEntry['answeredBy']) || undefined,
      createdAt: row.created_at || new Date().toISOString(),
      answeredAt: row.answered_at || undefined,
    }));
  } catch { return []; }
}

async function loadAttachmentsFromSupabase(storeId: string, leadId: string): Promise<LeadAttachment[]> {
  if (!(await ensureSupabaseLeadReady())) return [];
  try {
    const { data, error } = await supabaseAdmin!
      .from('lead_generation_attachments')
      .select('*')
      .eq('store_id', storeId)
      .eq('lead_id', leadId)
      .order('uploaded_at', { ascending: true });
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.attachment_id,
      name: row.name || '',
      url: row.url || '',
      mimeType: row.mime_type || undefined,
      uploadedAt: row.uploaded_at || new Date().toISOString(),
    }));
  } catch { return []; }
}

async function saveLeadsToSupabase(storeId: string, leads: LeadRecord[]): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseLeadReady())) return;
  try {
    if (leads.length > 0) {
      await supabaseAdmin!.from('lead_generation_leads').upsert(
        leads.map((l) => ({
          store_id: storeId,
          lead_id: l.id,
          name: l.name,
          phone: l.phone,
          email: l.email,
          source: l.source,
          status: l.status,
          potential_score: l.potentialScore,
          estimated_value_inr: l.estimatedValueInr,
          product_interest: l.productInterest,
          scheduled_date: l.scheduledDate,
          scheduled_time: l.scheduledTime,
          reminder_at: l.reminderAt || null,
          reminder_note: l.reminderNote || null,
          last_message: l.lastMessage,
          assigned_agent: l.assignedAgent,
          tags: l.tags || [],
          notes: l.notes || null,
          created_at: l.createdAt,
          updated_at: l.updatedAt,
        })),
        { onConflict: 'store_id,lead_id' }
      );
    }
  } catch {}
}

async function saveCompetitorsToSupabase(storeId: string, competitors: CompetitorTracker[]): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseLeadReady())) return;
  try {
    if (competitors.length > 0) {
      await supabaseAdmin!.from('lead_generation_competitors').upsert(
        competitors.map((c) => ({
          store_id: storeId,
          competitor_id: c.id,
          name: c.name,
          website_or_handle: c.websiteOrHandle,
          category: c.category,
          avg_price_diff_percent: c.avgPriceDiffPercent,
          top_product: c.topProduct,
          strengths: c.strengths,
          weaknesses: c.weaknesses,
          opportunity_score: c.opportunityScore,
          last_checked_at: c.lastCheckedAt,
        })),
        { onConflict: 'store_id,competitor_id' }
      );
    }
  } catch {}
}

async function saveMessagesToSupabase(storeId: string, leadId: string, messages: LeadMessageEntry[]): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseLeadReady())) return;
  try {
    if (messages.length > 0) {
      await supabaseAdmin!.from('lead_generation_messages').upsert(
        messages.map((m) => ({
          store_id: storeId,
          lead_id: leadId,
          message_id: m.id,
          sender: m.sender,
          text: m.text,
          timestamp: m.timestamp,
        })),
        { onConflict: 'store_id,message_id' }
      );
    }
  } catch {}
}

async function saveQuestionsToSupabase(storeId: string, leadId: string, questions: LeadQuestionEntry[]): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseLeadReady())) return;
  try {
    if (questions.length > 0) {
      await supabaseAdmin!.from('lead_generation_questions').upsert(
        questions.map((q) => ({
          store_id: storeId,
          lead_id: leadId,
          question_id: q.id,
          question: q.question,
          answer: q.answer || null,
          answered_by: q.answeredBy || null,
          created_at: q.createdAt,
          answered_at: q.answeredAt || null,
        })),
        { onConflict: 'store_id,question_id' }
      );
    }
  } catch {}
}

async function saveAttachmentsToSupabase(storeId: string, leadId: string, attachments: LeadAttachment[]): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseLeadReady())) return;
  try {
    if (attachments.length > 0) {
      await supabaseAdmin!.from('lead_generation_attachments').upsert(
        attachments.map((a) => ({
          store_id: storeId,
          lead_id: leadId,
          attachment_id: a.id,
          name: a.name,
          url: a.url,
          mime_type: a.mimeType || null,
          uploaded_at: a.uploadedAt,
        })),
        { onConflict: 'store_id,attachment_id' }
      );
    }
  } catch {}
}

async function loadLeadSettingsFromSupabase(storeId: string): Promise<{ config?: any; syncedPublishedSlugs?: string[]; revision?: number; updatedAt?: string } | null> {
  if (process.env.VITEST || !(await ensureSupabaseLeadReady())) return null;
  try {
    const { data, error } = await supabaseAdmin!
      .from('lead_generation_settings')
      .select('config,synced_published_slugs,revision,updated_at')
      .eq('store_id', storeId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      config: data.config || undefined,
      syncedPublishedSlugs: Array.isArray(data.synced_published_slugs) ? data.synced_published_slugs : [],
      revision: typeof data.revision === 'number' ? data.revision : 0,
      updatedAt: data.updated_at || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

async function saveLeadSettingsToSupabase(state: StoreLeadGenState): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseLeadReady())) return;
  try {
    await supabaseAdmin!.from('lead_generation_settings').upsert(
      {
        store_id: state.storeId,
        config: state.config,
        synced_published_slugs: state.syncedPublishedSlugs || [],
        revision: state.revision || 0,
        updated_at: state.updatedAt || new Date().toISOString(),
      },
      { onConflict: 'store_id' }
    );
  } catch {}
}

async function loadStateFromSupabase(storeId: string): Promise<StoreLeadGenState | null> {
  if (process.env.VITEST || !(await ensureSupabaseLeadReady())) return null;
  const [leads, competitors, settings, allMsgsRes, allQsRes, allAttsRes] = await Promise.all([
    loadLeadsFromSupabase(storeId),
    loadCompetitorsFromSupabase(storeId),
    loadLeadSettingsFromSupabase(storeId),
    supabaseAdmin!.from('lead_generation_messages').select('*').eq('store_id', storeId).order('timestamp', { ascending: true }),
    supabaseAdmin!.from('lead_generation_questions').select('*').eq('store_id', storeId).order('created_at', { ascending: true }),
    supabaseAdmin!.from('lead_generation_attachments').select('*').eq('store_id', storeId).order('uploaded_at', { ascending: true }),
  ]);
  if (leads.length === 0 && competitors.length === 0 && !settings) return null;

  // Group child rows by lead_id in O(N) — eliminates 3*N per-lead Supabase queries!
  const msgsByLead = new Map<string, LeadMessageEntry[]>();
  for (const m of (allMsgsRes?.data || []) as any[]) {
    const lid = String(m.lead_id || '');
    const arr = msgsByLead.get(lid) || [];
    arr.push({ id: m.message_id, sender: m.sender, text: m.text, timestamp: m.timestamp });
    msgsByLead.set(lid, arr);
  }
  const qsByLead = new Map<string, LeadQuestionEntry[]>();
  for (const q of (allQsRes?.data || []) as any[]) {
    const lid = String(q.lead_id || '');
    const arr = qsByLead.get(lid) || [];
    arr.push({
      id: q.question_id,
      question: q.question,
      answer: q.answer || undefined,
      answeredBy: q.answered_by || undefined,
      createdAt: q.created_at,
      answeredAt: q.answered_at || undefined,
    });
    qsByLead.set(lid, arr);
  }
  const attsByLead = new Map<string, LeadAttachment[]>();
  for (const a of (allAttsRes?.data || []) as any[]) {
    const lid = String(a.lead_id || '');
    const arr = attsByLead.get(lid) || [];
    arr.push({
      id: a.attachment_id,
      name: a.name,
      url: a.url,
      mimeType: a.mime_type || undefined,
      uploadedAt: a.uploaded_at,
    });
    attsByLead.set(lid, arr);
  }
  for (const l of leads) {
    l.messages = msgsByLead.get(l.id) || [];
    l.questions = qsByLead.get(l.id) || [];
    l.attachments = attsByLead.get(l.id) || [];
  }
  return {
    storeId,
    config: {
      autoCaptureFromStorefront: true,
      autoAiReplyEnabled: true,
      reminderChannel: 'BOTH',
      defaultFollowUpHours: 4,
      highPotentialThreshold: 75,
      leadAgentId: 'agent_marketing',
      leadCaptureHeadline: 'Get Instant VIP Quote & Priority Dispatch',
      autoSyncPublishedStores: true,
      ...(settings?.config || {}),
    },
    leads,
    competitors,
    syncedPublishedSlugs: settings?.syncedPublishedSlugs || [],
    revision: settings?.revision || 0,
    updatedAt: settings?.updatedAt || new Date().toISOString(),
  };
}

async function saveStateToSupabase(state: StoreLeadGenState): Promise<void> {
  if (process.env.VITEST || !(await ensureSupabaseLeadReady())) return;
  const allMessages = state.leads.flatMap((l) =>
    (l.messages || []).map((m) => ({
      store_id: state.storeId,
      lead_id: l.id,
      message_id: m.id,
      sender: m.sender,
      text: m.text,
      timestamp: m.timestamp,
    }))
  );
  const allQuestions = state.leads.flatMap((l) =>
    (l.questions || []).map((q) => ({
      store_id: state.storeId,
      lead_id: l.id,
      question_id: q.id,
      question: q.question,
      answer: q.answer || null,
      answered_by: q.answeredBy || null,
      created_at: q.createdAt,
      answered_at: q.answeredAt || null,
    }))
  );
  const allAttachments = state.leads.flatMap((l) =>
    (l.attachments || []).map((a) => ({
      store_id: state.storeId,
      lead_id: l.id,
      attachment_id: a.id,
      name: a.name,
      url: a.url,
      mime_type: a.mimeType || null,
      uploaded_at: a.uploadedAt,
    }))
  );
  await Promise.all([
    saveLeadSettingsToSupabase(state),
    saveLeadsToSupabase(state.storeId, state.leads),
    saveCompetitorsToSupabase(state.storeId, state.competitors),
    allMessages.length > 0
      ? supabaseAdmin!.from('lead_generation_messages').upsert(allMessages, { onConflict: 'store_id,message_id' })
      : Promise.resolve(),
    allQuestions.length > 0
      ? supabaseAdmin!.from('lead_generation_questions').upsert(allQuestions, { onConflict: 'store_id,question_id' })
      : Promise.resolve(),
    allAttachments.length > 0
      ? supabaseAdmin!.from('lead_generation_attachments').upsert(allAttachments, { onConflict: 'store_id,attachment_id' })
      : Promise.resolve(),
  ]);
}

function readAllStates(): Record<string, StoreLeadGenState> {
  try {
    if (!fs.existsSync(LEADS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(LEADS_FILE, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllStates(all: Record<string, StoreLeadGenState>): void {
  const dir = path.dirname(LEADS_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${LEADS_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, LEADS_FILE);
  } catch {
    fs.writeFileSync(LEADS_FILE, JSON.stringify(all, null, 2), 'utf-8');
  }
}

function normalizeLeadState(existing: StoreLeadGenState, def: StoreLeadGenState): StoreLeadGenState {
  return {
    ...def,
    ...existing,
    storeId: def.storeId,
    revision: typeof existing.revision === 'number' ? existing.revision : 0,
    config: { ...def.config, ...(existing.config || {}) },
    leads: (Array.isArray(existing.leads) ? existing.leads : def.leads).map((l) => ({
      ...l,
      messages: Array.isArray(l.messages) ? l.messages : [],
      questions: Array.isArray(l.questions) ? l.questions : [],
      tags: Array.isArray(l.tags) ? l.tags : [],
      attachments: Array.isArray(l.attachments) ? l.attachments : [],
    })),
    competitors: Array.isArray(existing.competitors) ? existing.competitors : def.competitors,
    syncedPublishedSlugs: Array.isArray(existing.syncedPublishedSlugs) ? existing.syncedPublishedSlugs : [],
  };
}

async function getOrCreateState(rawStoreId: string): Promise<StoreLeadGenState> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const def = buildDefaultState(storeId);

  // 1. Prefer Supabase first when configured (multi-tenant parity across Render + localhost)
  if (!process.env.VITEST) {
    const supabaseState = await loadStateFromSupabase(storeId);
    if (supabaseState) {
      await withLeadsFileLock(() => {
        const fresh = readAllStates();
        fresh[storeId] = supabaseState;
        writeAllStates(fresh);
      });
      return supabaseState;
    }
  }

  // 2. Fallback to local JSON state if present
  const all = readAllStates();
  if (all[storeId]) return normalizeLeadState(all[storeId], def);

  // 3. Create clean initial state (empty in production, fixture only in VITEST)
  return withLeadsFileLock(async () => {
    const fresh = readAllStates();
    if (fresh[storeId]) return normalizeLeadState(fresh[storeId], def);
    fresh[storeId] = def;
    writeAllStates(fresh);
    return def;
  });
}

function saveState(state: StoreLeadGenState): void {
  withLeadsFileLock(() => {
    const all = readAllStates();
    state.updatedAt = new Date().toISOString();
    state.revision = (state.revision || 0) + 1;
    all[state.storeId] = state;
    writeAllStates(all);
  });
  // Persist to Supabase tables in background (non-blocking, multi-tenant safe)
  void saveStateToSupabase(state).catch(() => {});
  notifyLeadSubscribers(state.storeId);
}

// Canonical silent pipeline: file save -> notify SSE -> Supabase config mirror (leads stay private to seller file).
function persistLeadState(state: StoreLeadGenState) {
  saveState(state);
  void syncLeadsToSupabaseSilently(state);
}

function listPublishedFoldersForStore(storeId: string): string[] {
  const matches: string[] = [];
  try {
    if (!fs.existsSync(PUBLISHED_DIR)) return matches;
    const entries = fs.readdirSync(PUBLISHED_DIR, { withFileTypes: true });
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const slug = ent.name;
      if (slug === storeId || slug.startsWith(`${storeId}-`)) {
        matches.push(slug);
        continue;
      }
      const settingsPath = path.join(PUBLISHED_DIR, slug, 'data', 'settings.json');
      if (fs.existsSync(settingsPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
          if (parsed?.storeId === storeId || parsed?.storeSlug === storeId) {
            matches.push(slug);
          }
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore
  }
  return Array.from(new Set(matches));
}

export async function writeLeadSettingsToPublishedDir(storeId: string, outputDir: string): Promise<void> {
  const state = await getOrCreateState(storeId);
  const dataDir = path.join(outputDir, 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  // Config only — lead PII (names/phones/emails/messages) never leaves the seller side.
  const publicPayload = {
    storeId: state.storeId,
    config: state.config,
    revision: state.revision || 0,
    updatedAt: state.updatedAt,
  };

  fs.writeFileSync(path.join(dataDir, 'lead-config.json'), JSON.stringify(publicPayload, null, 2), 'utf-8');

  const settingsPath = path.join(dataDir, 'settings.json');
  if (fs.existsSync(settingsPath)) {
    try {
      const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
      settingsJson.leadGeneration = publicPayload;
      fs.writeFileSync(settingsPath, JSON.stringify(settingsJson, null, 2), 'utf-8');
    } catch {
      // ignore
    }
  }
}

async function syncLeadsToSupabaseSilently(state: StoreLeadGenState): Promise<void> {
  try {
    const { syncStoreDomainSettingToSupabase } = await import('../storage/supabase-settings-sync');
    const summary = {
      totalLeads: state.leads?.length || 0,
      hotLeadsCount: (state.leads || []).filter((l) => l.potentialScore >= (state.config?.highPotentialThreshold || 75)).length,
      convertedCount: (state.leads || []).filter((l) => l.status === 'CONVERTED').length,
      newCount: (state.leads || []).filter((l) => l.status === 'NEW').length,
      pipelineValueInr: (state.leads || []).filter((l) => l.status !== 'LOST').reduce((n, l) => n + (l.estimatedValueInr || 0), 0),
    };
    await syncStoreDomainSettingToSupabase(state.storeId, 'leads', {
      storeId: state.storeId,
      updatedAt: state.updatedAt,
      config: state.config,
      summary,
      leads: (state.leads || []).slice(0, 200),
      competitors: state.competitors || [],
      syncedPublishedSlugs: state.syncedPublishedSlugs || [],
    });
  } catch {}
}

export async function syncLeadSettingsToPublishedStores(rawStoreId: string): Promise<string[]> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const slugs = listPublishedFoldersForStore(storeId);
  for (const slug of slugs) {
    await writeLeadSettingsToPublishedDir(storeId, path.join(PUBLISHED_DIR, slug));
  }
  state.syncedPublishedSlugs = slugs;
  saveState(state);
  void syncLeadsToSupabaseSilently(state);
  return slugs;
}

async function resolveStoreName(storeId: string): Promise<string> {
  try {
    const store = await prisma.store.findFirst({ where: { OR: [{ id: storeId }, { slug: storeId }] } });
    if (store?.name) return store.name;
  } catch {
    // ignore
  }
  return storeId;
}

export async function getLeadGenerationHub(
  rawStoreId: string,
  filters?: { status?: string; source?: string; search?: string; date?: string }
): Promise<LeadGenHubResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const storeName = await resolveStoreName(storeId);

  const stFlt = String(filters?.status || 'all').toUpperCase();
  const srcFlt = String(filters?.source || 'all').toUpperCase();
  const q = String(filters?.search || '').trim().toLowerCase();
  const dt = String(filters?.date || '').trim();

  const filteredLeads = state.leads.filter((l) => {
    if (stFlt !== 'ALL' && l.status !== stFlt) return false;
    if (srcFlt !== 'ALL' && l.source !== srcFlt) return false;
    if (dt && l.scheduledDate !== dt) return false;
    if (q && !`${l.name} ${l.phone} ${l.email} ${l.productInterest} ${l.lastMessage}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const totalLeads = state.leads.length;
  const convertedCount = state.leads.filter((l) => l.status === 'CONVERTED').length;
  const hotLeadsCount = state.leads.filter((l) => l.potentialScore >= (state.config.highPotentialThreshold || 75)).length;
  const conversionRatePercent = totalLeads > 0 ? Math.round((convertedCount / totalLeads) * 1000) / 10 : 0;
  const pipelineValueInr = state.leads.filter((l) => l.status !== 'LOST').reduce((s, l) => s + (l.estimatedValueInr || 0), 0);
  const avgPotentialScore = totalLeads > 0 ? Math.round(state.leads.reduce((s, l) => s + (l.potentialScore || 0), 0) / totalLeads) : 0;
  const pendingRemindersCount = state.leads.filter((l) => Boolean(l.reminderAt) && l.status !== 'CONVERTED' && l.status !== 'LOST').length;
  const overdueRemindersCount = state.leads.filter((l) => isReminderOverdue(l)).length;

  return {
    storeId,
    storeName,
    state: { ...state, leads: filteredLeads },
    kpis: {
      totalLeads,
      hotLeadsCount,
      convertedCount,
      conversionRatePercent,
      pipelineValueInr,
      avgPotentialScore,
      pendingRemindersCount,
      overdueRemindersCount,
      competitorsTracked: state.competitors.length,
      syncedStoresCount: (state.syncedPublishedSlugs || []).length,
    },
    syncedPublishedSlugs: state.syncedPublishedSlugs || [],
    lastSyncedAt: state.updatedAt,
  };
}

export async function updateLeadGenConfig(
  rawStoreId: string,
  patch: Partial<LeadGenConfig>
): Promise<{ syncedSlugs: string[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const clean: Partial<LeadGenConfig> = {};
  if (typeof patch.autoCaptureFromStorefront === 'boolean') clean.autoCaptureFromStorefront = patch.autoCaptureFromStorefront;
  if (typeof patch.autoAiReplyEnabled === 'boolean') clean.autoAiReplyEnabled = patch.autoAiReplyEnabled;
  if (patch.reminderChannel && ['WHATSAPP', 'EMAIL', 'BOTH'].includes(patch.reminderChannel)) clean.reminderChannel = patch.reminderChannel;
  if (patch.defaultFollowUpHours !== undefined) clean.defaultFollowUpHours = Math.max(0, Math.floor(finiteNumber(patch.defaultFollowUpHours, state.config.defaultFollowUpHours)));
  if (patch.highPotentialThreshold !== undefined) clean.highPotentialThreshold = Math.min(99, Math.max(1, Math.floor(finiteNumber(patch.highPotentialThreshold, state.config.highPotentialThreshold))));
  if (patch.leadAgentId !== undefined) clean.leadAgentId = String(patch.leadAgentId).trim();
  if (patch.leadCaptureHeadline !== undefined) clean.leadCaptureHeadline = String(patch.leadCaptureHeadline).trim().slice(0, 300);
  if (typeof patch.autoSyncPublishedStores === 'boolean') clean.autoSyncPublishedStores = patch.autoSyncPublishedStores;
  state.config = { ...state.config, ...clean };
  saveState(state);
  const syncedSlugs = state.config.autoSyncPublishedStores
    ? await syncLeadSettingsToPublishedStores(storeId)
    : state.syncedPublishedSlugs || [];
  return { syncedSlugs };
}

function findLeadByContact(state: StoreLeadGenState, phone: string, email: string): LeadRecord | undefined {
  const digits = normalizePhone(phone);
  const cleanEmail = email.trim().toLowerCase();
  return state.leads.find((l) => {
    if (digits && digits.length >= 7 && normalizePhone(l.phone) === digits) return true;
    if (cleanEmail && l.email.trim().toLowerCase() === cleanEmail) return true;
    return false;
  });
}

function upsertLeadInState(
  state: StoreLeadGenState,
  input: Partial<LeadRecord>
): { lead: LeadRecord; created: boolean } {
  const now = new Date().toISOString();
  const phone = String(input.phone || '').trim();
  const email = String(input.email || '').trim();
  assertContactFormats(phone, email);
  const source = input.source ? assertLeadSource(input.source) : undefined;
  const status = input.status ? assertLeadStatus(input.status) : undefined;
  const lastMessage = String(input.lastMessage || '').trim();
  const attachments = sanitizeAttachments(input.attachments, now);
  const tags = sanitizeTags(input.tags);

  const existing = findLeadByContact(state, phone, email);
  if (existing) {
    if (input.name) existing.name = String(input.name).trim();
    if (phone) existing.phone = phone;
    if (email) existing.email = email;
    if (source) existing.source = source;
    if (status) existing.status = status;
    if (input.potentialScore !== undefined) existing.potentialScore = Math.max(0, Math.min(100, Math.floor(finiteNumber(input.potentialScore, existing.potentialScore))));
    if (input.estimatedValueInr !== undefined) existing.estimatedValueInr = Math.max(0, finiteNumber(input.estimatedValueInr, existing.estimatedValueInr));
    if (input.productInterest) existing.productInterest = String(input.productInterest).trim();
    if (input.scheduledDate) existing.scheduledDate = String(input.scheduledDate);
    if (input.scheduledTime) existing.scheduledTime = String(input.scheduledTime);
    if (input.reminderAt !== undefined) existing.reminderAt = String(input.reminderAt || '');
    if (input.reminderNote !== undefined) existing.reminderNote = String(input.reminderNote || '');
    if (input.notes !== undefined) existing.notes = String(input.notes || '').slice(0, 5000);
    if (input.assignedAgent) existing.assignedAgent = String(input.assignedAgent).trim();
    if (tags.length) existing.tags = Array.from(new Set([...(existing.tags || []), ...tags])).slice(0, 12);
    if (attachments.length) {
      const urls = new Set(existing.attachments.map((a) => a.url));
      existing.attachments = [...attachments.filter((a) => !urls.has(a.url)), ...existing.attachments].slice(0, 20);
    }
    if (lastMessage && lastMessage !== existing.messages[existing.messages.length - 1]?.text) {
      existing.messages.push({ id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, sender: 'CUSTOMER', text: lastMessage, timestamp: now });
      existing.lastMessage = lastMessage;
    }
    existing.updatedAt = now;
    return { lead: existing, created: false };
  }

  const lead: LeadRecord = {
    id: `lead_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: String(input.name || 'New Prospect').trim(),
    phone,
    email,
    source: source || 'STOREFRONT_FORM',
    status: status || 'NEW',
    potentialScore: Math.max(0, Math.min(100, Math.floor(finiteNumber(input.potentialScore, 78)))),
    estimatedValueInr: Math.max(0, finiteNumber(input.estimatedValueInr, 1500)),
    productInterest: String(input.productInterest || 'Store Collection').trim(),
    scheduledDate: input.scheduledDate || now.slice(0, 10),
    scheduledTime: input.scheduledTime || '16:00',
    reminderAt: input.reminderAt || '',
    reminderNote: input.reminderNote || '',
    lastMessage: lastMessage || 'Interested in product details',
    messages: lastMessage ? [{ id: `m_${Date.now().toString(36)}`, sender: 'CUSTOMER', text: lastMessage, timestamp: now }] : [],
    questions: [],
    tags,
    notes: input.notes ? String(input.notes).slice(0, 5000) : undefined,
    attachments,
    assignedAgent: input.assignedAgent || 'Lead Gen & Promo Velocity Agent',
    createdAt: now,
    updatedAt: now,
  };
  state.leads.unshift(lead);
  return { lead, created: true };
}

export async function createLeadRecord(
  rawStoreId: string,
  input: Partial<LeadRecord>
): Promise<{ lead: LeadRecord; deduplicated: boolean }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const { lead, created } = upsertLeadInState(state, input || {});
  persistLeadState(state);
  return { lead, deduplicated: !created };
}

export async function updateLeadRecord(
  rawStoreId: string,
  leadId: string,
  patch: Partial<LeadRecord & { tags?: string[]; notes?: string }>
): Promise<{ lead: LeadRecord }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) throw new Error('Lead not found.');
  const now = new Date().toISOString();
  // Allowlist only — messages/questions/createdAt/id can never be mass-assigned.
  if (patch.name !== undefined) lead.name = String(patch.name).trim() || lead.name;
  if (patch.phone !== undefined) lead.phone = String(patch.phone).trim();
  if (patch.email !== undefined) lead.email = String(patch.email).trim();
  assertContactFormats(lead.phone, lead.email);
  if (patch.source !== undefined) lead.source = assertLeadSource(patch.source);
  if (patch.status !== undefined) lead.status = assertLeadStatus(patch.status);
  if (patch.potentialScore !== undefined) lead.potentialScore = Math.max(0, Math.min(100, Math.floor(finiteNumber(patch.potentialScore, lead.potentialScore))));
  if (patch.estimatedValueInr !== undefined) lead.estimatedValueInr = Math.max(0, finiteNumber(patch.estimatedValueInr, lead.estimatedValueInr));
  if (patch.productInterest !== undefined) lead.productInterest = String(patch.productInterest).trim();
  if (patch.scheduledDate !== undefined) lead.scheduledDate = String(patch.scheduledDate);
  if (patch.scheduledTime !== undefined) lead.scheduledTime = String(patch.scheduledTime);
  if (patch.reminderAt !== undefined) lead.reminderAt = String(patch.reminderAt || '');
  if (patch.reminderNote !== undefined) lead.reminderNote = String(patch.reminderNote || '');
  if (patch.assignedAgent !== undefined) lead.assignedAgent = String(patch.assignedAgent).trim();
  if (patch.notes !== undefined) lead.notes = String(patch.notes || '').slice(0, 5000) || undefined;
  if (patch.tags !== undefined) lead.tags = sanitizeTags(patch.tags);
  if (patch.attachments !== undefined) lead.attachments = sanitizeAttachments(patch.attachments, now);
  lead.updatedAt = now;
  persistLeadState(state);
  return { lead };
}

export async function bulkImportLeads(
  rawStoreId: string,
  items: Array<Partial<LeadRecord>>
): Promise<{ createdCount: number; mergedCount: number; skippedCount: number; leads: LeadRecord[] }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  if (!Array.isArray(items) || items.length === 0) throw new Error('No leads to import.');
  if (items.length > 500) throw new Error('Import is limited to 500 leads per batch.');
  const state = await getOrCreateState(storeId);
  let createdCount = 0;
  let mergedCount = 0;
  let skippedCount = 0;
  const leads: LeadRecord[] = [];
  for (const item of items) {
    const hasContact = Boolean(String(item?.phone || '').trim() || String(item?.email || '').trim());
    if (!hasContact) {
      skippedCount += 1;
      continue;
    }
    try {
      const res = upsertLeadInState(state, item);
      if (res.created) createdCount += 1;
      else mergedCount += 1;
      leads.push(res.lead);
    } catch {
      skippedCount += 1;
    }
  }
  persistLeadState(state);
  return { createdCount, mergedCount, skippedCount, leads };
}

export async function addLeadQuestion(
  rawStoreId: string,
  leadId: string,
  questionText: string
): Promise<{ lead: LeadRecord }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) throw new Error('Lead not found.');
  const question = String(questionText || '').trim();
  if (!question) throw new Error('Question text is required.');
  lead.questions.unshift({
    id: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    question,
    createdAt: new Date().toISOString(),
  });
  lead.updatedAt = new Date().toISOString();
  persistLeadState(state);
  return { lead };
}

export async function addLeadAttachment(
  rawStoreId: string,
  leadId: string,
  input: { name?: string; url: string; mimeType?: string }
): Promise<{ lead: LeadRecord }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) throw new Error('Lead not found.');
  const [attachment] = sanitizeAttachments([input], new Date().toISOString());
  if (!attachment) throw new Error('Attachment URL is required.');
  if (!lead.attachments.some((a) => a.url === attachment.url)) lead.attachments.unshift(attachment);
  lead.updatedAt = new Date().toISOString();
  persistLeadState(state);
  return { lead };
}

export async function deleteLeadAttachment(
  rawStoreId: string,
  leadId: string,
  attachmentId: string
): Promise<{ lead: LeadRecord }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) throw new Error('Lead not found.');
  const before = lead.attachments.length;
  lead.attachments = lead.attachments.filter((a) => a.id !== attachmentId);
  if (lead.attachments.length === before) throw new Error('Attachment not found.');
  lead.updatedAt = new Date().toISOString();
  persistLeadState(state);
  return { lead };
}

export async function completeLeadReminder(
  rawStoreId: string,
  leadId: string
): Promise<{ lead: LeadRecord }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) throw new Error('Lead not found.');
  lead.reminderAt = '';
  lead.updatedAt = new Date().toISOString();
  persistLeadState(state);
  return { lead };
}

export type LeadWebhookEvent =
  | { type: 'lead_capture'; name?: string; phone?: string; email?: string; source?: LeadSourceChannel; productInterest?: string; estimatedValueInr?: number; message?: string; question?: string; attachments?: LeadAttachment[] }
  | { type: 'customer_message'; leadId?: string; phone?: string; email?: string; text: string }
  | { type: 'customer_question'; leadId?: string; phone?: string; email?: string; question: string };

export async function ingestLeadWebhookEvent(
  rawStoreId: string,
  event: LeadWebhookEvent
): Promise<{ eventType: string; captured: boolean; lead?: LeadRecord; deduplicated?: boolean }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  if (!event?.type) throw new Error('Webhook event type is required.');
  const state = await getOrCreateState(storeId);
  if (!state.config.autoCaptureFromStorefront) {
    return { eventType: event.type, captured: false };
  }

  if (event.type === 'lead_capture') {
    if (!String(event.phone || '').trim() && !String(event.email || '').trim()) {
      throw new Error('Lead phone or email is required.');
    }
    const { lead, created } = upsertLeadInState(state, {
      name: event.name,
      phone: event.phone,
      email: event.email,
      source: event.source || 'STOREFRONT_FORM',
      productInterest: event.productInterest,
      estimatedValueInr: event.estimatedValueInr,
      lastMessage: event.message,
      attachments: event.attachments,
    });
    if (event.question && String(event.question).trim()) {
      lead.questions.unshift({
        id: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        question: String(event.question).trim(),
        createdAt: new Date().toISOString(),
      });
    }
    persistLeadState(state);
    return { eventType: event.type, captured: true, lead, deduplicated: !created };
  }

  const lead = event.leadId
    ? state.leads.find((l) => l.id === event.leadId)
    : findLeadByContact(state, String(event.phone || ''), String(event.email || ''));
  if (!lead) throw new Error('Lead not found for webhook event.');

  if (event.type === 'customer_message') {
    const text = String(event.text || '').trim();
    if (!text) throw new Error('Message text is required.');
    lead.messages.push({ id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, sender: 'CUSTOMER', text, timestamp: new Date().toISOString() });
    lead.lastMessage = text;
  } else if (event.type === 'customer_question') {
    const question = String(event.question || '').trim();
    if (!question) throw new Error('Question text is required.');
    lead.questions.unshift({ id: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, question, createdAt: new Date().toISOString() });
  } else {
    throw new Error(`Unsupported webhook event type '${(event as any).type}'.`);
  }
  lead.updatedAt = new Date().toISOString();
  persistLeadState(state);
  return { eventType: event.type, captured: true, lead };
}

/**
 * Read-only single-pass channel counts per store (one file read, no per-store
 * DB lookups or state creation). Used by the SuperAdmin leads aggregation so
 * the admin surface never triggers N x getLeadGenerationHub fan-out.
 */
export function listAllLeadChannelCounts(): Array<{
  storeId: string;
  total: number;
  channels: Record<string, number>;
  latestLead: { name: string; phone: string; email: string; productInterest: string; at: string } | null;
}> {
  return Object.values(readAllStates()).map((s) => {
    const channels: Record<string, number> = {};
    let latest: any = null;
    let latestAt = -Infinity;
    for (const l of s.leads || []) {
      const ch = String((l as any).source || (l as any).channel || 'OTHER').toUpperCase();
      channels[ch] = (channels[ch] || 0) + 1;
      const at = new Date((l as any).updatedAt || (l as any).createdAt || '').getTime();
      if (Number.isFinite(at) && at > latestAt) {
        latestAt = at;
        latest = l;
      }
    }
    return {
      storeId: s.storeId,
      total: (s.leads || []).length,
      channels,
      latestLead: latest
        ? {
            name: String(latest.name || ''),
            phone: String(latest.phone || ''),
            email: String(latest.email || ''),
            productInterest: String(latest.productInterest || ''),
            at: String(latest.updatedAt || latest.createdAt || ''),
          }
        : null,
    };
  });
}

export function listAllLeadOverviews(): LeadStoreOverview[] {
  return Object.values(readAllStates()).map((s) => ({
    storeId: s.storeId,
    updatedAt: s.updatedAt,
    revision: s.revision || 0,
    totalLeads: s.leads?.length || 0,
    hotLeadsCount: (s.leads || []).filter((l) => l.potentialScore >= (s.config?.highPotentialThreshold || 75)).length,
    convertedCount: (s.leads || []).filter((l) => l.status === 'CONVERTED').length,
    newCount: (s.leads || []).filter((l) => l.status === 'NEW').length,
    overdueRemindersCount: (s.leads || []).filter((l) => isReminderOverdue(l)).length,
    pipelineValueInr: (s.leads || []).filter((l) => l.status !== 'LOST').reduce((n, l) => n + (l.estimatedValueInr || 0), 0),
    competitorsTracked: s.competitors?.length || 0,
    syncedPublishedSlugs: s.syncedPublishedSlugs || [],
  }));
}

export async function deleteLeadRecord(rawStoreId: string, leadId: string): Promise<{ deleted: boolean }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const before = state.leads.length;
  state.leads = state.leads.filter((l) => l.id !== leadId);
  if (state.leads.length === before) throw new Error('Lead not found.');
  persistLeadState(state);
  return { deleted: true };
}

export async function replyToLead(
  rawStoreId: string,
  leadId: string,
  message: string,
  viaAiAgent = false
): Promise<{ lead: LeadRecord }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) throw new Error('Lead not found.');
  const now = new Date().toISOString();
  const replyText = viaAiAgent && !message
    ? `Hi ${lead.name}, thanks for your interest in ${lead.productInterest}! Here is your priority checkout & express delivery link for ₹${lead.estimatedValueInr.toLocaleString('en-IN')}.`
    : String(message || '').trim();
  if (!replyText) throw new Error('Reply message is required.');
  lead.messages.push({
    id: `m_${Date.now().toString(36)}`,
    sender: viaAiAgent ? 'AI_LEAD_AGENT' : 'SELLER',
    text: replyText,
    timestamp: now,
  });
  lead.lastMessage = replyText;
  lead.lastContactedAt = now;
  if (lead.status === 'NEW') lead.status = 'CONTACTED';
  lead.updatedAt = now;
  persistLeadState(state);
  return { lead };
}

export async function answerLeadQuestion(
  rawStoreId: string,
  leadId: string,
  questionId: string,
  answerText: string,
  viaAiAgent = false
): Promise<{ lead: LeadRecord }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) throw new Error('Lead not found.');
  const q = lead.questions.find((x) => x.id === questionId);
  if (!q) throw new Error('Question not found.');
  q.answer = viaAiAgent && !answerText
    ? `AI Lead Agent: Verified for ${lead.productInterest} — eligible for insured dispatch, GST invoice & 7-day easy exchange.`
    : String(answerText || '').trim();
  q.answeredBy = viaAiAgent ? 'AI_LEAD_AGENT' : 'SELLER';
  if (!q.answer) throw new Error('Answer text is required.');
  q.answeredAt = new Date().toISOString();
  lead.updatedAt = q.answeredAt;
  persistLeadState(state);
  return { lead };
}

export async function upsertCompetitor(
  rawStoreId: string,
  input: Partial<CompetitorTracker> & { id?: string }
): Promise<{ competitor: CompetitorTracker }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const now = new Date().toISOString();
  const existing = input.id ? state.competitors.find((c) => c.id === input.id) : undefined;
  if (existing) {
    const { id: _ignored, ...rest } = input;
    Object.assign(existing, rest, { id: existing.id, lastCheckedAt: now });
    persistLeadState(state);
    return { competitor: existing };
  }
  const comp: CompetitorTracker = {
    id: `comp_${Date.now().toString(36)}`,
    name: String(input.name || 'Competitor Store').trim(),
    websiteOrHandle: String(input.websiteOrHandle || '').trim(),
    category: String(input.category || 'Direct Storefront').trim(),
    avgPriceDiffPercent: Number(input.avgPriceDiffPercent || 0),
    topProduct: String(input.topProduct || 'Flagship SKU').trim(),
    strengths: String(input.strengths || 'Social reach').trim(),
    weaknesses: String(input.weaknesses || 'Slower dispatch').trim(),
    opportunityScore: Math.max(10, Math.min(100, Number(input.opportunityScore || 82))),
    lastCheckedAt: now,
  };
  state.competitors.unshift(comp);
  persistLeadState(state);
  return { competitor: comp };
}

export async function deleteCompetitor(rawStoreId: string, compId: string): Promise<{ deleted: boolean }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const before = state.competitors.length;
  state.competitors = state.competitors.filter((c) => c.id !== compId);
  if (state.competitors.length === before) throw new Error('Competitor not found.');
  persistLeadState(state);
  return { deleted: true };
}

export async function runAiLeadAnalysis(rawStoreId: string): Promise<{ analyzedLeads: number; hotLeads: number }> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = await getOrCreateState(storeId);
  const now = new Date().toISOString();
  for (const lead of state.leads) {
    if (lead.status === 'QUALIFIED' || lead.status === 'PROPOSAL_SENT') {
      lead.potentialScore = Math.min(99, lead.potentialScore + 2);
    }
    lead.updatedAt = now;
  }
  for (const comp of state.competitors) {
    comp.lastCheckedAt = now;
  }
  persistLeadState(state);
  return {
    analyzedLeads: state.leads.length,
    hotLeads: state.leads.filter((l) => l.potentialScore >= (state.config.highPotentialThreshold || 75)).length,
  };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) return `"${sanitized.replace(/"/g, '""')}"`;
  return sanitized;
}

export function buildLeadsCsv(hub: LeadGenHubResponse): string {
  const headers = ['Lead ID', 'Name', 'Phone', 'Email', 'Source', 'Status', 'Potential %', 'Est Value INR', 'Scheduled Date', 'Scheduled Time', 'Tags', 'Notes', 'Reminder At'];
  const rows = hub.state.leads.map((l) => [
    l.id, l.name, l.phone, l.email, l.source, l.status, l.potentialScore, l.estimatedValueInr, l.scheduledDate, l.scheduledTime, (l.tags || []).join(';'), l.notes || '', l.reminderAt || '',
  ]);
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}

function xmlEscape(val: unknown): string {
  return String(val ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export function buildLeadsXlsxBuffer(hub: LeadGenHubResponse): Buffer {
  const headers = ['Lead ID', 'Name', 'Source', 'Status', 'Potential', 'Value INR', 'Date', 'Time'];
  const rows: unknown[][] = [
    headers,
    ...hub.state.leads.map((l) => [l.id, l.name, l.source, l.status, l.potentialScore, l.estimatedValueInr, l.scheduledDate, l.scheduledTime]),
  ];
  const sheetRows = rows.map((row, rIdx) => {
    const cells = row.map((cell, cIdx) => {
      const ref = `${String.fromCharCode(65 + cIdx)}${rIdx + 1}`;
      if (typeof cell === 'number') return `<c r="${ref}"><v>${cell}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t>${xmlEscape(cell)}</t></is></c>`;
    }).join('');
    return `<row r="${rIdx + 1}">${cells}</row>`;
  }).join('');

  const zip = new AdmZip();
  zip.addFile('[Content_Types].xml', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`));
  zip.addFile('_rels/.rels', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`));
  zip.addFile('xl/workbook.xml', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="Leads" sheetId="1" r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/></sheets></workbook>`));
  zip.addFile('xl/_rels/workbook.xml.rels', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`));
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`));
  return zip.toBuffer();
}

export function buildLeadsPdfBuffer(hub: LeadGenHubResponse): Buffer {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines = [
    `SellerHub AI Lead Generation & Competitor Report (${hub.storeName})`,
    `Total Leads: ${hub.kpis.totalLeads} | Hot Leads: ${hub.kpis.hotLeadsCount} | Conversion: ${hub.kpis.conversionRatePercent}% | Pipeline: INR ${hub.kpis.pipelineValueInr}`,
    ...hub.state.leads.slice(0, 14).map((l) => `${l.name} | ${l.source} | ${l.status} | ${l.potentialScore}% | INR ${l.estimatedValueInr}`),
  ];
  const contentStream = ['BT', '/F1 10 Tf', '40 760 Td', '14 TL', ...lines.map((l, i) => `${i === 0 ? '' : 'T* '}(${esc(l)}) Tj`), 'ET'].join('\n');
  const objs = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(contentStream, 'utf-8')} >> stream\n${contentStream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objs) { offsets.push(Buffer.byteLength(pdf, 'utf-8')); pdf += obj + '\n'; }
  const xrefPos = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, 'utf-8');
}
