import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  buildNotificationsCsv,
  buildNotificationsPdfBuffer,
  buildNotificationsXlsxBuffer,
  deleteNotificationTemplate,
  getNotificationHub,
  renderNotificationTemplatePreview,
  resetNotificationTemplates,
  saveNotificationTemplate,
  updateNotificationConfiguration,
  writeNotificationsToPublishedDir,
  getBuyerNotificationPreferences,
  renderBuyerNotificationPreview,
  getAdminNotificationsOverview,
  pushStoreAlertNotification,
  getRealtimeNotificationFeed,
  markStoreAlertsRead,
} from '@/lib/data/notification-service';

describe('Seller Store Settings -> Notifications (100% Free SMTP, API/MCP & Custom Templates)', () => {
  it('loads 100% free providers with home/signup URLs, masks secrets, and isolates per storeId', async () => {
    const storeA = `notif_a_${Date.now()}`;
    const storeB = `notif_b_${Date.now()}`;

    await updateNotificationConfiguration(storeA, {
      smtp: {
        activeProviderId: 'brevo_free',
        enableSmtpOverride: true,
        smtpHost: 'smtp-relay.brevo.com',
        smtpPort: 587,
        smtpUser: 'merchant@storea.in',
        smtpPass: 'super-secret-app-pass-1234',
        fromName: 'Store A Official',
        fromEmail: 'orders@storea.in',
      },
      apiMcp: {
        enableApiMcpOverride: true,
        whatsappProviderId: 'whatsapp_mcp',
        whatsappPhoneNumber: '+91 98111 22334',
        whatsappAccessToken: 'EAAG-secret-token-9999',
        whatsappMcpEndpoint: 'https://mcp.sellerhub.in/notifications/storea',
      },
    });

    const hubA = await getNotificationHub(storeA);
    const hubB = await getNotificationHub(storeB);

    expect(hubA.providers.length).toBeGreaterThanOrEqual(7);
    expect(hubA.providers.every((p) => p.is100PercentFree && p.homeUrl.startsWith('https://') && p.signupUrl.startsWith('https://'))).toBe(true);
    expect(hubA.state.smtp.enableSmtpOverride).toBe(true);
    expect(hubA.state.smtp.smtpHost).toBe('smtp-relay.brevo.com');
    expect(hubA.state.smtp.hasPassword).toBe(true);
    expect((hubA.state.smtp as any).smtpPass).toBeUndefined();
    expect(hubA.state.apiMcp.hasWhatsappToken).toBe(true);
    expect((hubA.state.apiMcp as any).whatsappAccessToken).toBeUndefined();

    // Store B must remain isolated
    expect(hubB.state.smtp.enableSmtpOverride).toBe(false);
    expect(hubB.state.smtp.smtpUser).toBe('');
  });

  it('saves custom WhatsApp/Email/SMS templates, renders variables, and syncs to published stores without secrets', async () => {
    const storeId = `notif_pub_${Date.now()}`;
    await updateNotificationConfiguration(storeId, {
      smtp: {
        smtpPass: 'my-gmail-app-password',
        smtpUser: 'owner@brand.in',
        enableSmtpOverride: true,
      },
    });

    const saveRes = await saveNotificationTemplate(storeId, {
      eventId: 'orderPlaced',
      whatsappFormat: 'MEDIA_HEADER',
      whatsappTemplate: 'Hi {{customer_name}}, order #{{order_id}} ({{order_total}}) confirmed at {{store_name}}!',
      emailFormat: 'INVOICE_CARD',
      emailSubject: 'Confirmed #{{order_id}} — {{store_name}}',
    });

    expect(saveRes.template.whatsappFormat).toBe('MEDIA_HEADER');
    expect(saveRes.template.emailFormat).toBe('INVOICE_CARD');

    const rendered = renderNotificationTemplatePreview(saveRes.template.whatsappTemplate, {
      customer_name: 'Priya',
      order_id: 'ORD-101',
      order_total: '₹1,499',
      store_name: 'Royal Looms',
    });
    expect(rendered).toBe('Hi Priya, order #ORD-101 (₹1,499) confirmed at Royal Looms!');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-notif-pub-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'data', 'settings.json'), JSON.stringify({ storeId }, null, 2), 'utf-8');
      writeNotificationsToPublishedDir(storeId, tmpDir);

      const notifJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'notifications.json'), 'utf-8'));
      const settingsJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'settings.json'), 'utf-8'));

      expect(notifJson.smtp.smtpPass).toBeUndefined();
      expect(notifJson.templates.find((t: any) => t.eventId === 'orderPlaced').whatsappFormat).toBe('MEDIA_HEADER');
      expect(settingsJson.notification.storeId).toBe(storeId);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('exports CSV, XLSX, and PDF notification reports', async () => {
    const storeId = `notif_exp_${Date.now()}`;
    const hub = await getNotificationHub(storeId);
    const csv = buildNotificationsCsv(hub);
    const xlsx = buildNotificationsXlsxBuffer(hub);
    const pdf = buildNotificationsPdfBuffer(hub);

    expect(csv).toContain('Order Confirmation');
    expect(xlsx.subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(pdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('wires Store Settings Notification UI and publishStorefront hook cleanly', () => {
    const settingsHubJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'),
      'utf-8'
    );
    const publishTs = fs.readFileSync(
      path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'),
      'utf-8'
    );

    expect(settingsHubJs).toContain('loadNotificationHub');
    expect(settingsHubJs).toContain('/api/seller/notifications');
    expect(settingsHubJs).toContain('notif-free-providers-grid');
    expect(settingsHubJs).toContain('notif-live-preview-stage');
    expect(settingsHubJs).toContain('createCustomTemplatePrompt');
    expect(settingsHubJs).toContain('saveNotificationTemplateHub');
    expect(publishTs).toContain('writeNotificationsToPublishedDir');
  });

  it('creates, edits, deletes custom templates and resets to defaults', async () => {
    const storeId = `notif_crud_${Date.now()}`;
    const created = await saveNotificationTemplate(storeId, {
      eventId: 'custom_vip_dispatch',
      label: 'VIP Dispatch Alert',
      isCustom: true,
      headerImageUrl: 'https://example.com/banner.jpg',
      whatsappFormat: 'MEDIA_HEADER',
      whatsappTemplate: 'VIP Dispatch for {{customer_name}}!',
    });
    expect(created.template.isCustom).toBe(true);
    expect(created.template.headerImageUrl).toBe('https://example.com/banner.jpg');

    const del = await deleteNotificationTemplate(storeId, 'custom_vip_dispatch');
    expect(del.deleted).toBe(true);

    const reset = await resetNotificationTemplates(storeId);
    expect(reset.templates.length).toBeGreaterThanOrEqual(5);
  });

  it('maps notifications across Seller Store, Seller Builder, Buyer preferences/preview, and Admin oversight', async () => {
    const storeId = `notif_map_${Date.now()}`;
    await updateNotificationConfiguration(storeId, {
      channels: {
        whatsapp: true,
        email: true,
        sms: false,
        inApp: true,
      },
    });

    const buyerPrefs = getBuyerNotificationPreferences(storeId);
    expect(buyerPrefs.storeId).toBe(storeId);
    expect(buyerPrefs.channels.whatsapp).toBe(true);
    expect(buyerPrefs.enabledEvents.length).toBeGreaterThanOrEqual(1);

    const preview = renderBuyerNotificationPreview(storeId, {
      eventId: buyerPrefs.enabledEvents[0].eventId,
      customerName: 'Meera Nair',
      orderId: 'ORD-7788',
      amountInr: 2999,
    });
    expect(preview.whatsappText).toContain('Meera Nair');

    const adminOverview = await getAdminNotificationsOverview();
    expect(adminOverview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(adminOverview.stores.some((s) => s.storeId === storeId && s.whatsappEnabled)).toBe(true);

    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'buyer', 'notifications', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'notifications', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'seller', 'notifications', 'feed', 'route.ts'))).toBe(true);
  });

  it('powers realtime seller notification bell mapped with Buyer and Admin events', async () => {
    const storeId = `notif_bell_${Date.now()}`;
    const initialFeed = getRealtimeNotificationFeed(storeId);
    expect(initialFeed.unreadCount).toBeGreaterThanOrEqual(2);

    pushStoreAlertNotification(storeId, {
      source: 'BUYER',
      severity: 'INFO',
      title: 'Buyer Checkout Alert',
      message: 'Buyer placed order ORD-9901',
    });
    pushStoreAlertNotification(storeId, {
      source: 'ADMIN',
      severity: 'WARN',
      title: 'Admin Compliance Notice',
      message: 'DLT header verified by Admin',
    });

    const buyerFeed = getRealtimeNotificationFeed(storeId, { source: 'BUYER' });
    expect(buyerFeed.alerts.some((a) => a.title === 'Buyer Checkout Alert')).toBe(true);
    expect(buyerFeed.bySourceCounts.ADMIN).toBeGreaterThanOrEqual(1);

    const adminOverview = await getAdminNotificationsOverview();
    const adminEntry = adminOverview.stores.find((s) => s.storeId === storeId);
    expect(adminEntry?.unreadAlertsCount).toBeGreaterThanOrEqual(4);

    const cleared = markStoreAlertsRead(storeId, { markAll: true });
    expect(cleared.unreadCount).toBe(0);

    const platformJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'platform_theme.js'),
      'utf-8'
    );
    expect(platformJs).toContain('/api/seller/notifications/feed');
    expect(platformJs).toContain('refreshSellerNotificationsFeed');
    expect(platformJs).toContain('markAllSellerAlertsRead');
  });
});
