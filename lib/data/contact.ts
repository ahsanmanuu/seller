import fs from 'fs';
import path from 'path';
import { isTenantMatch, normalizeTenantStoreId } from '../security/tenant';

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

const FALLBACK_FILE = path.join(process.cwd(), 'lib', 'data', 'fallback', 'inquiries.json');

// Initial seed inquiries if no file exists
const SEED_INQUIRIES: ContactInquiryData[] = [
  {
    id: 'inq_1730970000000_seed1',
    fullName: 'Maharaja Craft Collector',
    email: 'collector@artisancrafts.in',
    phone: '+91 98765 43210',
    topic: 'custom-craft',
    inquiry: 'Interested in commissioning a bespoke 24-inch brass Urli with custom temple engravings and temple bell rims.',
    status: 'unread',
    storeId: 'artisancrafts',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    id: 'inq_1730960000000_seed2',
    fullName: 'Ananya Deshmukh',
    email: 'ananya@heritagefabrics.org',
    phone: '+91 91234 56789',
    topic: 'bulk-order',
    inquiry: 'Requesting wholesale catalog and artisan provenance certificates for 50 Banarasi silk stoles for an international cultural summit.',
    status: 'contacted',
    storeId: 'artisancrafts',
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
  },
];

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
    const dir = path.dirname(FALLBACK_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(inquiries, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[contactService] Could not save inquiries file:', err);
  }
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
