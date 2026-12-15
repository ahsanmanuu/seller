import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { resolveAdminSession } from '@/lib/auth/admin-auth';
import { redis } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const ADMIN_AUDIT_FILE = path.resolve(process.cwd(), 'data', 'admin-auth-audit.json');

export async function GET(request: NextRequest) {
  const session = resolveAdminSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Admin authentication required.' }, { status: 401 });
  }

  let events: any[] = [];
  try {
    if (fs.existsSync(ADMIN_AUDIT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ADMIN_AUDIT_FILE, 'utf-8'));
      if (Array.isArray(parsed)) events = parsed;
    }
  } catch {}

  let twoFaEnabled = false;
  try {
    twoFaEnabled = Boolean(await redis.get(`admin:totp:${session.email}`));
  } catch {}

  const iso = (v?: number) => {
    const d = new Date(typeof v === 'number' ? v : NaN);
    return Number.isFinite(d.getTime()) ? d.toISOString() : null;
  };

  return NextResponse.json({
    success: true,
    session: {
      email: session.email,
      role: session.role,
      issuedAt: iso(session.iat),
      expiresAt: iso(session.exp),
      twoFaEnabled,
    },
    events,
  });
}
