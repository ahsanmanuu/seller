import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { GET as getUploadAsset } from '@/app/uploads/[...path]/route';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');

describe('Seller owner photo upload display + replace/remove', () => {
  const kycHtml = read('stitch-designs/seller_kyc.html');

  it('photo preview resets to the default logo when no photo is stored (no stale image after removal)', () => {
    expect(kycHtml).toContain("hasOwnerPhoto ? k.owner.profilePhotoUrl : '/static/sellerhub-logo.svg'");
    expect(kycHtml).toContain('Ready for lossless WebP compression');
  });

  it('upload control becomes Replace and a Remove button appears when a photo exists', () => {
    expect(kycHtml).toContain('id="owner-photo-upload-label-text"');
    expect(kycHtml).toContain("hasOwnerPhoto ? 'Replace Photo' : 'Upload Owner Photo'");
    expect(kycHtml).toContain('id="owner-photo-remove-btn"');
    expect(kycHtml).toContain('onclick="removeOwnerPhoto()"');
    expect(kycHtml).toContain("removePhotoBtn.classList.toggle('hidden', !hasOwnerPhoto)");
  });

  it('remove uses the existing save_owner action with an empty profilePhotoUrl (no new endpoint)', () => {
    expect(kycHtml).toContain('async function removeOwnerPhoto()');
    expect(kycHtml).toContain("action: 'save_owner'");
    expect(kycHtml).toContain('profilePhotoUrl: \'\'');
    // upload flow itself unchanged
    expect(kycHtml).toContain("fetch('/api/seller/kyc/upload', { method: 'POST', body: fd })");
    expect(kycHtml).toContain("onchange=\"handleLosslessUpload(this, 'OWNER_PHOTO')\"");
  });

  it('preview supports click-to-view when a photo is present', () => {
    expect(kycHtml).toContain('id="owner-photo-preview"');
    expect(kycHtml).toContain("photoImg.dataset.hasPhoto = hasOwnerPhoto ? '1' : '0'");
    expect(kycHtml).toContain('window.open(this.src');
  });
});

describe('runtime /uploads file route', () => {
  const testRel = path.join('public', 'uploads', 'test-store', 'logos');
  const testFile = path.join(testRel, 'badge-test.webp');

  beforeAll(() => {
    fs.mkdirSync(path.resolve(process.cwd(), testRel), { recursive: true });
    fs.writeFileSync(path.resolve(process.cwd(), testFile), Buffer.from([0x52, 0x49, 0x46, 0x46]));
  });

  afterAll(() => {
    try { fs.unlinkSync(path.resolve(process.cwd(), testFile)); } catch {}
  });

  it('serves a runtime-written upload with the right content type', async () => {
    const res = await getUploadAsset(new NextRequest('http://localhost/uploads/test-store/logos/badge-test.webp'), {
      params: { path: ['test-store', 'logos', 'badge-test.webp'] },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/webp');
  });

  it('blocks path traversal outside public/uploads', async () => {
    const res = await getUploadAsset(new NextRequest('http://localhost/uploads/../seller_kyc.html'), {
      params: { path: ['..', '..', 'stitch-designs', 'seller_kyc.html'] },
    });
    expect([403, 404]).toContain(res.status);
  });

  it('returns 404 for missing files', async () => {
    const res = await getUploadAsset(new NextRequest('http://localhost/uploads/nope/missing.webp'), {
      params: { path: ['nope', 'missing.webp'] },
    });
    expect(res.status).toBe(404);
  });
});
