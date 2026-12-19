import fs from 'fs';
import path from 'path';
import { isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { resolveRuntimeDataFile, atomicWriteJsonFile, LEGACY_FALLBACK_DIR } from './runtime-paths';
import { emitRealtimeEvent } from '../realtime/event-bus';

export interface ContactInquiryData {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  topic?: string;
  inquiry: string;
  status: 'unread' | 'contacted' | 'resolved';
  storeId?: string;
  createdAt: string;
  updatedAt?: string;
}

const FALLBACK_FILE = resolveRuntimeDataFile('inquiries.json', [
  path.join(LEGACY_FALLBACK_DIR, 'inquiries.json'),
]);

// No seed inquiries — the inbox starts empty and fills only from real submissions.
const SEED_INQUIRIES: ContactInquiryData[] = [];

function loadInquiries(): ContactInquiryData[] {
  try {
    if (fs.existsSync(FALLBACK_FILE)) {
      const data = fs.readFileSync(FALLBACK_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('[contactService] Could not read inquiries file:', err);
  }
  return [...SEED_INQUIRIES];
}

function saveInquiries(inquiries: ContactInquiryData[]): void {
  try {
    atomicWriteJsonFile(FALLBACK_FILE, inquiries);
  } catch (err) {
    console.warn('[contactService] Could not save inquiries file:', err);
  }
  emitRealtimeEvent({ table: 'inquiries', eventType: 'UPDATE', storeId: null, recordId: 'contact' });
}

export const contactService = {
  async submitInquiry(data: {
    fullName: string;
    email: string;
    phone?: string;
    topic?: string;
    inquiry: string;
    storeId?: string;
  }): Promise<ContactInquiryData> {
    const list = loadInquiries();
    const newInquiry: ContactInquiryData = {
      id: `inq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      topic: data.topic || 'general',
      inquiry: data.inquiry,
      status: 'unread',
      storeId: normalizeTenantStoreId(data.storeId, 'artisancrafts'),
      createdAt: new Date().toISOString(),
    };
    list.unshift(newInquiry);
    saveInquiries(list);
    return newInquiry;
  },

  async listInquiries(storeId?: string): Promise<ContactInquiryData[]> {
    const list = loadInquiries();
    if (!storeId) return list;
    return list.filter((item) => isTenantMatch(item.storeId, storeId));
  },

  async updateStatus(
    id: string,
    status: ContactInquiryData['status'],
    storeId?: string
  ): Promise<ContactInquiryData | null> {
    const list = loadInquiries();
    const idx = list.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    if (storeId && !isTenantMatch(list[idx].storeId, storeId)) return null;
    list[idx] = { ...list[idx], status, updatedAt: new Date().toISOString() };
    saveInquiries(list);
    return list[idx];
  },
};
