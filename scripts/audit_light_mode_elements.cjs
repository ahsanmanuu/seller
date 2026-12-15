const puppeteer = require('puppeteer-core');
const fs = require('fs');

(async () => {
  // Let's connect or launch headless Chrome to inspect computed styles in light mode
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  console.log('Navigating to http://localhost:3000/seller/orders?theme=light...');
  await page.goto('http://localhost:3000/seller/orders?theme=light', { waitUntil: 'networkidle2' });

  // Evaluate light mode buttons and dropdowns
  const audit = await page.evaluate(() => {
    const results = [];
    document.querySelectorAll('button, select').forEach(el => {
      const cs = window.getComputedStyle(el);
      const text = el.innerText ? el.innerText.trim().slice(0, 30) : (el.value || '');
      const id = el.id || '';
      const tag = el.tagName;
      const bg = cs.backgroundColor;
      const color = cs.color;
      results.push({ tag, id, text, bg, color, classes: el.className });
    });
    return results;
  });

  console.log(`Audited ${audit.length} buttons and selects on /seller/orders:`);
  audit.forEach(item => {
    // Check if background is dark (e.g. rgb < 100 for all r,g,b)
    const match = item.bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      const [_, r, g, b] = match.map(Number);
      const isDarkBg = (r * 0.299 + g * 0.587 + b * 0.114) < 120;
      if (isDarkBg) {
        console.log(`[DARK BG IN LIGHT MODE] <${item.tag} id="${item.id}"> "${item.text}" bg=${item.bg} color=${item.color}`);
      }
    }
  });

  await browser.close();
})();

