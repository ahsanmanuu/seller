import { describe, expect, it } from 'vitest';
import {
  buildPolicyHtmlFromDoc,
  getPolicyVersion,
  listPolicyVersions,
  normalizePolicyHub,
  policyService,
} from '@/lib/data/policy-service';
import { getPolicyAcceptanceStats, recordPolicyAcceptance } from '@/lib/data/policy-acceptances';

const uniq = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

describe('Policies & Legal Hub pipeline', () => {
  it('isolates policies per store (no global settings bleed)', async () => {
    const storeA = uniq('polstorea');
    const storeB = uniq('polstoreb');
    const saved = await policyService.save(storeA, { privacyTitle: 'Store A Privacy Only' });
    expect(saved.hub.privacyTitle).toBe('Store A Privacy Only');
    expect(saved.version).toBeGreaterThanOrEqual(1);

    const other = await policyService.get(storeB);
    expect(other.privacyTitle).not.toBe('Store A Privacy Only');

    const again = await policyService.get(storeA);
    expect(again.privacyTitle).toBe('Store A Privacy Only');
  }, 90000);

  it('versions every save and restores a previous version as a new version', async () => {
    const storeId = uniq('polver');
    await policyService.save(storeId, { privacyTitle: 'Version One Title' });
    const v2 = await policyService.save(storeId, { privacyTitle: 'Version Two Title' });

    const versions = listPolicyVersions(storeId);
    expect(versions.length).toBeGreaterThanOrEqual(2);
    expect(getPolicyVersion(storeId, 1)?.hub.privacyTitle).toBe('Version One Title');

    const restored = await policyService.restoreVersion(storeId, 1);
    expect(restored?.hub.privacyTitle).toBe('Version One Title');
    expect(restored?.version).toBeGreaterThan(v2.version);
  }, 90000);

  it('dedupes custom slugs and renames reserved core slugs', () => {
    const hub = normalizePolicyHub({
      customSections: [
        { title: 'Privacy', slug: 'privacy', content: 'x' },
        { title: 'Privacy Again', slug: 'privacy', content: 'y' },
        { title: 'Shipping Notes', slug: 'shipping-notes', content: 'z' },
      ],
    });
    expect(hub.customSections.map((s) => s.slug)).toEqual(['custom-privacy', 'custom-privacy-2', 'shipping-notes']);
  });

  it('strips script/event handlers from raw policy HTML', () => {
    const html = buildPolicyHtmlFromDoc('<p>Hello</p><p onclick="evil()">click</p><script>alert(1)</script><a href="javascript:alert(1)">x</a>', []);
    expect(html).toContain('Hello');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('javascript:');
  });

  it('records buyer acceptances once per voter per version', () => {
    const storeId = uniq('polacc');
    const voter = `voter-${Date.now()}`;
    const first = recordPolicyAcceptance({ storeId, policyKey: 'privacy', voterHash: voter });
    expect(first.recorded).toBe(true);
    const repeat = recordPolicyAcceptance({ storeId, policyKey: 'privacy', voterHash: voter });
    expect(repeat.recorded).toBe(false);
    expect(repeat.total).toBe(first.total);

    const stats = getPolicyAcceptanceStats(storeId);
    expect(stats.privacy.total).toBe(first.total);
    expect(JSON.stringify(stats)).not.toContain(voter);
  });
});
