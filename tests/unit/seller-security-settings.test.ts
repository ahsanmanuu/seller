import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  getAdminSecurityOverview,
  getBuyerSecurityPolicy,
  getSecuritySettingsHub,
  revokeSecuritySession,
  rotateWebhookSigningSecret,
  syncSecuritySettingsToSellerPublishedStores,
  updateSecuritySettingsConfiguration,
  writeSecuritySettingsToPublishedDir,
} from '@/lib/data/security-settings-service';

const ROOT_DIR = process.cwd();
const TEST_STORE_A = 'test-security-store-alpha';
const TEST_STORE_B = 'test-security-store-beta';

describe('Seller Store Security Settings (Mapped across Store, Builder, Buyer & Admin)', () => {
  beforeEach(() => {
    const file = path.join(ROOT_DIR, 'data', 'seller-security-settings.json');
    if (fs.existsSync(file)) {
      try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
        delete raw[TEST_STORE_A];
        delete raw[TEST_STORE_B];
        fs.writeFileSync(file, JSON.stringify(raw, null, 2));
      } catch {
        // ignore
      }
    }
  });

  it('provisions security baseline, masks webhook signing secrets, and isolates per storeId', async () => {
    await updateSecuritySettingsConfiguration(TEST_STORE_A, {
      twoFactorRequired: true,
      sessionTimeoutMinutes: 15,
      checkoutOtpThresholdInr: 2500,
      botShieldEnabled: true,
      webhookSigningSecret: 'whsec_super_secret_alpha_9988',
    });

    const hubA = await getSecuritySettingsHub(TEST_STORE_A);
    const hubB = await getSecuritySettingsHub(TEST_STORE_B);

    expect(hubA.state.sessionTimeoutMinutes).toBe(15);
    expect(hubA.state.checkoutOtpThresholdInr).toBe(2500);
    expect(hubA.state.webhookSigningSecret).toBe('');
    expect(hubA.state.webhookSigningSecretMasked).toContain('••••');
    expect(hubA.state.hasWebhookSecret).toBe(true);
    expect(hubA.kpis.shieldGrade).toBe('A+');

    expect(hubB.state.sessionTimeoutMinutes).toBe(30);
    expect(hubB.state.checkoutOtpThresholdInr).toBe(5000);
  });

  it('rotates webhook secret and revokes non-current sessions', async () => {
    const before = await getSecuritySettingsHub(TEST_STORE_A);
    const prevMask = before.state.webhookSigningSecretMasked;

    const rotated = await rotateWebhookSigningSecret(TEST_STORE_A);
    expect(rotated.state.webhookSigningSecret).toBe('');
    expect(rotated.rotatedSecretOnce).toMatch(/^whsec_/);
    expect(rotated.state.webhookSigningSecretMasked).toBeTruthy();
    expect(rotated.state.webhookSigningSecretMasked).not.toBe(prevMask);

    const nonCurrent = rotated.state.activeSessions.find((s) => !s.current);
    expect(nonCurrent).toBeDefined();
    const afterRevoke = await revokeSecuritySession(TEST_STORE_A, nonCurrent!.id);
    expect(afterRevoke.state.activeSessions.some((s) => s.id === nonCurrent!.id)).toBe(false);
  });

  it('maps security settings across Seller Store, Seller Builder, Published Dir, Buyer policy, and Admin oversight', async () => {
    await updateSecuritySettingsConfiguration(TEST_STORE_A, {
      twoFactorRequired: true,
      botShieldEnabled: true,
      cspStrictMode: true,
      checkoutOtpThresholdInr: 3000,
      rateLimitRpm: 180,
      webhookSigningSecret: 'whsec_never_leak_me_12345',
    });

    const bpDir = path.join(ROOT_DIR, 'data', 'blueprints');
    if (!fs.existsSync(bpDir)) fs.mkdirSync(bpDir, { recursive: true });
    const bpPath = path.join(bpDir, `${TEST_STORE_A}.json`);
    fs.writeFileSync(bpPath, JSON.stringify({ storeId: TEST_STORE_A, sections: [] }, null, 2), 'utf-8');
    try {
      await syncSecuritySettingsToSellerPublishedStores(TEST_STORE_A);
      const bp = JSON.parse(fs.readFileSync(bpPath, 'utf-8'));
      expect(bp.security?.storeId).toBe(TEST_STORE_A);
      expect(bp.security?.checkoutOtpThresholdInr).toBe(3000);
      expect(JSON.stringify(bp.security)).not.toContain('whsec_never_leak_me_12345');
    } finally {
      if (fs.existsSync(bpPath)) fs.unlinkSync(bpPath);
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellerhub-sec-pub-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'data', 'settings.json'), JSON.stringify({ storeId: TEST_STORE_A }), 'utf-8');
      writeSecuritySettingsToPublishedDir(TEST_STORE_A, tmpDir);
      const pubSec = JSON.parse(fs.readFileSync(path.join(tmpDir, 'data', 'security-settings.json'), 'utf-8'));
      expect(pubSec.storeId).toBe(TEST_STORE_A);
      expect(pubSec.rateLimitRpm).toBe(180);
      expect(JSON.stringify(pubSec)).not.toContain('whsec_never_leak_me_12345');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    const buyerPolicy = getBuyerSecurityPolicy(TEST_STORE_A);
    expect(buyerPolicy.storeId).toBe(TEST_STORE_A);
    expect(buyerPolicy.checkoutOtpThresholdInr).toBe(3000);
    expect(JSON.stringify(buyerPolicy)).not.toContain('whsec_never_leak_me_12345');

    const overview = await getAdminSecurityOverview();
    expect(overview.totalStoresConfigured).toBeGreaterThanOrEqual(1);
    expect(overview.stores.some((s) => s.storeId === TEST_STORE_A)).toBe(true);

    expect(fs.existsSync(path.join(ROOT_DIR, 'app', 'api', 'seller', 'security-settings', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT_DIR, 'app', 'api', 'buyer', 'security-settings', 'route.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT_DIR, 'app', 'api', 'admin', 'security-settings', 'route.ts'))).toBe(true);
  });

  it('renames Security & API Setting to Security Setting and wires publish hook cleanly', () => {
    const hubJs = fs.readFileSync(path.join(ROOT_DIR, 'public', 'static', 'seller_settings_hub.js'), 'utf-8');
    const publishTs = fs.readFileSync(path.join(ROOT_DIR, 'lib', 'generator', 'publish.ts'), 'utf-8');

    expect(hubJs).toContain("name: 'Security Setting'");
    expect(hubJs).not.toContain("name: 'Security & API Setting'");
    expect(hubJs).not.toContain('>dtech cart<');
    expect(hubJs).toContain('resolveSettingsStoreName');
    expect(hubJs).toContain('catMeta.name || catMeta.label');
    expect(hubJs).not.toContain('catMeta ? catMeta.label');
    expect(hubJs).toContain('style="background-color:#4f46e5;color:#ffffff;"');
    expect(hubJs).toContain('loadSecuritySettingsHub');
    expect(hubJs).toContain('/api/seller/security-settings');
    expect(publishTs).toContain('writeSecuritySettingsToPublishedDir');
  });
});
