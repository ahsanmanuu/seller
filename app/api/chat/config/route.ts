import { NextRequest, NextResponse } from 'next/server';
import { aiChatConfigService } from '@/lib/data/ai-chat-config';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const storeId = searchParams.get('storeId') || 'artisancrafts';
    const config = await aiChatConfigService.getConfig(storeId);

    return NextResponse.json({
      success: true,
      config,
    });
  } catch (error: any) {
    console.error('[API /api/chat/config] GET Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load AI chat config' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const storeId = body.storeId || 'artisancrafts';

    const updated = await aiChatConfigService.updateConfig(storeId, body);

    return NextResponse.json({
      success: true,
      config: updated,
    });
  } catch (error: any) {
    console.error('[API /api/chat/config] POST Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update AI chat config' },
      { status: 500 }
    );
  }
}

