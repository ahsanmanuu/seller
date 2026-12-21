import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { aiChatConfigService } from './ai-chat-config';
import { settingsService } from './settings';
import { getTenantStoreAliases, normalizeTenantStoreId } from '../security/tenant';
import { emitRealtimeEvent } from '../realtime/event-bus';

export type SupportChannel = 'LIVE_CHAT' | 'WHATSAPP' | 'EMAIL' | 'PLATFORM_SUPPORT';
export type SupportPriority = 'URGENT' | 'HIGH' | 'NORMAL' | 'LOW';
export type SupportStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_CUSTOMER' | 'RESOLVED' | 'CLOSED';
export type SupportCategory =
  | 'ORDER_ISSUE'
  | 'RETURN_REFUND'
  | 'PAYMENT_PAYOUT'
  | 'PRODUCT_QUERY'
  | 'TECHNICAL';

export interface SupportMessage {
  id: string;
  sender: 'CUSTOMER' | 'SELLER' | 'AI_BOT';
  senderName: string;
  text: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface SupportConversation {
  id: string;
  ticketNumber: string;
  storeId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  orderNumber?: string;
  subject: string;
  channel: SupportChannel;
  category: SupportCategory;
  priority: SupportPriority;
  status: SupportStatus;
  assignedAgent: string;
  firstResponseSeconds?: number;
  csatRating?: number;
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface StoreSupportState {
  storeId: string;
  conversations: SupportConversation[];
  updatedAt: string;
}

export interface SupportSummaryKPIs {
  totalConversations: number;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
  urgentCount: number;
  avgFirstResponseSec: number;
  slaCompliancePercent: number;
  avgCsat: number;
}

export interface SupportDashboardResponse {
  storeId: string;
  storeName: string;
  kpis: SupportSummaryKPIs;
  conversations: SupportConversation[];
  chatConfig: any;
  cannedMacros: Array<{ id: string; label: string; text: string }>;
  lastSyncedAt: string;
}

const SUPPORT_FILE = path.resolve(process.cwd(), 'data', 'seller-support.json');

const DEFAULT_MACROS = [
  {
    id: 'macro_track',
    label: 'Share Tracking & SLA',
    text: 'Thank you for reaching out! Your order is prioritized via Insured Express Courier and is scheduled for delivery within 24–48 hours.',
  },
  {
    id: 'macro_refund',
    label: 'Instant Refund Assurance',
    text: 'We have initiated your refund/replacement review. Once confirmed, funds reflect in your original UPI/Bank method within 2–3 business days.',
  },
  {
    id: 'macro_promo',
    label: 'VIP Privilege Code',
    text: 'As a valued customer, please enjoy our privilege code FREESHIP on your next order for complimentary insured express shipping!',
  },
  {
    id: 'macro_escalate',
    label: 'Escalate to Senior Ops',
    text: 'I have escalated this ticket to our Senior Merchant Operations Specialist for immediate resolution. We will update you shortly.',
  },
];

function readAllSupport(): Record<string, StoreSupportState> {
  try {
    if (!fs.existsSync(SUPPORT_FILE)) return {};
    const raw = fs.readFileSync(SUPPORT_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllSupport(map: Record<string, StoreSupportState>): void {
  const dir = path.dirname(SUPPORT_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(SUPPORT_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

function getOrCreateSupportState(rawStoreId: string): StoreSupportState {
  const requested = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const all = readAllSupport();
  // Canonicalize legacy alias buckets (artisancrafts <-> store_artisan_01 ...)
  // into one ticket pool per store, merging any pre-existing alias buckets.
  const aliases = getTenantStoreAliases(requested);
  const canonical = aliases.includes('artisancrafts') ? 'artisancrafts' : requested;
  if (canonical !== requested || aliases.length > 1) {
    const present = aliases.map((a) => all[a]).filter(Boolean) as StoreSupportState[];
    if (present.length === 1 && present[0].storeId === canonical) return present[0];
    if (present.length > 0) {
      const byId = new Map<string, SupportConversation>();
      for (const st of present) for (const conv of st.conversations || []) byId.set(conv.id, conv);
      const merged: StoreSupportState = {
        storeId: canonical,
        conversations: [...byId.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
        updatedAt: new Date().toISOString(),
      };
      for (const a of aliases) delete all[a];
      all[canonical] = merged;
      writeAllSupport(all);
      return merged;
    }
    if (all[canonical]) return all[canonical];
  }
  const storeId = canonical;
  if (all[storeId]) {
    return all[storeId];
  }

  const now = new Date();
  const initial: StoreSupportState = {
    storeId,
    conversations: [
      {
        id: `conv_${storeId}_welcome`,
        ticketNumber: `TKT-${storeId.slice(0, 4).toUpperCase()}-1001`,
        storeId,
        customerName: 'SellerHub Concierge',
        customerEmail: 'support@sellerhub.in',
        subject: '24/7 Merchant Support & Live Chat Active',
        channel: 'PLATFORM_SUPPORT',
        category: 'TECHNICAL',
        priority: 'NORMAL',
        status: 'OPEN',
        assignedAgent: 'Concierge AI + Ops',
        firstResponseSeconds: 18,
        csatRating: 5,
        messages: [
          {
            id: `msg_${Date.now()}`,
            sender: 'AI_BOT',
            senderName: 'SellerHub Support Bot',
            text: `Welcome to the Support & Live Chat Command Center for ${storeId}. Customer inquiries, storefront live chats, and platform escalations sync here in real time.`,
            createdAt: now.toISOString(),
          },
        ],
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ],
    updatedAt: now.toISOString(),
  };

  all[storeId] = initial;
  writeAllSupport(all);
  return initial;
}

function saveSupportState(state: StoreSupportState): void {
  const all = readAllSupport();
  state.updatedAt = new Date().toISOString();
  all[state.storeId] = state;
  writeAllSupport(all);
  emitRealtimeEvent({ table: 'customer_tickets', eventType: 'UPDATE', storeId: state.storeId, recordId: state.storeId });
  if (!process.env.VITEST || process.env.FORCE_SUPABASE_TEST_SYNC === '1') {
    import('../storage/supabase-settings-sync')
      .then((m) => m.syncSupportTicketsToSupabaseSilently(state.storeId, state.conversations || []))
      .catch(() => {});
  }
}

export async function getStoreSupportDashboard(
  rawStoreId: string,
  filters?: {
    status?: string;
    priority?: string;
    channel?: string;
    search?: string;
  }
): Promise<SupportDashboardResponse> {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateSupportState(storeId);
  const [settings, chatConfig] = await Promise.all([
    settingsService.get(undefined, storeId).catch(() => null),
    aiChatConfigService.getConfig(storeId).catch(() => null),
  ]);

  const storeName =
    settings?.storeName ||
    storeId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const allConvs = [...state.conversations].sort(
    (a, b) => (new Date(b.updatedAt).getTime() || 0) - (new Date(a.updatedAt).getTime() || 0)
  );
  const kpiConvs = allConvs.filter(
    (c) => c.id !== `conv_${storeId}_welcome` && c.customerEmail !== 'support@sellerhub.in'
  );

  let openCount = 0;
  let inProgressCount = 0;
  let resolvedCount = 0;
  let urgentCount = 0;
  let responseSum = 0;
  let responseCount = 0;
  let csatSum = 0;
  let csatCount = 0;
  let slaMet = 0;

  for (const c of kpiConvs) {
    if (c.status === 'OPEN') openCount += 1;
    else if (c.status === 'IN_PROGRESS' || c.status === 'WAITING_CUSTOMER') inProgressCount += 1;
    else if (c.status === 'RESOLVED' || c.status === 'CLOSED') resolvedCount += 1;

    if (c.priority === 'URGENT' && c.status !== 'RESOLVED' && c.status !== 'CLOSED') {
      urgentCount += 1;
    }
    if (typeof c.firstResponseSeconds === 'number' && c.firstResponseSeconds > 0) {
      responseSum += c.firstResponseSeconds;
      responseCount += 1;
      if (c.firstResponseSeconds <= 300) slaMet += 1;
    }
    if (typeof c.csatRating === 'number' && c.csatRating > 0) {
      csatSum += c.csatRating;
      csatCount += 1;
    }
  }

  const avgFirstResponseSec = responseCount > 0 ? Math.round(responseSum / responseCount) : 0;
  const slaCompliancePercent =
    responseCount > 0 ? Math.round((slaMet / responseCount) * 1000) / 10 : 100;
  const avgCsat = csatCount > 0 ? Math.round((csatSum / csatCount) * 100) / 100 : 0;

  let filtered = allConvs;
  if (filters?.status && filters.status !== 'ALL') {
    const st = filters.status.toUpperCase();
    filtered = filtered.filter((c) => c.status === st);
  }
  if (filters?.priority && filters.priority !== 'ALL') {
    const pr = filters.priority.toUpperCase();
    filtered = filtered.filter((c) => c.priority === pr);
  }
  if (filters?.channel && filters.channel !== 'ALL') {
    const ch = filters.channel.toUpperCase();
    filtered = filtered.filter((c) => c.channel === ch);
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase().trim();
    filtered = filtered.filter(
      (c) =>
        c.ticketNumber.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.customerEmail.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        (c.orderNumber || '').toLowerCase().includes(q)
    );
  }

  return {
    storeId,
    storeName,
    kpis: {
      totalConversations: allConvs.length,
      openCount,
      inProgressCount,
      resolvedCount,
      urgentCount,
      avgFirstResponseSec,
      slaCompliancePercent,
      avgCsat,
    },
    conversations: filtered,
    chatConfig,
    cannedMacros: DEFAULT_MACROS,
    lastSyncedAt: new Date().toISOString(),
  };
}

export function createSupportConversation(
  rawStoreId: string,
  input: {
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    orderNumber?: string;
    subject: string;
    message: string;
    channel?: SupportChannel;
    category?: SupportCategory;
    priority?: SupportPriority;
  }
): SupportConversation {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateSupportState(storeId);

  if (!input.customerName?.trim() || !input.subject?.trim() || !input.message?.trim()) {
    throw new Error('Customer name, subject, and initial message are required.');
  }

  const now = new Date().toISOString();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const conv: SupportConversation = {
    id: `conv_${Date.now()}_${suffix}`,
    ticketNumber: `TKT-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${suffix}`,
    storeId,
    customerName: input.customerName.trim(),
    customerEmail: (input.customerEmail || 'buyer@store.in').trim(),
    customerPhone: input.customerPhone?.trim() || undefined,
    orderNumber: input.orderNumber?.trim() || undefined,
    subject: input.subject.trim(),
    channel: input.channel || 'LIVE_CHAT',
    category: input.category || 'ORDER_ISSUE',
    priority: input.priority || 'NORMAL',
    status: 'OPEN',
    assignedAgent: 'Merchant Support',
    messages: [
      {
        id: `msg_${Date.now()}_${suffix}`,
        sender: 'CUSTOMER',
        senderName: input.customerName.trim(),
        text: input.message.trim(),
        createdAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  state.conversations.unshift(conv);
  saveSupportState(state);
  return conv;
}

export function appendSupportReply(
  rawStoreId: string,
  input: {
    conversationId: string;
    sender?: 'CUSTOMER' | 'SELLER' | 'AI_BOT';
    senderName?: string;
    text: string;
    attachmentUrl?: string;
    attachmentName?: string;
  }
): SupportConversation {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateSupportState(storeId);
  const conv = state.conversations.find((c) => c.id === input.conversationId);
  if (!conv) throw new Error('Support conversation not found.');
  if (!input.text?.trim() && !input.attachmentUrl) {
    throw new Error('Reply text or attachment is required.');
  }

  const now = new Date();
  const sender = input.sender || 'SELLER';
  conv.messages.push({
    id: `msg_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    sender,
    senderName:
      input.senderName?.trim() ||
      (sender === 'SELLER' ? 'Store Merchant' : sender === 'AI_BOT' ? 'AI Support Copilot' : conv.customerName),
    text: (input.text || '').trim(),
    attachmentUrl: input.attachmentUrl,
    attachmentName: input.attachmentName,
    createdAt: now.toISOString(),
  });

  if (sender !== 'CUSTOMER' && !conv.firstResponseSeconds) {
    const createdMs = new Date(conv.createdAt).getTime();
    conv.firstResponseSeconds = Math.max(5, Math.round((now.getTime() - createdMs) / 1000));
  }
  if (sender === 'SELLER' && conv.status === 'OPEN') {
    conv.status = 'IN_PROGRESS';
  }
  conv.updatedAt = now.toISOString();

  saveSupportState(state);
  return conv;
}

export function updateSupportTicketMeta(
  rawStoreId: string,
  input: {
    conversationId: string;
    status?: SupportStatus;
    priority?: SupportPriority;
    csatRating?: number;
    assignedAgent?: string;
  }
): SupportConversation {
  const storeId = normalizeTenantStoreId(rawStoreId, 'artisancrafts');
  const state = getOrCreateSupportState(storeId);
  const conv = state.conversations.find((c) => c.id === input.conversationId);
  if (!conv) throw new Error('Support conversation not found.');

  if (input.status) conv.status = input.status;
  if (input.priority) conv.priority = input.priority;
  if (typeof input.csatRating === 'number' && input.csatRating >= 1 && input.csatRating <= 5) {
    conv.csatRating = input.csatRating;
  }
  if (input.assignedAgent) conv.assignedAgent = input.assignedAgent.trim();
  conv.updatedAt = new Date().toISOString();

  saveSupportState(state);
  return conv;
}

// Buyer/admin cross-store ticket lookups (additive; seller flows unchanged).
export function listBuyerSupportTickets(email: string): SupportConversation[] {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return [];
  const all = readAllSupport();
  return Object.values(all)
    .flatMap((s) => s.conversations || [])
    .filter((c) => String(c.customerEmail || '').trim().toLowerCase() === target)
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export function listAllSupportTickets(): SupportConversation[] {
  const all = readAllSupport();
  return Object.values(all)
    .flatMap((s) => s.conversations || [])
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export function findSupportTicket(conversationId: string): { storeId: string; conversation: SupportConversation } | null {
  const all = readAllSupport();
  for (const state of Object.values(all)) {
    const conv = (state.conversations || []).find((c) => c.id === conversationId || c.ticketNumber === conversationId);
    if (conv) return { storeId: state.storeId, conversation: conv };
  }
  return null;
}

export function generateAiSuggestedReply(conv: SupportConversation, storeName: string): string {
  const lastCustomerMsg =
    [...conv.messages].reverse().find((m) => m.sender === 'CUSTOMER')?.text || conv.subject;
  const lower = lastCustomerMsg.toLowerCase();

  if (lower.includes('refund') || lower.includes('return') || lower.includes('cancel')) {
    return `Hi ${conv.customerName}, thank you for contacting ${storeName}. We have prioritized ${conv.orderNumber ? `order #${conv.orderNumber}` : 'your request'} under our Buyer Protection guarantee and initiated a fast-track refund/return check. You will receive an automated confirmation shortly.`;
  }
  if (lower.includes('track') || lower.includes('deliver') || lower.includes('ship') || lower.includes('where')) {
    return `Hi ${conv.customerName}, your ${conv.orderNumber ? `order #${conv.orderNumber}` : 'shipment'} from ${storeName} is dispatched via Insured Express Courier. We are sending the live tracking link to ${conv.customerEmail} right now.`;
  }
  return `Hi ${conv.customerName}, thanks for reaching out to ${storeName} regarding "${conv.subject}". Our support specialist is reviewing your request and will ensure a complete resolution today.`;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function buildSupportCsv(conversations: SupportConversation[]): string {
  const headers = [
    'Ticket Number',
    'Created At',
    'Customer Name',
    'Email',
    'Order #',
    'Channel',
    'Category',
    'Priority',
    'Status',
    'Messages Count',
    'First Response (Sec)',
    'CSAT',
    'Subject',
  ];
  const rows = conversations.map((c) => [
    c.ticketNumber,
    c.createdAt.slice(0, 19).replace('T', ' '),
    c.customerName,
    c.customerEmail,
    c.orderNumber || '',
    c.channel,
    c.category,
    c.priority,
    c.status,
    c.messages.length,
    c.firstResponseSeconds ?? '',
    c.csatRating ?? '',
    c.subject,
  ]);
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}

function xmlEscape(val: unknown): string {
  return String(val ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildSheetXml(rows: Array<Array<string | number>>): string {
  const sheetRows = rows
    .map((row, rIdx) => {
      const styleId = rIdx === 0 ? ' s="1"' : '';
      const cells = row
        .map((cell, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return `<c r="${ref}"${styleId}><v>${cell}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"${styleId}><is><t>${xmlEscape(cell)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`;
}

export function buildSupportExcelBuffer(summary: SupportDashboardResponse): Buffer {
  const zip = new AdmZip();

  const ticketRows: Array<Array<string | number>> = [
    [
      'Ticket Number',
      'Date',
      'Customer',
      'Email',
      'Order #',
      'Channel',
      'Category',
      'Priority',
      'Status',
      'Messages',
      'First Response (s)',
      'CSAT',
      'Subject',
    ],
    ...summary.conversations.map((c) => [
      c.ticketNumber,
      c.createdAt.slice(0, 19).replace('T', ' '),
      c.customerName,
      c.customerEmail,
      c.orderNumber || '',
      c.channel,
      c.category,
      c.priority,
      c.status,
      c.messages.length,
      c.firstResponseSeconds || 0,
      c.csatRating || 0,
      c.subject,
    ]),
  ];

  const transcriptRows: Array<Array<string | number>> = [
    ['Ticket Number', 'Timestamp', 'Sender', 'Name', 'Message'],
    ...summary.conversations.flatMap((c) =>
      c.messages.map((m) => [
        c.ticketNumber,
        m.createdAt.slice(0, 19).replace('T', ' '),
        m.sender,
        m.senderName,
        m.text,
      ])
    ),
  ];

  zip.addFile(
    '[Content_Types].xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
      'utf-8'
    )
  );
  zip.addFile(
    '_rels/.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/workbook.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Support Tickets" sheetId="1" r:id="rId1"/>
    <sheet name="Chat Transcripts" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/_rels/workbook.xml.rels',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
      'utf-8'
    )
  );
  zip.addFile(
    'xl/styles.xml',
    Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/></patternFill></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>
</styleSheet>`,
      'utf-8'
    )
  );
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(buildSheetXml(ticketRows), 'utf-8'));
  zip.addFile('xl/worksheets/sheet2.xml', Buffer.from(buildSheetXml(transcriptRows), 'utf-8'));
  return zip.toBuffer();
}

function pdfEscape(str: string): string {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function buildSupportPdfBuffer(summary: SupportDashboardResponse): Buffer {
  const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
    { text: 'SELLERHUB SUPPORT & LIVE CHAT SLA REPORT', bold: true, size: 13 },
    {
      text: `Store: ${summary.storeName} (${summary.storeId})   |   Generated: ${summary.lastSyncedAt.slice(0, 19).replace('T', ' ')} UTC`,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    {
      text: `Tickets: ${summary.kpis.totalConversations}   |   Open: ${summary.kpis.openCount}   |   Avg First Response: ${summary.kpis.avgFirstResponseSec}s   |   SLA: ${summary.kpis.slaCompliancePercent}%   |   CSAT: ${summary.kpis.avgCsat}/5`,
      bold: true,
      size: 9,
    },
    { text: '--------------------------------------------------------------------------------------------------', size: 8 },
    { text: 'TICKET #           CHANNEL     PRIORITY  STATUS       CUSTOMER             SUBJECT', bold: true, size: 8 },
  ];

  for (const c of summary.conversations.slice(0, 38)) {
    const t = c.ticketNumber.slice(0, 17).padEnd(18, ' ');
    const ch = c.channel.slice(0, 10).padEnd(11, ' ');
    const pr = c.priority.slice(0, 8).padEnd(9, ' ');
    const st = c.status.slice(0, 11).padEnd(12, ' ');
    const cust = c.customerName.slice(0, 19).padEnd(20, ' ');
    const subj = c.subject.slice(0, 28);
    lines.push({ text: `${t} ${ch} ${pr} ${st} ${cust} ${subj}`, size: 8 });
  }

  const streamOps: string[] = ['BT'];
  let y = 760;
  for (const line of lines) {
    const font = line.bold ? '/F2' : '/F1';
    const size = line.size || 9;
    streamOps.push(`${font} ${size} Tf`);
    streamOps.push(`1 0 0 1 40 ${y} Tm`);
    streamOps.push(`(${pdfEscape(line.text)}) Tj`);
    y -= size + 5;
    if (y < 40) break;
  }
  streamOps.push('ET');
  const contentStream = streamOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf-8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf-8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf-8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf-8');
}
