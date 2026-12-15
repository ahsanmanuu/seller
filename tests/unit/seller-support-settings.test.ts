import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  buildSupportSettingsCsv,
  buildSupportSettingsPdfBuffer,
  buildSupportSettingsXlsxBuffer,
  deleteSupportTemplate,
  getSupportSettingsHub,
  resetSupportTemplates,
  saveSupportTemplate,
  updateSupportSettingsConfiguration,
  writeSupportSettingsToPublishedDir,
  getBuyerSupportWidgetConfig,
  getAdminSupportOverview,
} from '@/lib/data/support-settings-service';

describe('Seller Store Settings -> Support Settings (Free Chat/SMTP/MCP & Custom Templates)', () => {
  it('loads free chat/SMTP/MCP providers with home/signup links, masks secrets, and isolates per storeId', async () => {
    const storeA = `sup_a_${Date.now()}`;
    const storeB = `sup_b_${Date.now()}`;

    await updateSupportSettingsConfiguration(storeA, {
      whatsappNumber: '+91 98333 44556',
      supportEmail: 'help@storea.in',
      aiBotAutonomy: 'supervised',
      slaEscalationHours: 4,
      liveChatWidgetProvider: 'tawk_to',
      liveChatWidgetId: 'tawk-prop-123',
      smtp: {
        activeProviderId: 'gmail_smtp',
        enableSmtpOverride: true,
        smtpHost: 'smtp.gmail.com',
        smtpPort: 587,
        smtpUser: 'help@storea.in',
        smtpPass: 'sup-app-pass-9876',
      },
      apiMcp: {
        enableApiMcpOverride: true,
        whatsappProviderId: 'whatsapp_mcp',
        whatsappAccessToken: 'EAAG-sup-secret-1111',
        whatsappMcpEndpoint: 'https://mcp.sellerhub.in/support/storea',
      },
    });

    const hubA = await getSupportSettingsHub(storeA);
    const hubB = await getSupportSettingsHub(storeB);

    expect(hubA.providers.length).toBeGreaterThanOrEqual(8);
    expect(hubA.providers.every((p) => p.is100PercentFree && p.homeUrl.startsWith('https://') && p.signupUrl.startsWith('https://'))).toBe(true);
    expect(hubA.state.liveChatWidgetProvider).toBe('tawk_to');
    expect(hubA.state.slaEscalationHours).toBe(4);
    expect(hubA.state.smtp.hasPassword).toBe(true);
    expect((hubA.state.smtp as any).smtpPass).toBeUndefined();
    expect(hubA.state.apiMcp.hasWhatsappToken).toBe(true);
    expect((hubA.state.apiMcp as any).whatsappAccessToken).toBeUndefined();

    // Store B remains isolated
    expect(hubB.state.liveChatWidgetProvider).toBe('sellerhub_ai');
    expect(hubB.state.smtp.enableSmtpOverride).toBe(false);
  });

  it('creates, edits, deletes custom support templates, resets defaults, and syncs to published stores', async () => {
    const storeId = `sup_pub_${Date.now()}`;
    await updateSupportSettingsConfiguration(storeId, {
      smtp: { smtpPass: 'sup-secret-pass', smtpUser: 'help@brand.in', enableSmtpOverride: true },
    });

    const created = await saveSupportTemplate(storeId, {
      eventId: 'custom_warranty_claim',
      label: 'Warranty Claim Reply',
      isCustom: true,
      headerImageUrl: 'https://example.com/warranty.jpg',
      whatsappFormat: 'MEDIA_HEADER',
      whatsappTemplate: 'Warranty ticket #{{ticket_number}} received for {{customer_name}}!',
      emailFormat: 'TICKET_THREAD',
      emailSubject: 'Warranty Claim #{{ticket_number}}',
    });

    expect(created.template.isCustom).toBe(true);
    expect(created.template.whatsappFormat).toBe('MEDIA_HEADER');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-sup-pub-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'data', 'settings.json'), JSON.stringify({ storeId }, null, 2), 'utf-8');
      writeSupportSettingsToPublishedDir(storeId, tmpDir);

      const supJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'support-settings.json'), 'utf-8'));
      const settingsJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'settings.json'), 'utf-8'));

      expect(supJson.smtp.smtpPass).toBeUndefined();
      expect(supJson.templates.find((t: any) => t.eventId === 'custom_warranty_claim').label).toBe('Warranty Claim Reply');
      expect(settingsJson.support.storeId).toBe(storeId);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    const del = await deleteSupportTemplate(storeId, 'custom_warranty_claim');
    expect(del.deleted).toBe(true);

    const reset = await resetSupportTemplates(storeId);
    expect(reset.templates.length).toBeGreaterThanOrEqual(5);
  });

  it('exports CSV, XLSX, and PDF support settings reports', async () => {
    const storeId = `sup_exp_${Date.now()}`;
    const hub = await getSupportSettingsHub(storeId);
    const csv = buildSupportSettingsCsv(hub);
    const xlsx = buildSupportSettingsXlsxBuffer(hub);
    const pdf = buildSupportSettingsPdfBuffer(hub);

    expect(csv).toContain('Ticket Opened Auto-Reply');
    expect(xlsx.subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(pdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('wires Store Settings Support UI, seller_support.html, and publishStorefront hook cleanly', () => {
    const settingsHubJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'),
      'utf-8'
    );
    const publishTs = fs.readFileSync(
      path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'),
      'utf-8'
    );
    const supportHtml = fs.readFileSync(
      path.resolve(process.cwd(), 'stitch-designs', 'seller_support.html'),
      'utf-8'
    );

    expect(settingsHubJs).toContain('loadSupportSettingsHub');
    expect(settingsHubJs).toContain('/api/seller/support-settings');
    expect(settingsHubJs).toContain('sup-free-providers-grid');
    expect(settingsHubJs).toContain('sup-live-preview-stage');
    expect(settingsHubJs).toContain('saveSupportTemplateHub');
    expect(publishTs).toContain('writeSupportSettingsToPublishedDir');
    expect(supportHtml).toContain("openSellerSettingsOverlay('support')");
  });

  it('maps support settings across Seller Store, Seller Builder, Buyer widget, and Admin oversight', async () => {
    const storeId = `sup_map_${Date.now()}`;
    await updateSupportSettingsConfiguration(storeId, {
      whatsappNumber: '+91 99887 76655',
      supportEmail: 'care@royalcraft.in',
      workingHours: 'Mon-Sat 9 AM - 8 PM',
      liveChatWidgetProvider: 'tawk_to',
      liveChatWidgetId: 'tawk_12345',
      slaEscalationHours: 2,
    });

    const buyerWidget = getBuyerSupportWidgetConfig(storeId);
    expect(buyerWidget.storeId).toBe(storeId);
    expect(buyerWidget.whatsappNumber).toBe('+91 99887 76655');
    expect(buyerWidget.liveChatWidgetProvider).toBe('tawk_to');
    expect(buyerWidget.slaEscalationHours).toBe(2);

    const adminOverview = await getAdminSupportOverview();
    expect(adminOverview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(adminOverview.stores.some((s) => s.storeId === storeId && s.supportEmail === 'care@royalcraft.in')).toBe(true);

    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'buyer', 'support', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'support', 'route.ts'))).toBe(true);
  });
});
