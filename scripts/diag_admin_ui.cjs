const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); // iPhone-ish mobile

  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));

  const base = 'http://localhost:3001';

  // 1. Login page
  await page.goto(base + '/admin/login', { waitUntil: 'networkidle', timeout: 30000 }).catch(e => errors.push('goto login: ' + e.message));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'diag_login_mobile.png', fullPage: false });

  // Check if Tailwind loaded
  const twLoaded = await page.evaluate(() => {
    const el = document.createElement('div');
    el.className = 'flex';
    document.body.appendChild(el);
    const display = getComputedStyle(el).display;
    el.remove();
    return display; // should be 'flex' if Tailwind loaded
  });
  console.log('TAILWIND_FLEX_DISPLAY:', twLoaded);

  // 2. Try to login
  try {
    await page.fill('#adm-email', 'superadmin@sellerhub.in');
    await page.fill('#adm-pass', 'sellerhub-master-key-2026');
    await page.click('#adm-submit-btn');
    await page.waitForTimeout(4000);
  } catch (e) { errors.push('login flow: ' + e.message); }

  console.log('CURRENT_URL:', page.url());
  await page.screenshot({ path: 'diag_after_login_mobile.png', fullPage: false });

  // 3. If on /admin, capture desktop view too
  if (page.url().includes('/admin')) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'diag_console_desktop.png', fullPage: false });

    // Check view visibility
    const viewState = await page.evaluate(() => {
      const views = ['admin-view-overview','admin-view-stores','admin-view-kyc','admin-view-operations','admin-view-security','admin-view-wallet','admin-view-ranking','admin-view-features','admin-view-themes','admin-view-promos-plans'];
      const out = {};
      views.forEach(id => {
        const el = document.getElementById(id);
        if (el) out[id] = getComputedStyle(el).display;
      });
      const preload = document.getElementById('admin-auth-preload-style');
      out['__preload_style_present'] = !!preload;
      const gate = document.getElementById('admin-inline-auth-gate');
      out['__gate_display'] = gate ? getComputedStyle(gate).display : 'missing';
      return out;
    });
    console.log('VIEW_STATE:', JSON.stringify(viewState, null, 2));
  }

  console.log('CONSOLE_ERRORS:', JSON.stringify(errors.slice(0, 20), null, 2));
  await browser.close();
})();