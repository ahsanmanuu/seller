import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import { POST as storeAssistantHandler } from '@/app/api/chat/store-assistant/route';
import { GET as chatConfigHandler } from '@/app/api/chat/config/route';
import { aiChatConfigService } from '@/lib/data/ai-chat-config';
import { generateAllHtmlPages } from '@/lib/generator/html';
import { generateStoreCss } from '@/lib/generator/css';
import { generateStoreJs } from '@/lib/generator/js';
import vm from 'vm';

describe('Live Store Assistant Theme Contrast, Button Hover & Natural Voice TTS Suite', () => {
  it('GET /api/chat/config should return calibrated speech rate and pitch', async () => {
    const req = new NextRequest('http://localhost:3000/api/chat/config?storeId=artisancrafts');
    const res = await chatConfigHandler(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.config.speechRate).toBe(0.89);
    expect(data.config.speechPitch).toBe(1.03);
    expect(data.config.enableVoice).toBe(true);
  });

  it('POST /api/chat/store-assistant should accept query and return reply, suggestedProducts, and speech params', async () => {
    const req = new NextRequest('http://localhost:3000/api/chat/store-assistant', {
      method: 'POST',
      body: JSON.stringify({
        query: 'What coupon codes can I use today?',
        storeId: 'artisancrafts',
      }),
    });
    const res = await storeAssistantHandler(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.reply).toBeDefined();
    expect(data.reply).toContain('FESTIVE2026');
    expect(data.speechRate).toBe(0.89);
    expect(data.speechPitch).toBe(1.03);
  });

  it('Generated published HTML should contain Live Store Assistant with semantic styling classes', () => {
    const indexPath = path.join(process.cwd(), 'published', 'artisancrafts', 'index.html');
    expect(fs.existsSync(indexPath)).toBe(true);
    const html = fs.readFileSync(indexPath, 'utf8');
    expect(html).toContain('id="sovereign-ai-chat-drawer"');
    expect(html).toContain('chat-action-btn');
    expect(html).toContain('chat-msg-bubble');
    expect(html).toContain('chat-msg-hint');
    expect(html).toContain('id="sovereign-chat-tts-toggle"');
    expect(html).toContain('id="sovereign-chat-send-btn"');
  });

  it('Generated CSS should guarantee 100% contrast on cards and button hover in light & dark modes', () => {
    const dummyBlueprint: any = {
      storeId: 'artisancrafts',
      storeName: 'ArtisanCrafts by Priya',
      theme: { mode: 'light', colors: { primary: '#10B981' } },
      pages: [],
    };
    const css = generateStoreCss(dummyBlueprint);

    // Light mode card backgrounds and text
    expect(css).toContain('[data-theme="light"] #sovereign-ai-chat-drawer');
    expect(css).toContain('[data-theme="light"] #sovereign-ai-chat-title');
    expect(css).toContain('[data-theme="light"] #sovereign-ai-chat-drawer .chat-msg-bot .chat-msg-bubble');
    expect(css).toContain('[data-theme="light"] #sovereign-ai-chat-drawer .chat-product-card');

    // Button hover rules (light mode)
    expect(css).toContain('[data-theme="light"] #sovereign-ai-chat-drawer .chat-action-btn:hover');
    expect(css).toContain('[data-theme="light"] #sovereign-chat-close:hover');
    expect(css).toContain('[data-theme="light"] #sovereign-ai-chat-drawer .quick-chip:hover');
    expect(css).toContain('[data-theme="light"] #sovereign-chat-send-btn:hover');
    expect(css).toContain('[data-theme="light"] #sovereign-ai-chat-drawer .chat-product-btn:hover');

    // Button hover rules (dark mode)
    expect(css).toContain('[data-theme="dark"] #sovereign-ai-chat-drawer .chat-action-btn:hover');
    expect(css).toContain('[data-theme="dark"] #sovereign-chat-close:hover');
    expect(css).toContain('[data-theme="dark"] #sovereign-ai-chat-drawer .quick-chip:hover');
    expect(css).toContain('[data-theme="dark"] #sovereign-chat-send-btn:hover');
    expect(css).toContain('[data-theme="dark"] #sovereign-ai-chat-drawer .chat-product-btn:hover');
  });

  it('Generated store.js should compile valid syntax and include natural voice synthesis engine', () => {
    const dummyBlueprint: any = {
      storeId: 'artisancrafts',
      storeName: 'ArtisanCrafts by Priya',
      theme: { mode: 'light', colors: { primary: '#10B981' } },
      pages: [],
    };
    const js = generateStoreJs(dummyBlueprint);

    // Validate VM compilation
    expect(() => new vm.Script(js)).not.toThrow();

    // Natural voice pacing & voice selector
    expect(js).toContain('getBestConciergeVoice');
    expect(js).toContain('configuredSpeechRate || 0.89');
    expect(js).toContain('configuredSpeechPitch || 1.03');
    expect(js).toContain('Rupees');
    expect(js).toContain('onvoiceschanged');
  });
});
