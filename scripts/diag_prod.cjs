const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));

  const base = 'https://seller-j37x.onrender.com';

  // 1. Login page
  await page.goto(base + '/admin/login', { waitUntil: 'networkidle', timeout: 60000 }).catch(e => errors.push('goto login: ' + e.message));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'diag_prod_login.png', fullPage: false });

  // Check if Tailwind loaded
  const twLoaded = await page.evaluate(() => {
    const el = document.createElement('div');
    el.className = 'flex';
    document.body.appendChild(el);
    const display = getComputedStyle(el).display;
    el.remove();
    return display;
  });
  console.log('PROD TAILWIND_FLEX_DISPLAY:', twLoaded);

  // 2. Try to login
  try {
    await page.fill('#adm-email', 'superadmin@sellerhub.in');
    await page.fill('#adm-pass', 'sellerhub-master-key-2026');
    await page.click('#adm-submit-btn');
    await page.waitForTimeout(6000);
  } catch (e) { errors.push('login flow: ' + e.message); }

  console.log('PROD CURRENT_URL:', page.url());
  await page.screenshot({ path: 'diag_prod_after_login.png', fullPage: false });

  // 3. If on /admin, capture view state
  if (page.url().includes('/admin')) {
    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'diag_prod_console.png', fullPage: false });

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
    console.log('PROD VIEW_STATE:', JSON.stringify(viewState, null, 2));

    // Check computed styles on key elements
    const layoutStyles = await page.evaluate(() => {
      const body = document.body;
      const main = document.querySelector('main');
      const container = document.querySelector('.flex-1.md\\:ml-64') || document.querySelector('[class*="flex-1"][class*="md:ml-64"]');
      const sidebar = document.getElementById('admin-sidebar');
      
      return {
        body: { display: getComputedStyle(body).display, flexDirection: getComputedStyle(body).flexDirection, width: getComputedStyle(body).width, overflowX: getComputedStyle(body).overflowX },
        main: main ? { display: getComputedStyle(main).display, flexDirection: getComputedStyle(main).flexDirection, width: getComputedStyle(main).width, overflowX: getComputedStyle(main).overflowX } : null,
        container: container ? { display: getComputedStyle(container).display, flexDirection: getComputedStyle(container).flexDirection, width: getComputedStyle(container).width, minWidth: getComputedStyle(container).minWidth, maxWidth: getComputedStyle(container).maxWidth, overflowX: getComputedStyle(container).overflowX } : null,
        sidebar: sidebar ? { display: getComputedStyle(sidebar).display, position: getComputedStyle(sidebar).position, width: getComputedStyle(sidebar).width, minWidth: getComputedStyle(sidebar).minWidth, transform: getComputedStyle(sidebar).transform } : null,
        allViews: Array.from(document.querySelectorAll('[id^="admin-view-"]')).map(el => ({ id: el.id, display: getComputedStyle(el).display, width: getComputedStyle(el).width, maxWidth: getComputedStyle(el).maxWidth, minWidth: getComputedStyle(el).minWidth, overflowX: getComputedStyle(el).overflowX, flexShrink: getComputedStyle(el).flexShrink }))
      };
    });
    console.log('PROD LAYOUT_STYLES:', JSON.stringify(layoutStyles, null, 2));
  }

  console.log('PROD CONSOLE_ERRORS:', JSON.stringify(errors.slice(0, 30), null, 2));
  await browser.close();
})();