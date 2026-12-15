const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(raw)));
    }).on('error', reject);
  });
}

async function deepInspect() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9245',
    '--hide-scrollbars',
    '--window-size=1440,1200',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(2500);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9245/json', res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => resolve(JSON.parse(raw)));
      }).on('error', reject);
    });

    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise((res, rej) => {
      ws.addEventListener('open', res);
      ws.addEventListener('error', rej);
    });

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = msgId++;
        const handler = (event) => {
          const resp = JSON.parse(event.data);
          if (resp.id === curId) {
            ws.removeEventListener('message', handler);
            resolve(resp.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await delay(1000);

    // Run tests in page
    const results = await send('Runtime.evaluate', {
      expression: `(() => {
        const audit = {
          errors: [],
          warnings: [],
          sections: {},
          calculator: {},
          pricingToggle: {},
          faqToggle: {},
          modals: {},
          themeSwitch: {},
          linksCheck: {},
          mobileNav: {}
        };

        // 1. Check sections presence
        ['calculator', 'pricing', 'faq'].forEach(id => {
          const el = document.getElementById(id);
          audit.sections[id] = {
            present: !!el,
            height: el ? el.offsetHeight : 0,
            y: el ? el.getBoundingClientRect().top : 0
          };
          if (!el) audit.errors.push('Section #' + id + ' missing in DOM');
        });

        // 2. Calculator Realtime Test
        const slider = document.getElementById('gmv-slider');
        const legacyTotal = document.getElementById('legacy-annual-total');
        const savingsAnnual = document.getElementById('savings-annual-display');
        const sliderDisplay = document.getElementById('slider-val-display');

        if (slider && legacyTotal && savingsAnnual) {
          const valBefore = slider.value;
          const legacyBefore = legacyTotal.textContent;
          const savingsBefore = savingsAnnual.textContent;

          // Change slider value to 2500000
          slider.value = 2500000;
          slider.dispatchEvent(new Event('input', { bubbles: true }));

          const legacyAfter = legacyTotal.textContent;
          const savingsAfter = savingsAnnual.textContent;

          audit.calculator = {
            working: legacyBefore !== legacyAfter || savingsBefore !== savingsAfter,
            sliderBefore: valBefore,
            sliderAfter: slider.value,
            legacyBefore,
            legacyAfter,
            savingsBefore,
            savingsAfter,
            sliderDisplay: sliderDisplay ? sliderDisplay.textContent : 'none'
          };

          // Test competitor switches (shopify, amazon, woocommerce)
          const amazonBtn = document.getElementById('btn-bench-amazon');
          if (amazonBtn) {
            amazonBtn.click();
            audit.calculator.amazonSwitchResult = legacyTotal.textContent;
          }
          // Reset slider back
          slider.value = valBefore;
          slider.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          audit.errors.push('Calculator elements missing: slider=' + !!slider + ', legacyTotal=' + !!legacyTotal + ', savings=' + !!savingsAnnual);
        }

        // 3. Pricing Billing Cycle Toggle Test
        const billingBtn = document.getElementById('billing-toggle-btn');
        const proPrice = document.getElementById('price-pro-display');
        const entPrice = document.getElementById('price-ent-display');
        if (billingBtn && proPrice) {
          const proBefore = proPrice.textContent;
          billingBtn.click();
          const proAfter = proPrice.textContent;
          audit.pricingToggle = {
            toggleWorking: proBefore !== proAfter,
            proMonthly: proBefore,
            proAnnual: proAfter
          };
          // Reset toggle back
          billingBtn.click();
        } else {
          audit.errors.push('Pricing toggle elements missing');
        }

        // 4. FAQ Accordion Test
        const faqAns0 = document.getElementById('faq-ans-0');
        const faqIcon0 = document.getElementById('faq-icon-0');
        if (faqAns0 && window.toggleFaq) {
          const heightBefore = faqAns0.offsetHeight;
          const displayBefore = window.getComputedStyle(faqAns0).display;
          window.toggleFaq(0);
          const heightAfter = faqAns0.offsetHeight;
          const displayAfter = window.getComputedStyle(faqAns0).display;
          audit.faqToggle = {
            toggleWorking: heightBefore !== heightAfter || displayBefore !== displayAfter,
            displayBefore,
            displayAfter,
            heightBefore,
            heightAfter
          };
          // Toggle back
          window.toggleFaq(0);
        } else {
          audit.errors.push('FAQ toggle elements or window.toggleFaq missing');
        }

        // 5. Modals check
        const authModal = document.getElementById('auth-modal');
        const regionModal = document.getElementById('region-modal');
        audit.modals = {
          authModalPresent: !!authModal,
          regionModalPresent: !!regionModal
        };

        // Test opening auth modal
        if (window.toggleAuthModal) {
          window.toggleAuthModal('seller');
          audit.modals.authModalOpens = authModal && !authModal.classList.contains('hidden');
          window.toggleAuthModal('seller'); // close
        }

        // 6. Mobile Nav Toggle Test
        const mobileDrawer = document.getElementById('mobile-nav-drawer');
        if (window.toggleMobileNav && mobileDrawer) {
          window.toggleMobileNav();
          audit.mobileNav.drawerOpens = !mobileDrawer.classList.contains('hidden');
          window.toggleMobileNav(); // close
        } else {
          audit.warnings.push('Mobile nav drawer or toggle missing');
        }

        // 7. Light mode check for contrast issues
        if (window.toggleDarkMode) {
          window.toggleDarkMode();
          const isLight = !document.documentElement.classList.contains('dark');
          const bodyBg = window.getComputedStyle(document.body).backgroundColor;
          const headingColor = window.getComputedStyle(document.querySelector('h1, h2')).color;
          audit.themeSwitch = {
            switchedToLight: isLight,
            bodyBg,
            headingColor
          };
          window.toggleDarkMode(); // back to dark
        }

        // 8. Broken links or images
        const brokenImgs = [];
        document.querySelectorAll('img').forEach(img => {
          if (!img.naturalWidth && img.complete) {
            brokenImgs.push(img.src);
          }
        });
        audit.linksCheck.brokenImages = brokenImgs;

        return audit;
      })()`,
      returnByValue: true
    });

    console.log('\n--- DEEP INSPECTION RESULTS ---');
    console.log(JSON.stringify(results.result.value, null, 2));

    ws.close();
  } finally {
    chrome.kill();
  }
}

deepInspect().catch(err => {
  console.error('Inspection failed:', err);
  process.exit(1);
});

