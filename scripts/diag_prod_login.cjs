const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  const errors = [];
  const requests = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
  page.on('request', req => requests.push({ url: req.url(), method: req.method() }));
  page.on('response', res => { if (res.url().includes('/api/admin/auth')) console.log('AUTH_RESPONSE:', res.status(), res.url()); });

  const base = 'https://seller-j37x.onrender.com';

  await page.goto(base + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'diag_prod_login1.png', fullPage: false });

  // Check CSRF token fetch
  const csrfFetched = await page.evaluate(async () => {
    try {
      const res = await fetch('/api/admin/csrf', { method: 'GET', credentials: 'same-origin' });
      const data = await res.json();
      return { ok: res.ok, success: data.success, tokenLength: data.token?.length || 0 };
    } catch (e) {
      return { error: e.message };
    }
  });
  console.log('CSRF_FETCH:', JSON.stringify(csrfFetched, null, 2));

  // Fill credentials
  await page.fill('#adm-email', 'superadmin@sellerhub.in');
  await page.fill('#adm-pass', 'sellerhub-master-key-2026');
  await page.waitForTimeout(500);
  await page.click('#adm-submit-btn');
  await page.waitForTimeout(8000); // longer wait for potential 2FA

  console.log('AFTER_LOGIN_URL:', page.url());
  await page.screenshot({ path: 'diag_prod_after_login.png', fullPage: false });

  // Check if redirected
  if (page.url().includes('/admin') && !page.url().includes('/admin/login')) {
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'diag_prod_console.png', fullPage: false });
    
    const viewState = await page.evaluate(() => {
      const views = ['admin-view-overview','admin-view-stores','admin-view-kyc','admin-view-operations','admin-view-security','admin-view-wallet','admin-view-ranking','admin-view-features','admin-view-themes','admin-view-promos-plans'];
      const out = {};
      views.forEach(id => {
        const el = document.getElementById(id);
        if (el) out[id] = getComputedStyle(el).display;
      });
      return out;
    });
    console.log('VIEW_STATE:', JSON.stringify(viewState, null, 2));
  }

  console.log('ERRORS:', JSON.stringify(errors.slice(0, 20), null, 2));
  await browser.close();
})();