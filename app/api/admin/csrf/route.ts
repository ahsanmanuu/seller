import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const CSRF_SECRET = process.env.CSRF_SECRET || 'sellerhub-csrf-secret-2026';
const CSRF_COOKIE = 'sellerhub_csrf_token';
const CSRF_TTL_MS = 60 * 60 * 1000; // 1 hour

function generateCsrfToken(): string {
  const timestamp = Date.now();
  const random = crypto.randomBytes(16).toString('hex');
  const payload = `${timestamp}.${random}`;
  const sig = crypto.createHmac('sha256', CSRF_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyCsrfToken(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const payload = `${parts[0]}.${parts[1]}`;
    const sig = parts[2];
    const expected = crypto.createHmac('sha256', CSRF_SECRET).update(payload).digest('hex');
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
    const timestamp = parseInt(parts[0], 10);
    if (Date.now() - timestamp > CSRF_TTL_MS) return false;
    return true;
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const token = generateCsrfToken();
  const res = NextResponse.json({ success: true, token });
  // Robust HTTPS detection for production
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const host = request.headers.get('host') || '';
  const isLocalhost = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const isHttps = forwardedProto === 'https' || 
                  request.url.startsWith('https://') || 
                  (!isLocalhost && forwardedProto !== 'http');
  res.cookies.set(CSRF_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 60 * 60, // 1 hour
  });
  return res;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = body.token || request.cookies.get(CSRF_COOKIE)?.value;
    if (!token || !verifyCsrfToken(token)) {
      return NextResponse.json({ success: false, error: 'Invalid CSRF token' }, { status: 403 });
    }
    return NextResponse.json({ success: true, valid: true });
  } catch {
    return NextResponse.json({ success: false, error: 'CSRF validation failed' }, { status: 500 });
  }
}