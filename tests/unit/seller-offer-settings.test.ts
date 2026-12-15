import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  buildOfferSettingsCsv,
  buildOfferSettingsPdfBuffer,
  buildOfferSettingsXlsxBuffer,
  deleteOfferTemplate,
  getOfferSettingsHub,
  resetOfferTemplates,
  saveOfferTemplate,
  updateOfferSettingsConfiguration,
  writeOfferSettingsToPublishedDir,
  getBuyerOfferEvaluation,
  getAdminOffersOverview,
} from '@/lib/data/offer-settings-service';

describe('Seller Store Settings -> Offer Settings (Free SMTP, API/MCP & Custom Offer Templates)', () => {
  it('loads 100% free providers with home/signup links, masks secrets, and isolates per storeId', async () => {
    const storeA = `offer_a_${Date.now()}`;
    const storeB = `offer_b_${Date.now()}`;

    await updateOfferSettingsConfiguration(storeA, {
      festiveFlashSaleCountdown: true,
      festiveBannerText: 'Diwali Mega Sale 25% OFF',
      cartRecoveryDiscountPercent: 15,
      autoApplyBogo: true,
      defaultBonusPoints: 100,
      smtp: {
        activeProviderId: 'resend_free',
        enableSmtpOverride: true,
        smtpHost: 'smtp.resend.com',
        smtpPort: 465,
        smtpSecure: true,
        smtpUser: 'resend',
        smtpPass: 're_super_secret_1234',
        fromName: 'Offer Store A',
        fromEmail: 'offers@storea.in',
      },
      apiMcp: {
        enableApiMcpOverride: true,
        whatsappProviderId: 'whatsapp_mcp',
        whatsappPhoneNumber: '+91 98222 33445',
        whatsappAccessToken: 'EAAG-offer-secret-8888',
        whatsappMcpEndpoint: 'https://mcp.sellerhub.in/offers/storea',
      },
    });

    const hubA = await getOfferSettingsHub(storeA);
    const hubB = await getOfferSettingsHub(storeB);

    expect(hubA.providers.length).toBeGreaterThanOrEqual(7);
    expect(hubA.providers.every((p) => p.is100PercentFree && p.homeUrl.startsWith('https://') && p.signupUrl.startsWith('https://'))).toBe(true);
    expect(hubA.state.cartRecoveryDiscountPercent).toBe(15);
    expect(hubA.state.autoApplyBogo).toBe(true);
    expect(hubA.state.smtp.enableSmtpOverride).toBe(true);
    expect(hubA.state.smtp.hasPassword).toBe(true);
    expect((hubA.state.smtp as any).smtpPass).toBeUndefined();
    expect(hubA.state.apiMcp.hasWhatsappToken).toBe(true);
    expect((hubA.state.apiMcp as any).whatsappAccessToken).toBeUndefined();

    // Store B remains isolated
    expect(hubB.state.smtp.enableSmtpOverride).toBe(false);
    expect(hubB.state.cartRecoveryDiscountPercent).toBe(10);
  });

  it('saves custom WhatsApp/Email/SMS offer templates and syncs to published stores without secrets', async () => {
    const storeId = `offer_pub_${Date.now()}`;
    await updateOfferSettingsConfiguration(storeId, {
      smtp: {
        smtpPass: 'secret-pass-5678',
        smtpUser: 'offers@brand.in',
        enableSmtpOverride: true,
      },
    });

    const saveRes = await saveOfferTemplate(storeId, {
      eventId: 'flashSale',
      whatsappFormat: 'INTERACTIVE_BUTTONS',
      whatsappTemplate: 'Flash Sale {{promo_code}} for {{customer_name}} at {{store_name}}!',
      emailFormat: 'COUPON_CARD',
      emailSubject: 'Unlock {{discount_label}} with {{promo_code}}',
    });

    expect(saveRes.template.whatsappFormat).toBe('INTERACTIVE_BUTTONS');
    expect(saveRes.template.emailFormat).toBe('COUPON_CARD');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-offer-pub-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'data', 'settings.json'), JSON.stringify({ storeId }, null, 2), 'utf-8');
      writeOfferSettingsToPublishedDir(storeId, tmpDir);

      const offersJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'offers-settings.json'), 'utf-8'));
      const settingsJson = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'settings.json'), 'utf-8'));

      expect(offersJson.smtp.smtpPass).toBeUndefined();
      expect(offersJson.templates.find((t: any) => t.eventId === 'flashSale').whatsappFormat).toBe('INTERACTIVE_BUTTONS');
      expect(settingsJson.offer.storeId).toBe(storeId);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('exports CSV, XLSX, and PDF offer configuration reports', async () => {
    const storeId = `offer_exp_${Date.now()}`;
    const hub = await getOfferSettingsHub(storeId);
    const csv = buildOfferSettingsCsv(hub);
    const xlsx = buildOfferSettingsXlsxBuffer(hub);
    const pdf = buildOfferSettingsPdfBuffer(hub);

    expect(csv).toContain('Festive Flash Sale Drop');
    expect(xlsx.subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(pdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('wires Store Settings Offer UI and publishStorefront hook cleanly', () => {
    const settingsHubJs = fs.readFileSync(
      path.resolve(process.cwd(), 'public', 'static', 'seller_settings_hub.js'),
      'utf-8'
    );
    const publishTs = fs.readFileSync(
      path.resolve(process.cwd(), 'lib', 'generator', 'publish.ts'),
      'utf-8'
    );

    expect(settingsHubJs).toContain('loadOfferSettingsHub');
    expect(settingsHubJs).toContain('/api/seller/offer-settings');
    expect(settingsHubJs).toContain('offer-free-providers-grid');
    expect(settingsHubJs).toContain('offer-live-preview-stage');
    expect(settingsHubJs).toContain('duplicateCurrentTemplate');
    expect(settingsHubJs).toContain('saveOfferTemplateHub');
    expect(publishTs).toContain('writeOfferSettingsToPublishedDir');
  });

  it('creates, edits, deletes custom offer templates and resets to defaults', async () => {
    const storeId = `offer_crud_${Date.now()}`;
    const created = await saveOfferTemplate(storeId, {
      eventId: 'custom_monsoon_drop',
      label: 'Monsoon Flash Drop',
      isCustom: true,
      headerImageUrl: 'https://example.com/monsoon.jpg',
      whatsappFormat: 'MEDIA_HEADER',
      whatsappTemplate: 'Monsoon Deal {{promo_code}} for {{customer_name}}!',
    });
    expect(created.template.isCustom).toBe(true);
    expect(created.template.headerImageUrl).toBe('https://example.com/monsoon.jpg');

    const del = await deleteOfferTemplate(storeId, 'custom_monsoon_drop');
    expect(del.deleted).toBe(true);

    const reset = await resetOfferTemplates(storeId);
    expect(reset.templates.length).toBeGreaterThanOrEqual(5);
  });

  it('maps offer settings across Seller Store, Seller Builder, Buyer evaluation, and Admin oversight', async () => {
    const storeId = `offer_map_${Date.now()}`;
    await updateOfferSettingsConfiguration(storeId, {
      festiveFlashSaleCountdown: true,
      festiveBannerText: 'Festive VIP 20% Off',
      cartRecoveryDiscountPercent: 10,
      autoApplyBogo: true,
      defaultBonusPoints: 100,
    });

    const evalAbandoned = getBuyerOfferEvaluation(storeId, { subtotalInr: 2000, isAbandonedCart: true });
    expect(evalAbandoned.discountInr).toBe(200);
    expect(evalAbandoned.finalPayableInr).toBe(1800);
    expect(evalAbandoned.bonusPointsEarned).toBe(100);
    expect(evalAbandoned.autoApplyBogo).toBe(true);

    const adminOverview = await getAdminOffersOverview();
    expect(adminOverview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(adminOverview.stores.some((s) => s.storeId === storeId && s.autoApplyBogo)).toBe(true);

    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'buyer', 'offers', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'app', 'api', 'admin', 'offers', 'route.ts'))).toBe(true);
  });
});
