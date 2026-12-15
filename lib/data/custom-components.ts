/**
 * Custom HTML Component Data Service
 * Supports CRUD on user-customized Bootstrap and HTML components via Prisma with memory/file fallback.
 */

import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { getTenantStoreAliases, isTenantMatch, normalizeTenantStoreId } from '@/lib/security/tenant';
import { supabaseAdmin, isSupabaseConfigured } from '@/lib/storage/supabase-storage';

// Singleton Prisma instance
let prismaInstance: PrismaClient | null = null;
function getPrisma(): PrismaClient {
  if (!prismaInstance) {
    prismaInstance = new PrismaClient();
  }
  return prismaInstance;
}

export interface CustomHtmlComponentRecord {
  id: string;
  storeId: string;
  name: string;
  category: string;
  description?: string | null;
  icon?: string | null;
  htmlMarkup: string;
  bootstrapClasses: string;
  customCss: string;
  customJs: string;
  customAttributes: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

const FALLBACK_DIR = path.join(process.cwd(), '.data');
const FALLBACK_FILE = path.join(FALLBACK_DIR, 'custom_html_components.json');

function ensureFallbackFile(): CustomHtmlComponentRecord[] {
  try {
    if (!fs.existsSync(FALLBACK_DIR)) {
      fs.mkdirSync(FALLBACK_DIR, { recursive: true });
    }
    if (!fs.existsSync(FALLBACK_FILE)) {
      fs.writeFileSync(FALLBACK_FILE, JSON.stringify([], null, 2), 'utf-8');
      return [];
    }
    const raw = fs.readFileSync(FALLBACK_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

function writeFallbackFile(items: CustomHtmlComponentRecord[]): void {
  try {
    if (!fs.existsSync(FALLBACK_DIR)) {
      fs.mkdirSync(FALLBACK_DIR, { recursive: true });
    }
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(items, null, 2), 'utf-8');
  } catch (e) {
    console.error('Failed to write custom html components fallback:', e);
  }
}

/**
 * Fetch all custom components for a store (strictly isolated by tenant storeId)
 */
export async function getCustomHtmlComponents(storeId = 'artisancrafts'): Promise<CustomHtmlComponentRecord[]> {
  const safeStoreId = normalizeTenantStoreId(storeId, 'artisancrafts');
  const aliases = getTenantStoreAliases(safeStoreId);

  try {
    const prisma = getPrisma();
    if ((prisma as any).customHtmlComponent) {
      const records = await (prisma as any).customHtmlComponent.findMany({
        where: {
          storeId: { in: aliases },
        },
        orderBy: { updatedAt: 'desc' },
      });
      if (records && records.length > 0) {
        return records;
      }
    }
  } catch (e) {
    // Graceful fallback to Supabase / local JSON file
  }

  if (supabaseAdmin && isSupabaseConfigured()) {
    try {
      const { data: sbRows } = await supabaseAdmin
        .from('custom_html_components')
        .select('*')
        .in('store_id', aliases)
        .order('updated_at', { ascending: false });
      if (Array.isArray(sbRows) && sbRows.length > 0) {
        return sbRows.map((row: any) => ({
          id: row.id,
          storeId: row.store_id,
          name: row.name,
          category: row.category || 'custom',
          description: row.description || null,
          icon: row.icon || 'code_blocks',
          htmlMarkup: row.html_markup || '',
          bootstrapClasses: row.bootstrap_classes || '',
          customCss: row.custom_css || '',
          customJs: row.custom_js || '',
          customAttributes:
            typeof row.custom_attributes === 'string'
              ? row.custom_attributes
              : JSON.stringify(row.custom_attributes || {}),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }));
      }
    } catch {
      // Fall back to local JSON file
    }
  }

  const fallback = ensureFallbackFile();
  return fallback.filter((c) => isTenantMatch(c.storeId, safeStoreId));
}

/**
 * Fetch a single custom component by ID
 */
export async function getCustomHtmlComponentById(id: string): Promise<CustomHtmlComponentRecord | null> {
  try {
    const prisma = getPrisma();
    if ((prisma as any).customHtmlComponent) {
      const record = await (prisma as any).customHtmlComponent.findUnique({
        where: { id },
      });
      if (record) return record;
    }
  } catch (e) {
    // Fallback
  }

  const fallback = ensureFallbackFile();
  return fallback.find((c) => c.id === id) || null;
}

/**
 * Save or update a custom HTML component
 */
export async function saveCustomHtmlComponent(
  data: Omit<CustomHtmlComponentRecord, 'createdAt' | 'updatedAt'>
): Promise<CustomHtmlComponentRecord> {
  const now = new Date();
  const safeStoreId = normalizeTenantStoreId(data.storeId, 'artisancrafts');
  const id = data.id || `custom_comp_${Date.now()}`;

  const payload: CustomHtmlComponentRecord = {
    ...data,
    id,
    storeId: safeStoreId,
    description: data.description || null,
    icon: data.icon || 'code_blocks',
    bootstrapClasses: data.bootstrapClasses || '',
    customCss: data.customCss || '',
    customJs: data.customJs || '',
    customAttributes:
      typeof data.customAttributes === 'string'
        ? data.customAttributes
        : JSON.stringify(data.customAttributes || {}),
    createdAt: now,
    updatedAt: now,
  };

  try {
    const prisma = getPrisma();
    if ((prisma as any).customHtmlComponent) {
      const existing = await (prisma as any).customHtmlComponent.findUnique({ where: { id } });
      if (existing && !isTenantMatch(existing.storeId, safeStoreId)) {
        throw new Error('Forbidden: component belongs to another store');
      }
      const saved = await (prisma as any).customHtmlComponent.upsert({
        where: { id },
        update: {
          storeId: safeStoreId,
          name: payload.name,
          category: payload.category,
          description: payload.description,
          icon: payload.icon,
          htmlMarkup: payload.htmlMarkup,
          bootstrapClasses: payload.bootstrapClasses,
          customCss: payload.customCss,
          customJs: payload.customJs,
          customAttributes: payload.customAttributes,
          updatedAt: now,
        },
        create: {
          id: payload.id,
          storeId: payload.storeId,
          name: payload.name,
          category: payload.category,
          description: payload.description,
          icon: payload.icon,
          htmlMarkup: payload.htmlMarkup,
          bootstrapClasses: payload.bootstrapClasses,
          customCss: payload.customCss,
          customJs: payload.customJs,
          customAttributes: payload.customAttributes,
        },
      });
      let parsedAttrs: Record<string, any> = {};
      try {
        parsedAttrs = JSON.parse(payload.customAttributes || '{}');
      } catch { }

      if (supabaseAdmin && isSupabaseConfigured()) {
        try {
          await supabaseAdmin.from('custom_html_components').upsert(
            {
              id: payload.id,
              store_id: payload.storeId,
              name: payload.name,
              category: payload.category,
              description: payload.description,
              icon: payload.icon,
              html_markup: payload.htmlMarkup,
              bootstrap_classes: payload.bootstrapClasses,
              custom_css: payload.customCss,
              custom_js: payload.customJs,
              custom_attributes: parsedAttrs,
              updated_at: now.toISOString(),
            },
            { onConflict: 'id' }
          );
        } catch { }
      }

      return saved;
    }
  } catch (e: any) {
    if (e?.message?.startsWith('Forbidden:')) throw e;
    // Fallback
  }

  const list = ensureFallbackFile();
  const existingIndex = list.findIndex((c) => c.id === id);
  if (existingIndex >= 0) {
    if (!isTenantMatch(list[existingIndex].storeId, safeStoreId)) {
      throw new Error('Forbidden: component belongs to another store');
    }
    list[existingIndex] = { ...list[existingIndex], ...payload, storeId: safeStoreId, updatedAt: now };
  } else {
    list.unshift(payload);
  }
  writeFallbackFile(list);

  if (supabaseAdmin && isSupabaseConfigured()) {
    try {
      let parsedAttrs: Record<string, any> = {};
      try {
        parsedAttrs = JSON.parse(payload.customAttributes || '{}');
      } catch { }
      await supabaseAdmin.from('custom_html_components').upsert(
        {
          id: payload.id,
          store_id: payload.storeId,
          name: payload.name,
          category: payload.category,
          description: payload.description,
          icon: payload.icon,
          html_markup: payload.htmlMarkup,
          bootstrap_classes: payload.bootstrapClasses,
          custom_css: payload.customCss,
          custom_js: payload.customJs,
          custom_attributes: parsedAttrs,
          updated_at: now.toISOString(),
        },
        { onConflict: 'id' }
      );
    } catch { }
  }

  return payload;
}

/**
 * Delete a custom HTML component by ID (scoped by tenant storeId when supplied)
 */
export async function deleteCustomHtmlComponent(id: string, storeId?: string): Promise<boolean> {
  const aliases = storeId ? getTenantStoreAliases(storeId) : null;
  let removed = false;

  try {
    const prisma = getPrisma();
    if ((prisma as any).customHtmlComponent) {
      if (aliases) {
        const res = await (prisma as any).customHtmlComponent.deleteMany({
          where: { id, storeId: { in: aliases } },
        });
        if (res.count > 0) removed = true;
      } else {
        await (prisma as any).customHtmlComponent.delete({
          where: { id },
        });
        removed = true;
      }
    }
  } catch (e) {
    // Fallback
  }

  if (supabaseAdmin && isSupabaseConfigured()) {
    try {
      let query = supabaseAdmin.from('custom_html_components').delete().eq('id', id);
      if (aliases) {
        query = query.in('store_id', aliases);
      }
      await query;
    } catch { }
  }

  const list = ensureFallbackFile();
  const filtered = list.filter((c) => {
    if (c.id !== id) return true;
    if (storeId && !isTenantMatch(c.storeId, storeId)) return true;
    return false;
  });
  if (filtered.length !== list.length) {
    writeFallbackFile(filtered);
    removed = true;
  }
  return removed;
}

