const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const artifactDir = 'C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function captureProofSuite() {
  console.log('Spawning Chrome for landing page proof suite on port 9270...');
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9270',
    '--hide-scrollbars',
    '--window-size=1440,1100',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(3500);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9270/json', res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => resolve(JSON.parse(raw)));
      }).on('error', reject);
    });

    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('127.0.0.1:3000'));
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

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
    await delay(1500);

    // 1. Header & Hero (Desktop 1440px)
    console.log('1. Capturing verified_landing_header_and_hero.png...');
    const shot1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_header_and_hero.png'), Buffer.from(shot1.data, 'base64'));

    // 2. 12 Autonomous Agents Section
    console.log('2. Capturing verified_landing_agents_section.png...');
    await send('Runtime.evaluate', {
      expression: `document.getElementById('agents')?.scrollIntoView({ behavior: 'instant', block: 'start' });`
    });
    await delay(600);
    const shot2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_agents_section.png'), Buffer.from(shot2.data, 'base64'));

    // 3. Themes Showcase with Explore 20 Free Themes CTA
    console.log('3. Capturing verified_landing_themes_showcase.png...');
    await send('Runtime.evaluate', {
      expression: `document.getElementById('themes')?.scrollIntoView({ behavior: 'instant', block: 'start' });`
    });
    await delay(600);
    const shot3 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_themes_showcase.png'), Buffer.from(shot3.data, 'base64'));

    // 4. Fee Savings Calculator
    console.log('4. Capturing verified_landing_calculator.png...');
    await send('Runtime.evaluate', {
      expression: `document.getElementById('calculator')?.scrollIntoView({ behavior: 'instant', block: 'start' });`
    });
    await delay(600);
    const shot4 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_calculator.png'), Buffer.from(shot4.data, 'base64'));

    // 5. Pricing Plans (Synchronized with active region)
    console.log('5. Capturing verified_landing_pricing.png...');
    await send('Runtime.evaluate', {
      expression: `document.getElementById('pricing')?.scrollIntoView({ behavior: 'instant', block: 'start' });`
    });
    await delay(600);
    const shot5 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_pricing.png'), Buffer.from(shot5.data, 'base64'));

    // 6. FAQ Accordion (with FAQ #0 opened smoothly)
    console.log('6. Capturing verified_landing_faq_opened.png...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.toggleFaq(0);
        document.getElementById('faq')?.scrollIntoView({ behavior: 'instant', block: 'start' });
      })()`
    });
    await delay(600);
    const shot6 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_faq_opened.png'), Buffer.from(shot6.data, 'base64'));

    // 7. Trust & Governance Footer
    console.log('7. Capturing verified_landing_footer.png...');
    await send('Runtime.evaluate', {
      expression: `document.querySelector('footer')?.scrollIntoView({ behavior: 'instant', block: 'start' });`
    });
    await delay(600);
    const shot7 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_footer.png'), Buffer.from(shot7.data, 'base64'));

    // 8. Light Mode View
    console.log('8. Capturing verified_landing_light_mode.png...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.toggleDarkMode();
        window.scrollTo({ top: 0, behavior: 'instant' });
      })()`
    });
    await delay(700);
    const shot8 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_light_mode.png'), Buffer.from(shot8.data, 'base64'));

    // Restore dark mode
    await send('Runtime.evaluate', {
      expression: `window.toggleDarkMode();`
    });
    await delay(300);

    // 9. Mobile View (390x844) with opened drawer
    console.log('9. Capturing verified_landing_mobile_drawer.png...');
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true
    });
    await send('Runtime.evaluate', {
      expression: `(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        if (window.toggleMobileNav) window.toggleMobileNav();
      })()`
    });
    await delay(700);
    const shot9 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'verified_landing_mobile_drawer.png'), Buffer.from(shot9.data, 'base64'));

    ws.close();
    console.log('All 9 proof screenshots captured successfully!');
  } finally {
    chrome.kill();
  }
}

captureProofSuite().catch(console.error);

