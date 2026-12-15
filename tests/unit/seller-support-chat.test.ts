import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import { describe, it, expect } from 'vitest';
import {
  appendSupportReply,
  buildSupportCsv,
  buildSupportExcelBuffer,
  buildSupportPdfBuffer,
  createSupportConversation,
  generateAiSuggestedReply,
  getStoreSupportDashboard,
  updateSupportTicketMeta,
} from '../../lib/data/support-service';

describe('Seller Support & Live Chat Service, Exports & UI', () => {
  it('isolates support tickets and live chat transcripts strictly per storeId', async () => {
    const ts = Date.now();
    const storeA = `support_iso_a_${ts}`;
    const storeB = `support_iso_b_${ts}`;

    const created = createSupportConversation(storeA, {
      customerName: 'Meera Kapoor',
      customerEmail: 'meera@buyer.in',
      orderNumber: `ORD-${ts}`,
      subject: 'Courier delivery ETA inquiry',
      message: 'When will my saree arrive?',
      channel: 'LIVE_CHAT',
      priority: 'HIGH',
    });

    const dashA = await getStoreSupportDashboard(storeA);
    const dashB = await getStoreSupportDashboard(storeB);

    expect(dashA.conversations.some((c) => c.id === created.id)).toBe(true);
    expect(dashB.conversations.some((c) => c.id === created.id)).toBe(false);
  });

  it('supports replies, AI copilot draft generation, status updates, and CSAT tracking', async () => {
    const storeId = `support_flow_${Date.now()}`;
    const conv = createSupportConversation(storeId, {
      customerName: 'Kabir Verma',
      customerEmail: 'kabir@buyer.in',
      orderNumber: 'ORD-8821',
      subject: 'Need refund status',
      message: 'Please share my refund update for ORD-8821',
      channel: 'WHATSAPP',
      priority: 'URGENT',
    });

    const aiDraft = generateAiSuggestedReply(conv, 'Royal Looms');
    expect(aiDraft).toContain('Kabir Verma');
    expect(aiDraft).toContain('ORD-8821');

    const afterReply = appendSupportReply(storeId, {
      conversationId: conv.id,
      sender: 'SELLER',
      text: aiDraft,
    });
    expect(afterReply.status).toBe('IN_PROGRESS');
    expect(afterReply.messages).toHaveLength(2);
    expect(afterReply.firstResponseSeconds).toBeGreaterThanOrEqual(5);

    const resolved = updateSupportTicketMeta(storeId, {
      conversationId: conv.id,
      status: 'RESOLVED',
      csatRating: 5,
    });
    expect(resolved.status).toBe('RESOLVED');
    expect(resolved.csatRating).toBe(5);
  });

  it('generates valid Excel (.xlsx), PDF (.pdf), and formula-safe CSV exports', async () => {
    const storeId = `support_exp_${Date.now()}`;
    createSupportConversation(storeId, {
      customerName: '=CMD("bad") Buyer',
      customerEmail: 'test@buyer.in',
      subject: 'Export verification ticket',
      message: 'Testing multi-format export',
    });
    const summary = await getStoreSupportDashboard(storeId);

    const xlsxBuf = buildSupportExcelBuffer(summary);
    const zip = new AdmZip(xlsxBuf);
    const entries = zip.getEntries().map((e) => e.entryName);
    expect(entries).toContain('xl/workbook.xml');
    expect(entries).toContain('xl/worksheets/sheet1.xml');
    expect(entries).toContain('xl/worksheets/sheet2.xml');

    const pdfBuf = buildSupportPdfBuffer(summary);
    const pdfText = pdfBuf.toString('utf-8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText.trim().endsWith('%%EOF')).toBe(true);

    const csv = buildSupportCsv(summary.conversations);
    expect(csv).toContain(`"'=CMD(""bad"") Buyer"`);
  });

  it('wires /seller/support sidebar links, print, pdf, and excel controls', () => {
    const supportHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_support.html'),
      'utf-8'
    );
    const dashboardHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_dashboard.html'),
      'utf-8'
    );
    const platformThemeJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'platform_theme.js'),
      'utf-8'
    );

    expect(supportHtml).toContain("exportSupport('pdf')");
    expect(supportHtml).toContain("exportSupport('xlsx')");
    expect(supportHtml).toContain('@media print');
    expect(supportHtml).toContain('/api/seller/support');

    expect(dashboardHtml).toContain('href="/seller/support"');
    expect(platformThemeJs).toContain('href="/seller/support"');
    expect(platformThemeJs).toContain("'/seller/support'");
  });
});
