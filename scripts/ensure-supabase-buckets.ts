import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

export interface BucketSpec {
  id: string;
  public: boolean;
  fileSizeLimit: number;
  description: string;
}

export const REQUIRED_BUCKETS: BucketSpec[] = [
  {
    id: process.env.SUPABASE_BUCKET_PRODUCTS || 'product-images',
    public: true,
    fileSizeLimit: 50 * 1024 * 1024,
    description: 'Seller product catalog images & thumbnails',
  },
  {
    id: process.env.SUPABASE_BUCKET_ASSETS || 'store-assets',
    public: true,
    fileSizeLimit: 50 * 1024 * 1024,
    description: 'Seller logos, banners, videos, themes, published bundles',
  },
  {
    id: process.env.SUPABASE_BUCKET_DOCS || 'order-documents',
    public: false,
    fileSizeLimit: 50 * 1024 * 1024,
    description: 'Private GST invoices, shipping labels, manifest slips, CSV/XLSX imports',
  },
  {
    id: process.env.SUPABASE_BUCKET_USER_AVATARS || 'user-avatars',
    public: true,
    fileSizeLimit: 10 * 1024 * 1024,
    description: 'User / buyer profile avatars and user uploads',
  },
  {
    id: process.env.SUPABASE_BUCKET_KYC || 'kyc-documents',
    public: false,
    fileSizeLimit: 20 * 1024 * 1024,
    description: 'Private seller & buyer KYC documents (PAN, Aadhaar, GST, bank proof)',
  },
  {
    id: process.env.SUPABASE_BUCKET_ADMIN || 'admin-assets',
    public: false,
    fileSizeLimit: 50 * 1024 * 1024,
    description: 'Private SuperAdmin platform assets, staged uploads, reports, manifests',
  },
];

export async function ensureAllSupabaseBuckets() {
  const url = String(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    return { ok: false, error: 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY', buckets: [] };
  }

  const sb = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existing, error: listErr } = await sb.storage.listBuckets();
  if (listErr) {
    return { ok: false, error: listErr.message, buckets: [] };
  }

  const existingMap = new Map<string, any>((existing || []).map((b) => [b.id, b]));
  const results: Array<{ id: string; status: string; public: boolean; error?: string }> = [];

  for (const spec of REQUIRED_BUCKETS) {
    const found = existingMap.get(spec.id);
    if (!found) {
      const { error } = await sb.storage.createBucket(spec.id, {
        public: spec.public,
        fileSizeLimit: spec.fileSizeLimit,
      });
      results.push({
        id: spec.id,
        status: error ? 'FAILED' : 'CREATED',
        public: spec.public,
        ...(error ? { error: error.message } : {}),
      });
    } else {
      const { error } = await sb.storage.updateBucket(spec.id, {
        public: spec.public,
        fileSizeLimit: spec.fileSizeLimit,
      });
      results.push({
        id: spec.id,
        status: error ? 'EXISTS_UPDATE_WARN' : 'VERIFIED',
        public: spec.public,
        ...(error ? { error: error.message } : {}),
      });
    }
  }

  return { ok: results.every((r) => r.status !== 'FAILED'), buckets: results };
}

const isCli = process.argv[1]?.includes('ensure-supabase-buckets');
if (isCli) {
  ensureAllSupabaseBuckets()
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(res.ok ? 0 : 1);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
