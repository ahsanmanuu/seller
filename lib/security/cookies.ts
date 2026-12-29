import type { NextRequest } from 'next/server';

export function isHttpsRequest(request: NextRequest): boolean {
  const forwardedProto = String(request.headers.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
  const host = String(request.headers.get('host') || '').toLowerCase();
  const isLocalhost = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  if (forwardedProto === 'https') return true;
  if (request.nextUrl?.protocol === 'https:' || request.url?.startsWith('https://')) return true;
  return !isLocalhost && forwardedProto !== 'http';
}

export function buildSecureCookieOptions(
  request: NextRequest,
  maxAgeSeconds: number,
  extra?: Partial<{ httpOnly: boolean; sameSite: 'lax' | 'strict' | 'none'; path: string }>
) {
  return {
    httpOnly: extra?.httpOnly ?? true,
    sameSite: extra?.sameSite ?? ('lax' as const),
    secure: isHttpsRequest(request),
    path: extra?.path ?? '/',
    maxAge: maxAgeSeconds,
  };
}
