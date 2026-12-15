import { NextRequest, NextResponse } from 'next/server';
import { POST as handleGraphQL } from '../graphql/route';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  return handleGraphQL(req);
}
