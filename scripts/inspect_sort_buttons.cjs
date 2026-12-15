const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  console.log('Navigating to orders page...');
  await page.goto('http://localhost:3000/seller/orders', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 2000));

  // Focus and click the sort trigger
  const sortBtn = await page.$('#table-sort-trigger-btn');
  if (sortBtn) {
    const box = await sortBtn.boundingBox();
    console.log('Orders sortBtn box:', box);
    await sortBtn.focus();
    const computed = await page.evaluate(el => {
      const s = window.getComputedStyle(el);
      return {
        outline: s.outline,
        outlineColor: s.outlineColor,
        border: s.border,
        boxShadow: s.boxShadow,
        fontFamily: s.fontFamily,
        fontSize: s.fontSize
      };
    }, sortBtn);
    console.log('Orders sortBtn computed styles:', computed);
  } else {
    console.log('Orders sortBtn NOT found!');
  }

  // Also check customers page
  console.log('Navigating to customers page...');
  await page.goto('http://localhost:3000/seller/customers', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 2000));

  const custSortBtn = await page.$('#customer-sort-trigger-btn');
  if (custSortBtn) {
    const box = await custSortBtn.boundingBox();
    console.log('Customers custSortBtn box:', box);
    await custSortBtn.focus();
    const computed = await page.evaluate(el => {
      const s = window.getComputedStyle(el);
      return {
        outline: s.outline,
        outlineColor: s.outlineColor,
        border: s.border,
        boxShadow: s.boxShadow,
        fontFamily: s.fontFamily,
        fontSize: s.fontSize
      };
    }, custSortBtn);
    console.log('Customers custSortBtn computed styles:', computed);
  } else {
    console.log('Customers custSortBtn NOT found!');
  }

  await browser.close();
})();

