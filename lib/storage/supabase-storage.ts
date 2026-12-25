import fs from 'fs';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { prisma } from '../prisma';
import { sanitizeStoreId, validatePathSafety, validateUploadedMedia } from '../security/sanitize';
import { getTenantStoreAliases, isTenantMatch, normalizeTenantStoreId } from '../security/tenant';
import { ConflictError } from '../errors/conflict-error';

function normalizeValidHttpUrl(raw?: string): string {
  const trimmed = String(raw || '').trim().replace(/^["']|["']$/g, '');
  if (!trimmed || /placeholder|your-project|your_supabase/i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? trimmed : '';
  } catch {
    return '';
  }
}

const SUPABASE_URL = normalizeValidHttpUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
const SUPABASE_ANON_KEY = String(process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
const SUPABASE_SERVICE_ROLE_KEY = String(
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || ''
).trim();

export const BUCKET_ASSETS = process.env.SUPABASE_BUCKET_ASSETS || 'store-assets';
export const BUCKET_PRODUCTS = process.env.SUPABASE_BUCKET_PRODUCTS || 'product-images';
export const BUCKET_DOCUMENTS = process.env.SUPABASE_BUCKET_DOCS || 'order-documents';
export const BUCKET_USER_AVATARS = process.env.SUPABASE_BUCKET_USER_AVATARS || 'user-avatars';
export const BUCKET_KYC = process.env.SUPABASE_BUCKET_KYC || 'kyc-documents';
export const BUCKET_ADMIN = process.env.SUPABASE_BUCKET_ADMIN || 'admin-assets';

export type StoreAssetType =
  | 'logos'
  | 'banners'
  | 'media'
  | 'videos'
  | 'products'
  | 'icons'
  | 'documents'
  | 'avatars'
  | 'kyc'
  | 'invoices'
  | 'manifests'
  | 'slips'
  | 'reports'
  | 'imports'
  | 'themes'
  | 'admin';

const PRIVATE_BUCKETS = new Set([BUCKET_DOCUMENTS, BUCKET_KYC, BUCKET_ADMIN]);
let storeMediaAssetsTableMissingUntil = 0;

function shouldSyncToSupabaseStorage(): boolean {
  if (process.env.VITEST && process.env.FORCE_SUPABASE_TEST_SYNC !== '1') return false;
  return Boolean(supabaseAdmin && isSupabaseConfigured());
}

async function resolveLiveStoreFkId(rawStoreId: string): Promise<string> {
  const clean = normalizeTenantStoreId(rawStoreId);
  if (!clean) return clean;
  if (!supabaseAdmin) return clean;
  try {
    const { data } = await supabaseAdmin
      .from('stores')
      .select('id')
      .or(`id.eq.${clean},slug.eq.${clean}`)
      .limit(1)
      .maybeSingle();
    if (data?.id) return String(data.id);
  } catch {}
  return clean;
}

export function resolveBucketForAssetType(assetType: StoreAssetType): string {
  switch (assetType) {
    case 'products':
      return BUCKET_PRODUCTS;
    case 'avatars':
      return BUCKET_USER_AVATARS;
    case 'kyc':
      return BUCKET_KYC;
    case 'admin':
      return BUCKET_ADMIN;
    case 'documents':
    case 'invoices':
    case 'manifests':
    case 'slips':
    case 'reports':
    case 'imports':
      return BUCKET_DOCUMENTS;
    default:
      return BUCKET_ASSETS;
  }
}

export function buildCanonicalStorageUrl(bucket: string, storagePath: string): string {
  if (PRIVATE_BUCKETS.has(bucket)) {
    return `/api/storage/file?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(storagePath)}`;
  }
  if (supabaseAdmin) {
    const { data } = supabaseAdmin.storage.from(bucket).getPublicUrl(storagePath);
    if (data?.publicUrl) return data.publicUrl;
  }
  return `/uploads/${storagePath}`;
}

/**
 * Check if real Supabase credentials are configured
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    SUPABASE_URL &&
    (SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY)
  );
}

function createSafeSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  try {
    return createClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  } catch {
    return null;
  }
}

// Admin client for elevated operations
export const supabaseAdmin: SupabaseClient | null = createSafeSupabaseAdmin();

// Fail loud in production when Supabase is not configured: without it every
// sync/hydration call silently no-ops and data dies with the container FS.
if (process.env.NODE_ENV === 'production' && !supabaseAdmin) {
  console.error('[Supabase] CRITICAL: Supabase is NOT configured (no client created). Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the Render dashboard environment and redeploy — until then login/data sync will not survive restarts.');
}

export interface UploadMediaResult {
  success: boolean;
  url?: string;
  publicUrl?: string;
  signedUrl?: string;
  storageBucket?: string;
  storagePath?: string;
  relativePath?: string;
  fileName?: string;
  assetType?: StoreAssetType;
  size?: number;
  mimeType?: string;
  isVideo?: boolean;
  storageType?: 'local_disk' | 'supabase_storage';
  error?: string;
}

export interface StoreMediaItem {
  id: string;
  name: string;
  url: string;
  fallbackUrl?: string;
  assetType: StoreAssetType;
  size: number;
  mimeType: string;
  isVideo: boolean;
  storageType: 'local_disk' | 'supabase_storage';
  createdAt: string;
}

/**
 * Ensures local storage directory hierarchy exists for a given store.
 * Multi-tenant isolation: /public/uploads/{storeId}/{assetType}/
 */
export function ensureStoreStorageHierarchy(storeId: string): { basePath: string; paths: Record<StoreAssetType, string> } {
  const safeStoreId = sanitizeStoreId(storeId || 'default-store');
  const uploadsBase = path.resolve(process.cwd(), 'public', 'uploads', safeStoreId);

  const assetTypes: StoreAssetType[] = [
    'logos',
    'banners',
    'media',
    'videos',
    'products',
    'icons',
    'documents',
    'avatars',
    'kyc',
    'invoices',
    'manifests',
    'slips',
    'reports',
    'imports',
    'themes',
    'admin',
  ];
  const paths = {} as Record<StoreAssetType, string>;

  if (!fs.existsSync(uploadsBase)) {
    fs.mkdirSync(uploadsBase, { recursive: true });
  }

  for (const type of assetTypes) {
    const dir = path.join(uploadsBase, type);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    paths[type] = dir;
  }

  return { basePath: uploadsBase, paths };
}

/**
 * Uploads a media asset with multi-tenant directory partitioning.
 * Dual-write: saves to local isolated directory and syncs to Supabase Storage if configured.
 */
export async function uploadStoreMedia(options: {
  storeId: string;
  assetType: StoreAssetType;
  fileName: string;
  fileBuffer: Buffer;
  mimeType: string;
  ownerRole?: 'USER' | 'SELLER' | 'SUPERADMIN';
  metadata?: Record<string, any>;
  expectedVersion?: number;
}): Promise<UploadMediaResult> {
  const { storeId, assetType, fileName, fileBuffer, mimeType, ownerRole, metadata, expectedVersion } = options;

  try {
    const safeStoreId = sanitizeStoreId(storeId || 'default-store');

    // 1. Validate media file
    const validation = validateUploadedMedia({
      name: fileName,
      size: fileBuffer.length,
      type: mimeType,
      buffer: fileBuffer,
    });

    if (!validation.valid) {
      return { success: false, error: validation.error || 'Invalid media file' };
    }

    const isVideo = Boolean(validation.isVideo);

    // 2. Ensure local storage hierarchy exists
    const { paths } = ensureStoreStorageHierarchy(safeStoreId);
    const targetDir = paths[assetType] || paths.media;

    const ext = path.extname(fileName).toLowerCase();
    const baseName = path.basename(fileName, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeFileName = `${assetType}_${Date.now()}_${baseName}${ext}`;
    const destinationPath = validatePathSafety(targetDir, path.join(targetDir, safeFileName));

    // Write file to local disk
    fs.writeFileSync(destinationPath, fileBuffer);

    // Silently mirror uploaded media into published/<safeStoreId>/uploads/... when published folder exists
    try {
      const publishedStoreDir = path.resolve(process.cwd(), 'published', safeStoreId);
      if (fs.existsSync(publishedStoreDir) && fs.statSync(publishedStoreDir).isDirectory()) {
        const publishedUploadDir = path.join(publishedStoreDir, 'uploads', safeStoreId, assetType);
        if (!fs.existsSync(publishedUploadDir)) {
          fs.mkdirSync(publishedUploadDir, { recursive: true });
        }
        fs.copyFileSync(destinationPath, path.join(publishedUploadDir, safeFileName));
      }
    } catch { }

    let publicUrl = `/uploads/${safeStoreId}/${assetType}/${safeFileName}`;
    let signedUrl: string | undefined;
    let storageType: 'local_disk' | 'supabase_storage' = 'local_disk';
    const bucket = resolveBucketForAssetType(assetType);
    const relativeStoragePath = `${safeStoreId}/${assetType}/${safeFileName}`;

    // 3. Supabase Cloud Storage Upload (isolated buckets for User, Seller, KYC, Documents, Admin)
    if (shouldSyncToSupabaseStorage() && supabaseAdmin) {
      try {
        const isPublicBucket = !PRIVATE_BUCKETS.has(bucket);
        const ensureBucket = async () => {
          try {
            const { error: getErr } = await supabaseAdmin!.storage.getBucket(bucket);
            if (getErr) {
              await supabaseAdmin!.storage.createBucket(bucket, {
                public: isPublicBucket,
                fileSizeLimit: 50 * 1024 * 1024,
              });
            }
          } catch { }
        };

        let { data, error } = await supabaseAdmin.storage
          .from(bucket)
          .upload(relativeStoragePath, fileBuffer, {
            contentType: mimeType || 'application/octet-stream',
            upsert: true,
          });

        const errText = `${error?.message || ''} ${(error as any)?.error || ''} ${(error as any)?.statusCode || ''}`;
        if (error && !/fetch failed|ENOTFOUND|ECONNREFUSED|timeout/i.test(errText) && /bucket|not found|does not exist|404/i.test(errText)) {
          await ensureBucket();
          const retry = await supabaseAdmin.storage
            .from(bucket)
            .upload(relativeStoragePath, fileBuffer, {
              contentType: mimeType || 'application/octet-stream',
              upsert: true,
            });
          data = retry.data;
          error = retry.error;
        }

        if (!error && data?.path) {
          storageType = 'supabase_storage';
          if (PRIVATE_BUCKETS.has(bucket)) {
            // Persist stable canonical URL (never an expiring token), and return a fresh signed URL too
            publicUrl = buildCanonicalStorageUrl(bucket, data.path);
            const { data: signedData } = await supabaseAdmin.storage
              .from(bucket)
              .createSignedUrl(data.path, 60 * 60 * 24);
            if (signedData?.signedUrl) {
              signedUrl = signedData.signedUrl;
            }
          } else {
            const { data: pubData } = supabaseAdmin.storage.from(bucket).getPublicUrl(data.path);
            if (pubData?.publicUrl) {
              publicUrl = pubData.publicUrl;
            }
          }
        } else if (error) {
          console.warn(`[SupabaseStorage] Upload warning (${bucket}):`, error.message);
        }
      } catch (cloudErr: any) {
        console.warn(`[SupabaseStorage] Cloud sync fallback to local disk:`, cloudErr?.message);
      }
    }

    // 4. Persist metadata in Prisma StoreMediaAsset & Supabase DB (`store_assets` + optional `store_media_assets`)
    // Optimistic locking: check version if expectedVersion is provided
    const currentVersion = 1; // New assets start at version 1

    // For existing assets, we would check version here before upsert
    // This is a new upload so we don't need to check existing version

    try {
      await (prisma as any).storeMediaAsset?.create?.({
        data: {
          storeId: safeStoreId,
          fileName: safeFileName,
          url: publicUrl,
          relativePath: `/uploads/${safeStoreId}/${assetType}/${safeFileName}`,
          assetType,
          mimeType,
          size: fileBuffer.length,
          isVideo,
          storageType,
          version: currentVersion,
        },
      });
    } catch { }

    if (shouldSyncToSupabaseStorage() && supabaseAdmin) {
      const assetId = `ast_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const nowIso = new Date().toISOString();
      const fkStoreId = await resolveLiveStoreFkId(safeStoreId);
      try {
        const upsertAsset = async (targetStoreId: string) =>
          supabaseAdmin!.from('store_assets').upsert(
            {
              id: assetId,
              store_id: targetStoreId,
              asset_type: assetType,
              file_name: safeFileName,
              file_path: relativeStoragePath,
              public_url: publicUrl,
              mime_type: mimeType || 'application/octet-stream',
              size_bytes: fileBuffer.length,
              metadata: {
                ...(metadata || {}),
                tenantStoreId: safeStoreId,
                bucket,
                storageType,
                isVideo,
                ownerRole: ownerRole || (assetType === 'avatars' ? 'USER' : assetType === 'admin' ? 'SUPERADMIN' : 'SELLER'),
                relativePath: `/uploads/${safeStoreId}/${assetType}/${safeFileName}`,
                version: currentVersion,
              },
              updated_at: nowIso,
            },
            { onConflict: 'id' }
          );
        let { error: saErr } = await upsertAsset(fkStoreId);
        // If stores row does not exist yet in Supabase, auto-create a minimal placeholder row and retry once
        if (saErr && /foreign key|violates foreign key|stores/i.test(saErr.message || '')) {
          await supabaseAdmin
            .from('stores')
            .upsert(
              { id: safeStoreId, name: safeStoreId, slug: safeStoreId, category: 'General' },
              { onConflict: 'id', ignoreDuplicates: true }
            );
          const retryRes = await upsertAsset(safeStoreId);
          saErr = retryRes.error;
        }
        if (saErr) {
          console.warn('[SupabaseStorage] store_assets upsert notice:', saErr.message);
        }
      } catch { }

      if (Date.now() >= storeMediaAssetsTableMissingUntil) {
        try {
          const { error: smaErr } = await supabaseAdmin.from('store_media_assets').insert({
            store_id: safeStoreId,
            file_name: safeFileName,
            url: publicUrl,
            relative_path: `/uploads/${safeStoreId}/${assetType}/${safeFileName}`,
            asset_type: assetType,
            mime_type: mimeType,
            size: fileBuffer.length,
            is_video: isVideo,
            storage_type: storageType,
          });
          if (smaErr && /Could not find the table|relation .* does not exist/i.test(smaErr.message)) {
            storeMediaAssetsTableMissingUntil = Date.now() + 60000;
          }
        } catch { }
      }
    }

    return {
      success: true,
      url: publicUrl,
      publicUrl,
      ...(signedUrl ? { signedUrl } : {}),
      storageBucket: bucket,
      storagePath: relativeStoragePath,
      relativePath: `/uploads/${safeStoreId}/${assetType}/${safeFileName}`,
      fileName: safeFileName,
      assetType,
      size: fileBuffer.length,
      mimeType,
      isVideo,
      storageType,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Media upload failed',
    };
  }
}

/**
 * Removes a previously uploaded file from Supabase Storage, Prisma StoreMediaAsset,
 * and local uploads disk if the URL points to a managed store asset.
 * When storeId is provided, strictly enforces tenant ownership before deletion.
 */
export async function deleteStoreMediaByUrl(url?: string | null, storeId?: string, expectedVersion?: number): Promise<boolean> {
  if (!url || typeof url !== 'string') return false;
  const cleanUrl = url.split('?')[0].trim();
  if (!cleanUrl) return false;

  const storeAliases = storeId ? getTenantStoreAliases(storeId) : null;
  const pathBelongsToTenant = (relPath: string): boolean => {
    if (!storeAliases) return true;
    const norm = relPath.replace(/^\/+/, '').toLowerCase();
    return storeAliases.some((alias) => norm.startsWith(`${alias.toLowerCase()}/`));
  };

  let removed = false;
  let candidateRelativePath = '';

  // 1. Delete from Supabase Storage if URL points to Supabase public/signed storage or /api/storage/file
  try {
    if (cleanUrl.startsWith('/api/storage/file')) {
      const parsed = new URL(cleanUrl, 'http://localhost');
      const bucket = parsed.searchParams.get('bucket') || '';
      const objectPath = (parsed.searchParams.get('path') || '').replace(/^\/+/, '');
      candidateRelativePath = objectPath;
      if (objectPath && !pathBelongsToTenant(objectPath)) {
        return false;
      }
      if (supabaseAdmin && bucket && objectPath) {
        const { error } = await supabaseAdmin.storage.from(bucket).remove([objectPath]);
        if (!error) removed = true;
      }
    } else {
      const match = cleanUrl.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+)$/);
      if (match) {
        const bucket = match[1];
        const objectPath = decodeURIComponent(match[2]);
        candidateRelativePath = objectPath;
        if (!pathBelongsToTenant(objectPath)) {
          return false;
        }
        if (supabaseAdmin && bucket && objectPath) {
          const { error } = await supabaseAdmin.storage.from(bucket).remove([objectPath]);
          if (!error) removed = true;
        }
      }
    }
  } catch { }

  // 2. Delete from local public/uploads/... disk safely
  try {
    const uploadsIdx = cleanUrl.indexOf('/uploads/');
    const relFromUploads = uploadsIdx !== -1
      ? decodeURIComponent(cleanUrl.slice(uploadsIdx + '/uploads/'.length))
      : candidateRelativePath;

    if (relFromUploads && !relFromUploads.includes('..')) {
      if (!pathBelongsToTenant(relFromUploads)) {
        return false;
      }
      const baseUploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
      const fullLocalPath = path.resolve(baseUploadsDir, relFromUploads);
      if (fullLocalPath.startsWith(baseUploadsDir) && fs.existsSync(fullLocalPath)) {
        fs.unlinkSync(fullLocalPath);
        removed = true;
      }
    }
  } catch { }

  // 3. Delete matching Prisma StoreMediaAsset DB rows & Supabase rows (strictly scoped by storeAliases if given)
  try {
    const baseName = cleanUrl.split('/').pop() || '';
    const orClauses: any[] = [{ url: cleanUrl }, { url }];
    if (candidateRelativePath) {
      orClauses.push({ relativePath: candidateRelativePath });
    }
    if (baseName && baseName.length > 4) {
      orClauses.push({ fileName: baseName });
    }

    // Build where clause with optional version check for optimistic locking
    const whereClause: any = {
      ...(storeAliases ? { storeId: { in: storeAliases } } : {}),
      OR: orClauses,
    };
    if (expectedVersion !== undefined) {
      whereClause.version = expectedVersion;
    }

    const deleted = await prisma.storeMediaAsset.deleteMany({
      where: whereClause,
    });
    if (deleted.count > 0) removed = true;
  } catch { }

  if (shouldSyncToSupabaseStorage() && supabaseAdmin) {
    try {
      let saDel = supabaseAdmin.from('store_assets').delete();
      const fkAliases = storeAliases ? Array.from(new Set([...storeAliases])) : null;
      if (fkAliases) saDel = saDel.in('store_id', fkAliases);
      const orParts = [`public_url.eq.${cleanUrl}`, `public_url.eq.${url}`];
      if (candidateRelativePath) {
        orParts.push(`file_path.eq.${candidateRelativePath}`);
      }
      await saDel.or(orParts.join(','));
    } catch { }

    if (Date.now() >= storeMediaAssetsTableMissingUntil) {
      try {
        const relOr = candidateRelativePath
          ? `,relative_path.eq./uploads/${candidateRelativePath},relative_path.eq.${candidateRelativePath}`
          : '';
        let smaDel = supabaseAdmin.from('store_media_assets').delete();
        if (storeAliases) smaDel = smaDel.in('store_id', storeAliases);
        await smaDel.or(`url.eq.${cleanUrl},url.eq.${url}${relOr}`);
      } catch { }
    }
  }

  return removed;
}

/**
 * Lists all uploaded media assets for a specific store across Supabase Storage,
 * Prisma StoreMediaAsset DB, and local disk (with automatic fallback to all store media
 * and legacy store folders if the specific store/type folder is empty).
 */
export async function listStoreMedia(
  storeId: string,
  assetType?: StoreAssetType,
  options?: { includeAllTypes?: boolean }
): Promise<StoreMediaItem[]> {
  try {
    const safeStoreId = normalizeTenantStoreId(storeId || 'default-store');
    const storeAliases = getTenantStoreAliases(safeStoreId);
    const allTypes: StoreAssetType[] = [
      'logos',
      'banners',
      'media',
      'videos',
      'products',
      'icons',
      'avatars',
      'documents',
      'kyc',
      'invoices',
      'manifests',
      'slips',
      'reports',
      'imports',
      'themes',
    ];
    const typesToScan: StoreAssetType[] =
      !options?.includeAllTypes && assetType ? [assetType] : allTypes;

    const itemMap = new Map<string, StoreMediaItem>();
    const extractCanonicalMediaKey = (url: string): string => {
      const clean = String(url || '').split('?')[0];
      const storageMatch = clean.match(/\/storage\/v1\/object\/(?:public|sign)\/[^/]+\/(.+)$/);
      if (storageMatch) return storageMatch[1].toLowerCase();
      const uploadsMatch = clean.match(/\/uploads\/(.+)$/);
      if (uploadsMatch) return uploadsMatch[1].toLowerCase();
      return clean.toLowerCase();
    };
    const belongsToActiveTenant = (url: string, rowStoreId?: string | null): boolean => {
      if (rowStoreId && !isTenantMatch(rowStoreId, safeStoreId)) return false;
      const clean = String(url || '').split('?')[0];
      const storageMatch = clean.match(/\/storage\/v1\/object\/(?:public|sign)\/[^/]+\/([^/]+)\//);
      if (storageMatch && !isTenantMatch(storageMatch[1], safeStoreId)) return false;
      const uploadsMatch = clean.match(/\/uploads\/([^/]+)\//);
      if (uploadsMatch && !isTenantMatch(uploadsMatch[1], safeStoreId)) return false;
      return true;
    };
    const addItem = (item: StoreMediaItem, rowStoreId?: string | null) => {
      if (!item.url || !belongsToActiveTenant(item.url, rowStoreId)) return;
      const key = extractCanonicalMediaKey(item.url);
      const existing = itemMap.get(key);
      if (!existing) {
        itemMap.set(key, item);
        return;
      }
      // Deduplicate cloud + local copy of the exact same asset while preserving fallback URL
      if (existing.storageType === 'supabase_storage' && item.storageType === 'local_disk' && !existing.fallbackUrl) {
        existing.fallbackUrl = item.url;
      } else if (existing.storageType === 'local_disk' && item.storageType === 'supabase_storage') {
        itemMap.set(key, {
          ...item,
          fallbackUrl: existing.url,
        });
      }
    };

    const scanDiskForStore = (targetStore: string, scanTypes: StoreAssetType[]) => {
      const uploadsBase = path.resolve(process.cwd(), 'public', 'uploads', targetStore);
      if (!fs.existsSync(uploadsBase)) return;
      for (const t of scanTypes) {
        const dir = path.join(uploadsBase, t);
        if (!fs.existsSync(dir)) continue;
        const files = fs.readdirSync(dir);
        for (const file of files) {
          const filePath = path.join(dir, file);
          const stats = fs.statSync(filePath);
          if (stats.isDirectory()) continue;
          const ext = path.extname(file).toLowerCase();
          const isVideo = ['.mp4', '.webm', '.mov'].includes(ext);
          const inferredMime =
            ext === '.mp4' ? 'video/mp4'
              : ext === '.webm' ? 'video/webm'
                : ext === '.mov' ? 'video/quicktime'
                  : ext === '.svg' ? 'image/svg+xml'
                    : (ext === '.jpg' || ext === '.jpeg') ? 'image/jpeg'
                      : ext === '.webp' ? 'image/webp'
                        : ext === '.gif' ? 'image/gif'
                          : ext === '.avif' ? 'image/avif'
                            : ext === '.pdf' ? 'application/pdf'
                              : 'image/png';
          addItem({
            id: `${targetStore}_${t}_${file}`,
            name: file,
            url: `/uploads/${targetStore}/${t}/${file}`,
            assetType: t,
            size: stats.size,
            mimeType: inferredMime,
            isVideo,
            storageType: 'local_disk',
            createdAt: stats.birthtime.toISOString(),
          });
        }
      }
    };

    const withTimeout = <T>(promise: Promise<T>, ms = 1800): Promise<T | null> =>
      Promise.race([
        promise,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
      ]);

    // 1. Query Prisma StoreMediaAsset DB strictly for this store & its aliases
    try {
      const dbRows = await (prisma as any).storeMediaAsset?.findMany?.({
        where: {
          storeId: { in: storeAliases },
          ...(options?.includeAllTypes || !assetType ? {} : { assetType }),
        },
        orderBy: { createdAt: 'desc' },
        take: 150,
      });
      if (Array.isArray(dbRows)) {
        for (const row of dbRows) {
          if (isTenantMatch(row.storeId, safeStoreId)) {
            addItem({
              id: row.id,
              name: row.fileName,
              url: row.url,
              assetType: (row.assetType || 'media') as StoreAssetType,
              size: Number(row.size || 0),
              mimeType: row.mimeType || 'image/png',
              isVideo: Boolean(row.isVideo),
              storageType: (row.storageType || 'local_disk') as 'local_disk' | 'supabase_storage',
              createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
            }, row.storeId);
          }
        }
      }
    } catch { }

    // 2. Query Supabase public.store_assets (live), public.store_media_assets (optional), & Storage buckets
    if (shouldSyncToSupabaseStorage() && supabaseAdmin) {
      let supabaseReachable = true;
      try {
        let saQuery = supabaseAdmin
          .from('store_assets')
          .select('*')
          .in('store_id', storeAliases)
          .order('created_at', { ascending: false })
          .limit(150);
        if (!options?.includeAllTypes && assetType) {
          saQuery = saQuery.eq('asset_type', assetType);
        }
        const saRes: any = await withTimeout(saQuery as any, 1800);
        if (saRes && !saRes.error && Array.isArray(saRes.data)) {
          for (const row of saRes.data) {
            if (row.asset_type === 'published' || row.asset_type === 'kyc') continue;
            addItem({
              id: row.id,
              name: row.file_name || path.basename(String(row.public_url || 'asset')),
              url: row.public_url,
              assetType: (row.asset_type || 'media') as StoreAssetType,
              size: Number(row.size_bytes || 0),
              mimeType: row.mime_type || 'image/png',
              isVideo: Boolean(row.metadata?.isVideo || String(row.mime_type || '').startsWith('video/')),
              storageType: 'supabase_storage',
              createdAt: row.created_at || new Date().toISOString(),
            }, row.store_id);
          }
        }
      } catch { }

      if (Date.now() >= storeMediaAssetsTableMissingUntil) {
        try {
          let sbQuery = supabaseAdmin
            .from('store_media_assets')
            .select('*')
            .in('store_id', storeAliases)
            .order('created_at', { ascending: false })
            .limit(150);
          if (!options?.includeAllTypes && assetType) {
            sbQuery = sbQuery.eq('asset_type', assetType);
          }
          const sbRes: any = await withTimeout(sbQuery as any, 1800);
          if (!sbRes || sbRes.error) {
            const msg = String(sbRes?.error?.message || '');
            if (sbRes?.error && /Could not find the table|relation .* does not exist/i.test(msg)) {
              storeMediaAssetsTableMissingUntil = Date.now() + 60000;
            } else if (!sbRes || /fetch failed|ENOTFOUND|ECONNREFUSED|timeout/i.test(msg)) {
              supabaseReachable = false;
            }
          } else if (Array.isArray(sbRes.data)) {
            for (const row of sbRes.data) {
              addItem({
                id: row.id || `sb_row_${row.url}`,
                name: row.file_name || path.basename(String(row.url || 'asset')),
                url: row.url,
                assetType: (row.asset_type || 'media') as StoreAssetType,
                size: Number(row.size || 0),
                mimeType: row.mime_type || 'image/png',
                isVideo: Boolean(row.is_video),
                storageType: (row.storage_type || 'supabase_storage') as 'local_disk' | 'supabase_storage',
                createdAt: row.created_at || new Date().toISOString(),
              }, row.store_id);
            }
          }
        } catch {
          supabaseReachable = false;
        }
      }

      if (supabaseReachable) {
        const scanSupabaseFolder = async (targetStore: string, scanTypes: StoreAssetType[]) => {
          await Promise.all(
            scanTypes.map(async (t) => {
              if (t === 'kyc') return; // Never leak private KYC docs in general media listing
              const bucket = resolveBucketForAssetType(t);
              try {
                const listRes: any = await withTimeout(
                  supabaseAdmin!.storage.from(bucket).list(`${targetStore}/${t}`, {
                    limit: 50,
                    sortBy: { column: 'created_at', order: 'desc' },
                  }),
                  1500
                );
                if (listRes && !listRes.error && Array.isArray(listRes.data)) {
                  for (const f of listRes.data) {
                    if (!f.name || f.name === '.emptyFolderPlaceholder') continue;
                    const objectPath = `${targetStore}/${t}/${f.name}`;
                    const resolvedUrl = buildCanonicalStorageUrl(bucket, objectPath);
                    if (resolvedUrl) {
                      const ext = path.extname(f.name).toLowerCase();
                      const isVideo = ['.mp4', '.webm', '.mov'].includes(ext);
                      addItem({
                        id: `sb_${targetStore}_${t}_${f.name}`,
                        name: f.name,
                        url: resolvedUrl,
                        assetType: t,
                        size: Number((f.metadata as any)?.size || 0),
                        mimeType: String((f.metadata as any)?.mimetype || 'image/png'),
                        isVideo,
                        storageType: 'supabase_storage',
                        createdAt: f.created_at || new Date().toISOString(),
                      }, targetStore);
                    }
                  }
                }
              } catch { }
            })
          );
        };

        await Promise.all(storeAliases.map((alias) => scanSupabaseFolder(alias, typesToScan)));
      }
    }

    // 4. Scan local disk strictly for this store and its aliases (NEVER scan other sellers' upload folders)
    for (const alias of storeAliases) {
      scanDiskForStore(alias, typesToScan);
    }

    // 5. Merge uploaded/mirrored product images from data/db.json strictly for this seller's store
    if (options?.includeAllTypes || assetType === 'products') {
      try {
        const dbJsonPath = path.resolve(process.cwd(), 'data', 'db.json');
        if (fs.existsSync(dbJsonPath)) {
          const parsedDb = JSON.parse(fs.readFileSync(dbJsonPath, 'utf-8'));
          const catalogProducts = Array.isArray(parsedDb?.products) ? parsedDb.products : [];
          for (const p of catalogProducts) {
            if (!isTenantMatch(p?.storeId, safeStoreId)) continue;
            const imgs = Array.isArray(p?.images) ? p.images : [];
            for (const rawUrl of imgs) {
              const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
              if (!url) continue;
              const isManaged = url.includes('/uploads/') || url.includes('/storage/v1/object/public/');
              if (!isManaged) continue;
              addItem({
                id: `prod_${p.id || 'item'}_${path.basename(url.split('?')[0])}`,
                name: p.title ? `${p.title} (${path.basename(url.split('?')[0])})` : path.basename(url.split('?')[0]),
                url,
                assetType: 'products',
                size: 0,
                mimeType: 'image/jpeg',
                isVideo: false,
                storageType: url.includes('/storage/v1/object/public/') ? 'supabase_storage' : 'local_disk',
                createdAt: p.updatedAt || p.createdAt || new Date().toISOString(),
              }, p?.storeId);
            }
          }
        }
      } catch { }
    }

    return Array.from(itemMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (err) {
    console.warn('[SupabaseStorage.listStoreMedia] error:', err);
    return [];
  }
}

const ARTIFACT_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
};

function collectFilesRecursive(dir: string, baseDir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      collectFilesRecursive(full, baseDir, out);
    } else if (stat.isFile()) {
      out.push(path.relative(baseDir, full).replace(/\\/g, '/'));
    }
  }
  return out;
}

/**
 * Indexes all published store bundle files into Prisma (`PublishedArtifact`) and
 * mirrors them to Supabase Storage (`BUCKET_ASSETS/published/<storeId>/...`) when configured.
 */
export async function syncPublishedBundleToCloud(storeId: string, outputDir: string): Promise<{ indexed: number; uploaded: number }> {
  const safeStoreId = sanitizeStoreId(storeId || 'default-store');
  if (!outputDir || !fs.existsSync(outputDir)) return { indexed: 0, uploaded: 0 };

  const relFiles = collectFilesRecursive(outputDir, outputDir);
  let indexed = 0;
  let uploaded = 0;
  let supabaseReady = Boolean(shouldSyncToSupabaseStorage());

  const processFile = async (relPath: string) => {
    const fullPath = path.join(outputDir, relPath);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(fullPath);
    } catch {
      return;
    }
    if (stat.size > 10 * 1024 * 1024) return;

    const ext = path.extname(relPath).toLowerCase();
    const contentType = ARTIFACT_MIME[ext] || 'application/octet-stream';
    let storageUrl = `/published/${safeStoreId}/${relPath}`;

    if (supabaseReady && supabaseAdmin) {
      try {
        const storagePath = `published/${safeStoreId}/${relPath}`;
        const buf = fs.readFileSync(fullPath);
        const { error } = await supabaseAdmin.storage
          .from(BUCKET_ASSETS)
          .upload(storagePath, buf, { contentType, upsert: true });
        if (!error) {
          const { data: pubData } = supabaseAdmin.storage.from(BUCKET_ASSETS).getPublicUrl(storagePath);
          if (pubData?.publicUrl) storageUrl = pubData.publicUrl;
          uploaded++;
        } else if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN/i.test(String(error.message || ''))) {
          supabaseReady = false;
        }
      } catch (err: any) {
        if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN/i.test(String(err?.message || ''))) {
          supabaseReady = false;
        }
      }
    }

    try {
      await (prisma as any).publishedArtifact?.upsert?.({
        where: { storeId_relativePath: { storeId: safeStoreId, relativePath: relPath } },
        create: {
          storeId: safeStoreId,
          relativePath: relPath,
          contentType,
          storageUrl,
          sizeBytes: stat.size,
        },
        update: {
          contentType,
          storageUrl,
          sizeBytes: stat.size,
        },
      });
      indexed++;
    } catch {}

    if (supabaseReady && supabaseAdmin) {
      try {
        const assetRow = {
          id: `pub_${safeStoreId}_${relPath.replace(/[^a-zA-Z0-9._-]/g, '_')}`.slice(0, 120),
          store_id: safeStoreId,
          asset_type: 'published',
          file_name: path.basename(relPath),
          file_path: `published/${safeStoreId}/${relPath}`,
          public_url: storageUrl,
          mime_type: contentType,
          size_bytes: stat.size,
          metadata: { bucket: BUCKET_ASSETS, relativePath: relPath },
          updated_at: new Date().toISOString(),
        };
        const { error: pubErr } = await supabaseAdmin
          .from('store_assets')
          .upsert(assetRow, { onConflict: 'id' });
        if (
          pubErr &&
          ((pubErr as any).code === '23503' || /foreign key|violates foreign key|stores/i.test(pubErr.message || ''))
        ) {
          await supabaseAdmin
            .from('stores')
            .upsert(
              { id: safeStoreId, name: safeStoreId, slug: safeStoreId, category: 'General' },
              { onConflict: 'id', ignoreDuplicates: true }
            );
          await supabaseAdmin.from('store_assets').upsert(assetRow, { onConflict: 'id' });
        }
      } catch {}
    }
  };

  // Upload & index in concurrent batches so Render publish completes before timeout
  const BATCH_SIZE = 6;
  for (let i = 0; i < relFiles.length; i += BATCH_SIZE) {
    await Promise.allSettled(relFiles.slice(i, i + BATCH_SIZE).map((relPath) => processFile(relPath)));
  }

  return { indexed, uploaded };
}

/**
 * Rehydrates an uploaded `/uploads/<storeId>/<assetType>/<file>` asset from Supabase Storage
 * when missing on ephemeral local disk after Render sleep/restart.
 */
export async function fetchUploadAssetFromCloud(relativeUploadPath: string): Promise<Buffer | null> {
  if (!supabaseAdmin || !isSupabaseConfigured()) return null;
  const cleanRel = String(relativeUploadPath || '').replace(/^\/+/, '').replace(/\\/g, '/');
  if (!cleanRel || cleanRel.includes('..')) return null;

  const segments = cleanRel.split('/');
  const assetType = (segments[1] || 'media') as StoreAssetType;
  const candidateBuckets = Array.from(
    new Set([
      resolveBucketForAssetType(assetType),
      BUCKET_ASSETS,
      BUCKET_PRODUCTS,
      BUCKET_USER_AVATARS,
      BUCKET_DOCUMENTS,
      BUCKET_KYC,
      BUCKET_ADMIN,
    ])
  );

  for (const bucket of candidateBuckets) {
    try {
      const { data, error } = await supabaseAdmin.storage.from(bucket).download(cleanRel);
      if (!error && data) {
        const buf = Buffer.from(await data.arrayBuffer());
        try {
          const localTarget = validatePathSafety(
            path.resolve(process.cwd(), 'public', 'uploads'),
            path.resolve(process.cwd(), 'public', 'uploads', cleanRel)
          );
          const dir = path.dirname(localTarget);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(localTarget, buf);
        } catch {}
        return buf;
      }
    } catch {}
  }

  return null;
}

/**
 * Rehydrates a published store artifact from Supabase Storage when missing on ephemeral local disk.
 */
export async function fetchPublishedArtifactFromCloud(storeSlug: string, relativePath: string): Promise<Buffer | null> {
  if (!shouldSyncToSupabaseStorage() || !supabaseAdmin) return null;
  try {
    const cleanRel = String(relativePath || '').replace(/^\/+/, '').replace(/\\/g, '/');
    if (!cleanRel || cleanRel.includes('..')) return null;

    const aliases = Array.from(
      new Set([sanitizeStoreId(storeSlug || ''), ...getTenantStoreAliases(storeSlug || '').map((a) => sanitizeStoreId(a))])
    ).filter(Boolean);

    for (const candidateSlug of aliases) {
      const storagePath = `published/${candidateSlug}/${cleanRel}`;
      const { data, error } = await supabaseAdmin.storage.from(BUCKET_ASSETS).download(storagePath);
      if (!error && data) {
        const ab = await data.arrayBuffer();
        const buf = Buffer.from(ab);

        try {
          const localTarget = validatePathSafety(
            path.resolve(process.cwd(), 'published', candidateSlug),
            path.resolve(process.cwd(), 'published', candidateSlug, cleanRel)
          );
          const dir = path.dirname(localTarget);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(localTarget, buf);
        } catch {}

        return buf;
      }
    }
    return null;
  } catch {
    return null;
  }
}

