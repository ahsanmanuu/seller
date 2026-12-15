import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { validateUploadedMedia, sanitizeStoreId } from '@/lib/security/sanitize';
import { ensureStoreStorageHierarchy, uploadStoreMedia, listStoreMedia } from '@/lib/storage/supabase-storage';

describe('Media Upload & Multi-Tenant Storage', () => {
  const testStoreId = 'test-tenant-crafts';
  const testUploadDir = path.resolve(process.cwd(), 'public', 'uploads', testStoreId);

  afterEach(() => {
    if (fs.existsSync(testUploadDir)) {
      fs.rmSync(testUploadDir, { recursive: true, force: true });
    }
  });

  it('should validate media extensions, rejecting forbidden executables', () => {
    const validImage = validateUploadedMedia({
      name: 'banner.webp',
      size: 1024 * 1024,
      type: 'image/webp',
    });
    expect(validImage.valid).toBe(true);
    expect(validImage.isVideo).toBe(false);

    const validVideo = validateUploadedMedia({
      name: 'crafting_video.mp4',
      size: 10 * 1024 * 1024,
      type: 'video/mp4',
    });
    expect(validVideo.valid).toBe(true);
    expect(validVideo.isVideo).toBe(true);

    const forbiddenScript = validateUploadedMedia({
      name: 'exploit.php',
      size: 512,
      type: 'application/x-php',
    });
    expect(forbiddenScript.valid).toBe(false);
    expect(forbiddenScript.error).toContain('Forbidden file extension');
  });

  it('should enforce multi-tenant directory partitioning and save asset locally', async () => {
    const buffer = Buffer.from('fake-image-bytes-png', 'utf-8');
    const result = await uploadStoreMedia({
      storeId: testStoreId,
      assetType: 'logos',
      fileName: 'brand_crest.png',
      fileBuffer: buffer,
      mimeType: 'image/png',
    });

    expect(result.success).toBe(true);
    expect(result.url).toContain(`/uploads/${testStoreId}/logos/`);
    expect(result.assetType).toBe('logos');

    const expectedDiskPath = path.resolve(process.cwd(), 'public', result.url!.replace(/^\//, ''));
    expect(fs.existsSync(expectedDiskPath)).toBe(true);
  });

  it('should list assets partitioned strictly for the requested storeId', async () => {
    const buffer = Buffer.from('dummy-banner', 'utf-8');
    await uploadStoreMedia({
      storeId: testStoreId,
      assetType: 'banners',
      fileName: 'hero_festive.jpg',
      fileBuffer: buffer,
      mimeType: 'image/jpeg',
    });

    const items = await listStoreMedia(testStoreId, 'banners');
    expect(items.length).toBeGreaterThanOrEqual(1);
    expect(items[0].assetType).toBe('banners');
    expect(items[0].url).toContain(testStoreId);
  });
});

