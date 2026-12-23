import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '../prisma';
import { resolveRuntimeDataFile, atomicWriteJsonFile, LEGACY_FALLBACK_DIR } from '../data/runtime-paths';
import { isUserBlocked, buildUserBlockedMessage, getPlatformAdminContact } from '../data/user-block-service';
import {
  deleteStoreMediaByUrl,
  isSupabaseConfigured,
  supabaseAdmin,
  uploadStoreMedia,
} from '../storage/supabase-storage';

export interface BuyerUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
  storeId?: string;
  avatar?: string;
  language?: string;
  gstin?: string;
  createdAt: string;
}

interface StoredBuyer extends BuyerUser {
  passwordHash: string;
  salt: string;
}

const FALLBACK_BUYERS_FILE = resolveRuntimeDataFile('buyers.json', [
  path.join(LEGACY_FALLBACK_DIR, 'buyers.json'),
]);
const BUYER_JWT_SECRET = process.env.BUYER_AUTH_SECRET || 'sovereign_buyer_auth_secret_key_2026';

function loadBuyersFromDisk(): StoredBuyer[] {
  try {
    if (!fs.existsSync(FALLBACK_BUYERS_FILE)) {
      atomicWriteJsonFile(FALLBACK_BUYERS_FILE, []);
      return [];
    }
    const raw = fs.readFileSync(FALLBACK_BUYERS_FILE, 'utf-8');
    return JSON.parse(raw) as StoredBuyer[];
  } catch {
    return [];
  }
}

function saveBuyersToDisk(buyers: StoredBuyer[]) {
  try {
    atomicWriteJsonFile(FALLBACK_BUYERS_FILE, buyers);
  } catch (err) {
    console.warn('[BuyerAuth] Error writing buyers to disk:', err);
  }
}

function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
}

export function encodeSupabasePasswordHash(salt: string, hash: string): string {
  return `pbkdf2$${salt}$${hash}`;
}

function decodePasswordRecord(rawHash?: string | null, explicitSalt?: string | null): { salt: string; hash: string } {
  const hashStr = String(rawHash || '');
  if (hashStr.startsWith('pbkdf2$')) {
    const parts = hashStr.split('$');
    if (parts.length === 3 && parts[1] && parts[2]) {
      return { salt: parts[1], hash: parts[2] };
    }
  }
  return { salt: String(explicitSalt || ''), hash: hashStr };
}

function verifyPasswordAgainstRecord(password: string, rawHash?: string | null, explicitSalt?: string | null): boolean {
  const { salt, hash } = decodePasswordRecord(rawHash, explicitSalt);
  if (!hash) return false;
  if (salt) {
    return hashPassword(password, salt) === hash;
  }
  return hash === password || hash === crypto.createHash('sha256').update(password).digest('hex');
}

function toSafeBuyerUser(buyer: StoredBuyer, fallbackStoreId?: string): BuyerUser {
  return {
    id: buyer.id,
    email: buyer.email,
    name: buyer.name,
    phone: buyer.phone || '',
    avatar: buyer.avatar || '',
    language: (buyer as any).language || '',
    gstin: (buyer as any).gstin || '',
    storeId: buyer.storeId || fallbackStoreId || 'artisancrafts',
    createdAt: buyer.createdAt,
  };
}

// Resilient Supabase upsert: strip columns the live project has not created
// yet (e.g. buyer_accounts.store_id before migration 024) instead of letting
// PostgREST reject the entire row and silently lose the buyer.
async function upsertRowStrippingMissingColumns(table: string, row: Record<string, any>, onConflict: string): Promise<string | null> {
  if (!supabaseAdmin) return 'supabase admin unavailable';
  const payload = { ...row };
  for (let attempt = 0; attempt < 6; attempt++) {
    const { error } = await supabaseAdmin.from(table).upsert(payload, { onConflict });
    if (!error) return null;
    const msg = String(error.message || '');
    const colMatch =
      msg.match(/Could not find the '([^']+)' column/i) ||
      msg.match(/column "([^"]+)" of relation "[^"]+" does not exist/i);
    if (colMatch && colMatch[1] && Object.prototype.hasOwnProperty.call(payload, colMatch[1])) {
      delete payload[colMatch[1]];
      continue;
    }
    return msg;
  }
  return 'column-strip retries exhausted';
}

async function syncBuyerToSqliteAndSupabase(buyer: StoredBuyer): Promise<{ supabaseSynced: boolean; supabaseError?: string }> {
  const now = new Date().toISOString();
  const { salt, hash } = decodePasswordRecord(buyer.passwordHash, buyer.salt);
  const storedLocalHash = hash || buyer.passwordHash || '';
  const storedLocalSalt = salt || buyer.salt || '';

  // 1. SQLite via Prisma
  try {
    await prisma.buyerAccount.upsert({
      where: { email: buyer.email },
      update: {
        name: buyer.name,
        phone: buyer.phone || null,
        avatar: buyer.avatar || null,
        storeId: buyer.storeId || 'artisancrafts',
        ...(storedLocalHash ? { passwordHash: storedLocalHash } : {}),
        ...(storedLocalSalt ? { salt: storedLocalSalt } : {}),
        isVerified: true,
      },
      create: {
        id: buyer.id,
        email: buyer.email,
        name: buyer.name,
        phone: buyer.phone || null,
        avatar: buyer.avatar || null,
        storeId: buyer.storeId || 'artisancrafts',
        passwordHash: storedLocalHash,
        salt: storedLocalSalt,
        isVerified: true,
      },
    });
  } catch (dbErr: any) {
    console.warn('[BuyerAuth] Prisma sync warning:', dbErr?.message);
  }

  // 2. Supabase public.buyer_accounts + public.customers + auth.users
  let supabaseSynced = false;
  let supabaseError: string | undefined;
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    try {
      const supabaseHash = storedLocalSalt
        ? encodeSupabasePasswordHash(storedLocalSalt, storedLocalHash)
        : storedLocalHash || 'external_auth';
      const upsertError = await upsertRowStrippingMissingColumns(
        'buyer_accounts',
        {
          id: buyer.id,
          email: buyer.email,
          full_name: buyer.name,
          phone: buyer.phone || '',
          avatar_url: buyer.avatar || null,
          store_id:
            buyer.storeId === 'artisancrafts'
              ? 'store_artisan_01'
              : buyer.storeId || 'artisancrafts',
          language: (buyer as any).language || null,
          gstin: (buyer as any).gstin || null,
          password_hash: supabaseHash,
          is_verified: true,
          created_at: buyer.createdAt || now,
          updated_at: now,
        },
        'email'
      );
      if (upsertError) {
        supabaseError = upsertError;
        console.warn('[BuyerAuth] Supabase upsert warning:', upsertError);
      } else {
        supabaseSynced = true;
      }

      // Mirror into public.customers for store CRM visibility (non-blocking)
      const targetStoreId = buyer.storeId || 'store_artisan_01';
      const mirrorError = await upsertRowStrippingMissingColumns(
        'customers',
        {
          id: `cust_${buyer.id}`,
          store_id: targetStoreId === 'artisancrafts' ? 'store_artisan_01' : targetStoreId,
          name: buyer.name,
          email: buyer.email,
          phone: buyer.phone || '',
        },
        'id'
      );
      if (mirrorError) {
        console.warn('[BuyerAuth] Supabase customers mirror warning:', mirrorError);
      }

      // Provision auth.users identity if not already present (best-effort)
      try {
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers();
        const existingAuth = (listData?.users || []).find(
          (u: any) => String(u.email || '').toLowerCase() === buyer.email.toLowerCase()
        );
        if (!existingAuth) {
          await supabaseAdmin.auth.admin.createUser({
            email: buyer.email,
            email_confirm: true,
            user_metadata: {
              full_name: buyer.name,
              phone: buyer.phone || '',
              store_id: buyer.storeId || 'artisancrafts',
              avatar_url: buyer.avatar || '',
              role: 'BUYER',
            },
          });
        }
      } catch { }
    } catch (e: any) {
      supabaseError = e?.message;
      console.warn('[BuyerAuth] Supabase sync warning:', e?.message);
    }
  }

  return { supabaseSynced, supabaseError };
}

async function findBuyerRecord(email: string, storeId?: string): Promise<StoredBuyer | null> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return null;

  const buyers = loadBuyersFromDisk();
  let buyer =
    (storeId
      ? buyers.find(
        (b) =>
          b.email === normalizedEmail &&
          (!b.storeId || b.storeId.toLowerCase() === storeId.toLowerCase())
      )
      : null) ||
    buyers.find((b) => b.email === normalizedEmail) ||
    null;

  // Check SQLite if not found or to hydrate missing avatar/password fields
  try {
    const dbBuyer = await prisma.buyerAccount.findUnique({ where: { email: normalizedEmail } });
    if (dbBuyer) {
      if (!buyer) {
        buyer = {
          id: dbBuyer.id,
          email: dbBuyer.email,
          name: dbBuyer.name,
          phone: dbBuyer.phone || '',
          avatar: dbBuyer.avatar || '',
          storeId: dbBuyer.storeId || storeId || 'artisancrafts',
          passwordHash: dbBuyer.passwordHash,
          salt: dbBuyer.salt,
          createdAt: dbBuyer.createdAt instanceof Date ? dbBuyer.createdAt.toISOString() : String(dbBuyer.createdAt),
        };
      } else {
        if (!buyer.avatar && dbBuyer.avatar) buyer.avatar = dbBuyer.avatar;
        if (!buyer.phone && dbBuyer.phone) buyer.phone = dbBuyer.phone;
        if (!buyer.passwordHash && dbBuyer.passwordHash) {
          buyer.passwordHash = dbBuyer.passwordHash;
          buyer.salt = dbBuyer.salt;
        }
      }
    }
  } catch { }

  // Check Supabase public.buyer_accounts (and legacy public.buyers) when missing locally or missing passwordHash
  if ((!buyer || !buyer.passwordHash) && isSupabaseConfigured() && supabaseAdmin) {
    try {
      const timeoutMs = 15000;
      const queryAccounts = supabaseAdmin
        .from('buyer_accounts')
        .select('*')
        .ilike('email', normalizedEmail)
        .limit(1)
        .maybeSingle();
      const res = await Promise.race([
        queryAccounts,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
      ]);
      const data = res && typeof res === 'object' && 'data' in res ? (res as any).data : null;
      if (data && data.password_hash) {
        const decoded = decodePasswordRecord(data.password_hash);
        const saltVal = data.salt || data.password_salt || decoded.salt;
        const hashVal = decoded.salt ? decoded.hash : data.password_hash;
        buyer = {
          id: data.id,
          email: String(data.email || normalizedEmail).trim().toLowerCase(),
          name: data.full_name || data.name || 'Valued User',
          phone: data.phone || '',
          avatar: data.avatar_url || '',
          storeId: data.store_id || storeId || 'artisancrafts',
          passwordHash: hashVal,
          salt: saltVal,
          createdAt: data.created_at || new Date().toISOString(),
        };
      } else {
        const queryBuyers = supabaseAdmin
          .from('buyers')
          .select('*')
          .ilike('email', normalizedEmail)
          .limit(1)
          .maybeSingle();
        const bRes = await Promise.race([
          queryBuyers,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
        ]);
        const bData = bRes && typeof bRes === 'object' && 'data' in bRes ? (bRes as any).data : null;
        if (bData && (bData.password_hash || bData.passwordHash)) {
          const rawHash = bData.password_hash || bData.passwordHash;
          const decoded = decodePasswordRecord(rawHash);
          const saltVal = bData.salt || bData.password_salt || decoded.salt;
          const hashVal = decoded.salt ? decoded.hash : rawHash;
          buyer = {
            id: bData.id,
            email: String(bData.email || normalizedEmail).trim().toLowerCase(),
            name: bData.full_name || bData.name || 'Valued User',
            phone: bData.phone || '',
            avatar: bData.avatar_url || bData.avatar || '',
            storeId: bData.store_id || bData.storeId || storeId || 'artisancrafts',
            passwordHash: hashVal,
            salt: saltVal,
            createdAt: bData.created_at || new Date().toISOString(),
          };
        }
      }
    } catch { }
  }

  return buyer;
}

export async function getBuyerUserByEmail(email: string, storeId?: string): Promise<BuyerUser | null> {
  const buyer = await findBuyerRecord(email, storeId);
  return buyer ? toSafeBuyerUser(buyer, storeId) : null;
}

export function generateBuyerToken(user: BuyerUser): string {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone || '',
    storeId: user.storeId,
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60, // 7 days
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', BUYER_JWT_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyBuyerToken(token: string): BuyerUser | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, signature] = parts;
    const expectedSig = crypto
      .createHmac('sha256', BUYER_JWT_SECRET)
      .update(encodedPayload)
      .digest('base64url');

    if (signature !== expectedSig) return null;

    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf-8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null; // Expired
    }

    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      phone: payload.phone || '',
      storeId: payload.storeId,
      createdAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function registerBuyer(params: {
  email: string;
  password: string;
  name: string;
  phone?: string;
  storeId?: string;
}): Promise<{ success: boolean; user?: BuyerUser; token?: string; error?: string }> {
  const { email, password, name, phone, storeId } = params;

  if (!email || !password || !name) {
    return { success: false, error: 'Email, name, and password are required.' };
  }

  // Ensure local disk cache is hydrated from Supabase after Render sleep/restart
  try { await ensureHydratedFromSupabase(false); } catch { }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhoneDigits = String(phone || '').replace(/\D/g, '');
  const phoneLast10 = normalizedPhoneDigits.length >= 10 ? normalizedPhoneDigits.slice(-10) : '';
  const buyers = loadBuyersFromDisk();
  const normalizedStoreId = (storeId || 'artisancrafts').trim();

  // 1. Check local disk cache (case-insensitive email & 10-digit mobile match)
  const existingLocal = buyers.find((b) => {
    const bEmail = String(b.email || '').trim().toLowerCase();
    const bPhoneDigits = String(b.phone || '').replace(/\D/g, '');
    const bLast10 = bPhoneDigits.length >= 10 ? bPhoneDigits.slice(-10) : '';
    const sameStore = !b.storeId || b.storeId.toLowerCase() === normalizedStoreId.toLowerCase();
    if (bEmail && bEmail === normalizedEmail) return true;
    if (phoneLast10 && bLast10 && bLast10 === phoneLast10 && sameStore) return true;
    return false;
  });
  if (existingLocal) {
    const isPhoneMatch =
      String(existingLocal.email || '').trim().toLowerCase() !== normalizedEmail && Boolean(phoneLast10);
    return {
      success: false,
      error: isPhoneMatch
        ? 'An account with this mobile number already exists. Please sign in instead.'
        : 'An account with this email already exists. Please sign in instead.',
    };
  }

  // 2. Check Prisma BuyerAccount table so duplicates are blocked even if buyers.json was empty
  try {
    const existingPrismaBuyer = await prisma.buyerAccount.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true },
    });
    if (existingPrismaBuyer) {
      return {
        success: false,
        error: 'An account with this email already exists. Please sign in instead.',
      };
    }
  } catch { }

  // 3. Check Supabase buyer_accounts table directly (production multi-instance safety)
  if (isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    try {
      const { data: sbBuyer } = await supabaseAdmin
        .from('buyer_accounts')
        .select('id,email')
        .ilike('email', normalizedEmail)
        .limit(1)
        .maybeSingle();
      if (sbBuyer?.id) {
        return {
          success: false,
          error: 'An account with this email already exists. Please sign in instead.',
        };
      }
    } catch { }
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const id = `buyer_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const newBuyer: StoredBuyer = {
    id,
    email: normalizedEmail,
    name: name.trim(),
    phone: phone?.trim(),
    storeId: normalizedStoreId,
    passwordHash,
    salt,
    createdAt: new Date().toISOString(),
  };

  buyers.push(newBuyer);
  saveBuyersToDisk(buyers);

  await syncBuyerToSqliteAndSupabase(newBuyer);

  const safeUser = toSafeBuyerUser(newBuyer);

  const token = generateBuyerToken(safeUser);
  return { success: true, user: safeUser, token };
}

import { ensureHydratedFromSupabase } from '@/lib/storage/supabase-hydration';

export async function loginBuyer(params: {
  email: string;
  password: string;
  storeId?: string;
}): Promise<{ success: boolean; user?: BuyerUser; token?: string; error?: string; blocked?: boolean; contactPhone?: string; contactEmail?: string }> {
  const { email, password, storeId } = params;

  if (!email || !password) {
    return { success: false, error: 'Email and password are required.' };
  }

  // Ensure local data is hydrated from Supabase after Render sleep/restart
  try { await ensureHydratedFromSupabase(false); } catch { }

  const normalizedEmail = email.trim().toLowerCase();

  // Built-in demo buyer credentials for seamless testing & preview
  const isLegacyDemo =
    (normalizedEmail === 'user.demo@artisancrafts.in' || normalizedEmail === 'patron.demo@artisancrafts.in') &&
    password === 'SovereignUser2026!';
  // Landing checkout pre-fills this demo account (see landing_page.html auth panel)
  const isCheckoutDemo = normalizedEmail === 'arjun.sharma@example.com' && password === 'password123';
  // Bypass only until a real password record exists (e.g. after a password
  // change) — afterwards the stored hash is authoritative.
  const preExistingDemo = isLegacyDemo || isCheckoutDemo ? await findBuyerRecord(normalizedEmail, storeId) : null;
  if ((isLegacyDemo || isCheckoutDemo) && !preExistingDemo?.passwordHash) {
    const existingDemo = preExistingDemo;
    const demoUser: BuyerUser = {
      id:
        existingDemo?.id ||
        (normalizedEmail === 'arjun.sharma@example.com'
          ? 'buyer_demo_arjun_01'
          : normalizedEmail.startsWith('user')
            ? 'buyer_demo_user_01'
            : 'buyer_demo_patron_01'),
      email: normalizedEmail,
      name:
        existingDemo?.name ||
        (normalizedEmail === 'arjun.sharma@example.com'
          ? 'Arjun Sharma'
          : normalizedEmail.startsWith('user')
            ? 'SellerHub Customer'
            : 'Princess Gayatri Devi'),
      phone: existingDemo?.phone || '+91 98765 43210',
      avatar: existingDemo?.avatar || '',
      storeId: storeId || 'artisancrafts',
      createdAt: existingDemo?.createdAt || '2026-01-01T00:00:00.000Z',
    };
    if (await isUserBlocked(demoUser.id, demoUser.email)) {
      const contact = getPlatformAdminContact();
      return { success: false, error: buildUserBlockedMessage(contact), blocked: true, contactPhone: contact.phone, contactEmail: contact.email };
    }
    const token = generateBuyerToken(demoUser);
    return { success: true, user: demoUser, token };
  }

  let buyer = await findBuyerRecord(normalizedEmail, storeId);
  let isValid = buyer ? verifyPasswordAgainstRecord(password, buyer.passwordHash, buyer.salt) : false;

  // Authoritative fallback: if local cache/SQLite missed the buyer or held a stale hash, verify against live Supabase public.buyer_accounts
  if ((!buyer || !isValid) && isSupabaseConfigured() && supabaseAdmin && !process.env.VITEST) {
    try {
      const sbRes = await Promise.race([
        supabaseAdmin
          .from('buyer_accounts')
          .select('*')
          .ilike('email', normalizedEmail)
          .limit(1)
          .maybeSingle(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 15000)),
      ]);
      const data = sbRes && typeof sbRes === 'object' && 'data' in sbRes ? (sbRes as any).data : null;
      if (data && data.password_hash) {
        const decoded = decodePasswordRecord(data.password_hash, data.salt || data.password_salt);
        if (verifyPasswordAgainstRecord(password, decoded.hash, decoded.salt)) {
          buyer = {
            id: data.id,
            email: String(data.email || normalizedEmail).trim().toLowerCase(),
            name: data.full_name || data.name || 'Valued User',
            phone: data.phone || '',
            avatar: data.avatar_url || '',
            storeId: data.store_id || storeId || 'artisancrafts',
            passwordHash: decoded.hash,
            salt: decoded.salt,
            createdAt: data.created_at || new Date().toISOString(),
          };
          isValid = true;
          // Refresh local buyers.json cache silently
          try {
            const localList = loadBuyersFromDisk();
            const idx = localList.findIndex((b) => b.email === buyer!.email);
            if (idx >= 0) localList[idx] = buyer;
            else localList.push(buyer);
            saveBuyersToDisk(localList);
          } catch {}
        }
      }
    } catch {}
  }

  if (!buyer || !isValid) {
    return { success: false, error: 'Invalid email or password.' };
  }

  if (await isUserBlocked(buyer.id, buyer.email)) {
    const contact = getPlatformAdminContact();
    return { success: false, error: buildUserBlockedMessage(contact), blocked: true, contactPhone: contact.phone, contactEmail: contact.email };
  }

  const safeUser = toSafeBuyerUser(buyer, storeId);
  const token = generateBuyerToken(safeUser);
  return { success: true, user: safeUser, token };
}

export async function updateBuyerProfile(params: {
  email: string;
  name?: string;
  phone?: string;
  avatar?: string;
  language?: string;
  gstin?: string;
  storeId?: string;
}): Promise<{ success: boolean; user?: BuyerUser; token?: string; error?: string }> {
  const { email, name, phone, avatar, language, gstin, storeId } = params;
  if (!email) {
    return { success: false, error: 'Email is required.' };
  }

  const normalizedEmail = email.trim().toLowerCase();
  let resolvedAvatar = avatar;

  // If caller passed a base64 image data URI, promote it to Supabase Storage automatically
  if (typeof resolvedAvatar === 'string' && resolvedAvatar.startsWith('data:image/')) {
    const match = resolvedAvatar.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      try {
        const mimeType = match[1];
        const ext = mimeType.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
        const buffer = Buffer.from(match[2], 'base64');
        const uploadRes = await uploadStoreMedia({
          storeId: storeId || 'artisancrafts',
          assetType: 'avatars',
          fileName: `avatar_${Date.now()}.${ext}`,
          fileBuffer: buffer,
          mimeType,
        });
        if (uploadRes.success && uploadRes.publicUrl) {
          resolvedAvatar = uploadRes.publicUrl;
        }
      } catch { }
    }
  }

  const existingRemote = await findBuyerRecord(normalizedEmail, storeId);
  const buyers = loadBuyersFromDisk();
  const idx = buyers.findIndex((b) => b.email === normalizedEmail);
  let buyer: StoredBuyer;

  if (idx >= 0) {
    buyer = buyers[idx];
  } else if (existingRemote) {
    buyer = { ...existingRemote };
    buyers.push(buyer);
  } else {
    buyer = {
      id: `buyer_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      email: normalizedEmail,
      name: name?.trim() || 'Valued User',
      phone: phone?.trim() || '',
      avatar: '',
      storeId: storeId || 'artisancrafts',
      passwordHash: '',
      salt: '',
      createdAt: new Date().toISOString(),
    };
    buyers.push(buyer);
  }

  const oldAvatar = buyer.avatar;
  if (name && name.trim()) buyer.name = name.trim();
  if (phone !== undefined) buyer.phone = phone.trim();
  if (language !== undefined) (buyer as any).language = String(language || '').trim();
  if (gstin !== undefined) (buyer as any).gstin = String(gstin || '').trim().toUpperCase();
  if (resolvedAvatar !== undefined) {
    buyer.avatar = resolvedAvatar.trim();
    if (!buyer.avatar && oldAvatar) {
      await deleteStoreMediaByUrl(oldAvatar);
    }
  }

  saveBuyersToDisk(buyers);
  await syncBuyerToSqliteAndSupabase(buyer);

  const safeUser = toSafeBuyerUser(buyer, storeId);
  const token = generateBuyerToken(safeUser);
  return { success: true, user: safeUser, token };
}

export async function changeBuyerPassword(params: {
  email: string;
  currentPassword?: string;
  newPassword: string;
}): Promise<{ success: boolean; supabaseSynced?: boolean; error?: string }> {
  const { email, currentPassword, newPassword } = params;
  if (!email || !newPassword) {
    return { success: false, error: 'Email and new password are required.' };
  }

  if (newPassword.length < 6) {
    return { success: false, error: 'New password must be at least 6 characters.' };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingRecord = await findBuyerRecord(normalizedEmail);
  const buyers = loadBuyersFromDisk();
  let buyer = buyers.find((b) => b.email === normalizedEmail);

  if (!buyer && existingRecord) {
    buyer = { ...existingRecord };
    buyers.push(buyer);
  }

  if (!buyer) {
    // Demo accounts (login bypass) have no stored record until first change:
    // accept the known demo password and create the record with the new hash.
    const demoPasswords: Record<string, string> = {
      'arjun.sharma@example.com': 'password123',
      'user.demo@artisancrafts.in': 'SovereignUser2026!',
      'patron.demo@artisancrafts.in': 'SovereignUser2026!',
    };
    if (demoPasswords[normalizedEmail] && currentPassword === demoPasswords[normalizedEmail]) {
      buyer = {
        id: `buyer_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        email: normalizedEmail,
        name: normalizedEmail === 'arjun.sharma@example.com' ? 'Arjun Sharma' : 'Valued User',
        phone: '',
        storeId: 'artisancrafts',
        passwordHash: '',
        salt: '',
        createdAt: new Date().toISOString(),
      };
      buyers.push(buyer);
    } else {
      return { success: false, error: 'Account not found.' };
    }
  }

  // Verify current password if one is set on the account
  if (buyer.passwordHash) {
    if (!currentPassword || !verifyPasswordAgainstRecord(currentPassword, buyer.passwordHash, buyer.salt)) {
      return { success: false, error: 'Current password does not match.' };
    }
  }

  const salt = crypto.randomBytes(16).toString('hex');
  buyer.salt = salt;
  buyer.passwordHash = hashPassword(newPassword, salt);
  saveBuyersToDisk(buyers);

  const syncResult = await syncBuyerToSqliteAndSupabase(buyer);
  if (syncResult.supabaseError && !/fetch failed|ENOTFOUND|ECONNREFUSED/i.test(syncResult.supabaseError)) {
    return { success: false, error: 'Failed to update password in cloud database: ' + syncResult.supabaseError };
  }

  return { success: true, supabaseSynced: syncResult.supabaseSynced };
}

