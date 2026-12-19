const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  const base = 'https://seller-j37x.onrender.com';

  await page.goto(base + '/admin/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  // Check cookies before login
  const cookiesBefore = await page.context().cookies(base);
  console.log('COOKIES_BEFORE_LOGIN:', JSON.stringify(cookiesBefore.filter(c => c.name.includes('csrf') || c.name.includes('admin') || c.name.includes('sellerhub')), null, 2));

  // Check CSRF token fetch
  const csrfFetched = await page.evaluate(async () => {
    try {
      const res = await fetch('/api/admin/csrf', { method: 'GET', credentials: 'same-origin' });
      const data = await res.json();
      return { ok: res.ok, success: data.success, tokenLength: data.token?.length || 0, cookie: document.cookie };
    } catch (e) {
      return { error: e.message };
    }
  });
  console.log('CSRF_FETCH:', JSON.stringify(csrfFetched, null, 2));

  // Manually send login request to see response
  const manualLogin = await page.evaluate(async () => {
    const csrfToken = document.getElementById('csrf-token')?.value || '';
    console.log('CSRF_TOKEN_IN_DOM:', csrfToken);
    
    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify({
        action: 'login',
        email: 'superadmin@sellerhub.in',
        password: 'sellerhub-master-key-2026'
      }),
      credentials: 'same-origin'
    });
    
    const text = await res.text();
    console.log('LOGIN_RESPONSE_TEXT:', text);
    
    try {
      const data = JSON.parse(text);
      return { status: res.status, ok: res.ok, data };
    } catch {
      return { status: res.status, ok: res.ok, raw: text };
    }
  });
  console.log('MANUAL_LOGIN:', JSON.stringify(manualLogin, null, 2));

  // Now try the actual form submission
  await page.fill('#adm-email', 'superadmin@sellerhub.in');
  await page.fill('#adm-pass', 'sellerhub-master-key-2026');
  await page.waitForTimeout(500);
  await page.click('#adm-submit-btn');
  await page.waitForTimeout(8000);

  console.log('AFTER_FORM_URL:', page.url());

  // Check cookies after
  const cookiesAfter = await page.context().cookies(base);
  console.log('COOKIES_AFTER_LOGIN:', JSON.stringify(cookiesAfter.filter(c => c.name.includes('csrf') || c.name.includes('admin') || c.name.includes('sellerhub')), null, 2));

  // If on admin, check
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

  await browser.close();
})();