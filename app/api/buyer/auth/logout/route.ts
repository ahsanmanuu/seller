import { NextResponse } from 'next/server';

export const BUYER_SESSION_COOKIE = 'sovereign_buyer_session';

export async function POST() {
  const res = NextResponse.json({ success: true }, { status: 200 });
  res.cookies.set(BUYER_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
