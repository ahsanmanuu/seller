import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'node:vm';
import { NextRequest } from 'next/server';
import { generateStoreCss } from '../../lib/generator/css';
import { generateStoreJs } from '../../lib/generator/js';
import { sampleStoreBlueprint } from '../../lib/data/sample-blueprint';
import {
  registerBuyer,
  loginBuyer,
  changeBuyerPassword,
  getBuyerUserByEmail,
} from '../../lib/auth/buyer-auth';
import { POST as uploadAvatar, DELETE as deleteAvatar } from '../../app/api/auth/buyer/avatar/route';
import { prisma } from '../../lib/prisma';
import { resolveRuntimeDataFile, LEGACY_FALLBACK_DIR } from '../../lib/data/runtime-paths';

describe('Account Card Badge/Buttons Contrast, Sign Out, Supabase Avatar & Password Update Suite', () => {
  const ts = Date.now();
  const testEmail = `acct.test.${ts}@artisancrafts.in`;
  const initialPwd = 'InitialPass@123';
  const updatedPwd = 'UpdatedPass@456';
  let userToken = '';

  afterAll(async () => {
    try {
      await prisma.buyerAccount.deleteMany({ where: { email: testEmail } });
    } catch {}
    // registerBuyer persists to the RUNTIME buyers.json (resolveRuntimeDataFile),
    // not only the bundled fallback — clean both, plus any leftover with the
    // test phone so a crashed prior run cannot poison the next registration.
    const buyersFiles = [
      resolveRuntimeDataFile('buyers.json', [path.join(LEGACY_FALLBACK_DIR, 'buyers.json')]),
      path.join(process.cwd(), 'lib', 'data', 'fallback', 'buyers.json'),
    ];
    for (const buyersFile of Array.from(new Set(buyersFiles))) {
      try {
        if (fs.existsSync(buyersFile)) {
          const list = JSON.parse(fs.readFileSync(buyersFile, 'utf8'));
          const cleaned = Array.isArray(list)
            ? list.filter((b: any) => b.email !== testEmail && !String(b.email || '').startsWith('acct.test.'))
            : [];
          fs.writeFileSync(buyersFile, JSON.stringify(cleaned, null, 2), 'utf-8');
        }
      } catch {}
    }
  });

  it('1. CSS enforces light and dark high-contrast styles for Verified badge, Remove Avatar, Sign Out, and Update Password', () => {
    const css = generateStoreCss(sampleStoreBlueprint.theme);

    // Verified User badge in SID card & Email verified pill
    expect(css).toContain('html[data-theme="light"] #account-verified-badge');
    expect(css).toContain('html[data-theme="dark"] #account-verified-badge');
    expect(css).toContain('html[data-theme="light"] .account-email-verified-badge');
    expect(css).toContain('html[data-theme="dark"] .account-email-verified-badge');

    // Remove Avatar button in Personal Information card
    expect(css).toContain('html[data-theme="light"] #btn-remove-avatar');
    expect(css).toContain('html[data-theme="dark"] #btn-remove-avatar');

    // Update Password button
    expect(css).toContain('html[data-theme="light"] #btn-change-password');
    expect(css).toContain('html[data-theme="dark"] #btn-change-password');

    // Sign Out button with html[data-theme] specificity
    expect(css).toContain('html[data-theme="light"] #account-logout-btn');
    expect(css).toContain('html[data-theme="dark"] #account-logout-btn');
  });

  it('2. Generated store.js compiles cleanly and wires #account-logout-btn, avatar FormData upload/delete, and Change Password', () => {
    const js = generateStoreJs();
    expect(() => new vm.Script(js)).not.toThrow();

    // Sign Out handler on account card & delegated click
    expect(js).toContain("logoutBtn.addEventListener('click'");
    expect(js).toContain("e.target.closest('#account-logout-btn')");
    expect(js).toContain("window.location.pathname.includes('account.html') || window.location.pathname.endsWith('/account')");

    // Avatar upload sends FormData to /api/auth/buyer/avatar & preserves FileReader preview
    expect(js).toContain("fetch('/api/auth/buyer/avatar'");
    expect(js).toContain("method: 'DELETE'");
    expect(js).toContain('FileReader');
    expect(js).toContain('readAsDataURL');

    // Change Password reports real errors rather than fake offline success
    expect(js).not.toContain('Password updated successfully in offline session');
  });

  it('3. changeBuyerPassword updates persisted hash & salt so old password fails and new password authenticates', async () => {
    const reg = await registerBuyer({
      email: testEmail,
      password: initialPwd,
      name: 'SID.ILM6',
      phone: '+91 9811100001',
      storeId: 'artisancrafts',
    });
    expect(reg.success).toBe(true);
    expect(reg.token).toBeTruthy();
    userToken = reg.token!;

    // Wrong current password must be rejected
    const wrongCur = await changeBuyerPassword({
      email: testEmail,
      currentPassword: 'WrongCurrentPassword',
      newPassword: updatedPwd,
    });
    expect(wrongCur.success).toBe(false);

    // Correct current password succeeds and persists new credentials
    const okChange = await changeBuyerPassword({
      email: testEmail,
      currentPassword: initialPwd,
      newPassword: updatedPwd,
    });
    expect(okChange.success).toBe(true);

    // Old password no longer works
    const oldLogin = await loginBuyer({ email: testEmail, password: initialPwd });
    expect(oldLogin.success).toBe(false);

    // New password authenticates cleanly
    const newLogin = await loginBuyer({ email: testEmail, password: updatedPwd });
    expect(newLogin.success).toBe(true);
    expect(newLogin.user?.email).toBe(testEmail);
  }, 30000);

  it('4. POST & DELETE /api/auth/buyer/avatar enforce auth, store uploaded avatar URL, and support removal', async () => {
    const guestReq = new NextRequest('http://localhost:3000/api/auth/buyer/avatar', {
      method: 'POST',
    });
    const guestRes = await uploadAvatar(guestReq);
    expect(guestRes.status).toBe(401);

    // Tiny valid 1x1 PNG buffer
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const pngBytes = Buffer.from(pngBase64, 'base64');
    const form = new FormData();
    form.append('file', new File([pngBytes], 'avatar.png', { type: 'image/png' }));
    form.append('storeId', 'artisancrafts');

    const uploadReq = new NextRequest('http://localhost:3000/api/auth/buyer/avatar', {
      method: 'POST',
      headers: { Authorization: `Bearer ${userToken}` },
      body: form,
    });
    const uploadRes = await uploadAvatar(uploadReq);
    expect(uploadRes.status).toBe(200);
    const uploadJson = await uploadRes.json();
    expect(uploadJson.success).toBe(true);
    expect(uploadJson.avatarUrl).toBeTruthy();

    const hydratedAfterUpload = await getBuyerUserByEmail(testEmail, 'artisancrafts');
    expect(hydratedAfterUpload?.avatar).toBe(uploadJson.avatarUrl);

    // Remove avatar via DELETE
    const delReq = new NextRequest('http://localhost:3000/api/auth/buyer/avatar', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userToken}` },
    });
    const delRes = await deleteAvatar(delReq);
    expect(delRes.status).toBe(200);
    const delJson = await delRes.json();
    expect(delJson.success).toBe(true);
    expect(delJson.avatarUrl).toBe('');

    const hydratedAfterDel = await getBuyerUserByEmail(testEmail, 'artisancrafts');
    expect(hydratedAfterDel?.avatar).toBe('');
  }, 30000);
});
