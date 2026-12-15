import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { extractStoreIdFromRequest, normalizeTenantStoreId } from '@/lib/security/tenant';
import { getPolicyAcceptanceStats, recordPolicyAcceptance } from '@/lib/data/policy-acceptances';

export const dynamic = 'force-dynamic';

const acceptSchema = z.object({
  storeId: z.string().max(200).optional(),
  policyKey: z.string().min(1).max(200),
  version: z.coerce.number().int().nonnegative().optional(),
  email: z.string().max(200).optional(),
});

// GET /api/public/policies/accept?storeId= — acceptance counts per policy (no voter data exposed).
export async function GET(request: NextRequest) {
  const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request) || 'artisancrafts', 'artisancrafts');
  return NextResponse.json({ success: true, storeId, acceptances: getPolicyAcceptanceStats(storeId) });
}

// POST { storeId?, policyKey, version?, email? } — records a buyer's acceptance of the
// current (or given) policy version. Voter identity is stored only as a salted hash.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = acceptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues.map((i) => i.message).join('; ') }, { status: 400 });
    }
    const storeId = normalizeTenantStoreId(extractStoreIdFromRequest(request, body) || 'artisancrafts', 'artisancrafts');
    const ip = String(request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    const identity = parsed.data.email?.trim().toLowerCase() || `${ip}|${String(request.headers.get('user-agent') || '')}`;
    const voterHash = crypto.createHash('sha256').update(`${storeId}|${parsed.data.policyKey}|${identity}`).digest('hex').slice(0, 32);
    const res = recordPolicyAcceptance({
      storeId,
      policyKey: parsed.data.policyKey,
      version: parsed.data.version,
      voterHash,
    });
    return NextResponse.json({ success: true, storeId, policyKey: parsed.data.policyKey, ...res }, { status: 201 });
  } catch (err: any) {
    console.error('[POST /api/public/policies/accept] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to record acceptance' }, { status: 400 });
  }
}
