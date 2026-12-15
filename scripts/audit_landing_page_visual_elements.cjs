const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function auditElements() {
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9252',
    '--window-size=1440,1200',
    'http://127.0.0.1:3000/'
  ]);

  try {
    await delay(3500);
    const targets = await new Promise((resolve, reject) => {
      http.get('http://127.0.0.1:9252/json', res => {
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

    await send('Runtime.enable');
    await delay(1000);

    const auditData = await send('Runtime.evaluate', {
      expression: `(() => {
        const findings = [];

        // 1. Check FAQ answers closed state height & padding
        const faq0 = document.getElementById('faq-ans-0');
        if (faq0) {
          const style = window.getComputedStyle(faq0);
          findings.push({
            test: 'FAQ #0 Closed Geometry',
            maxHeight: style.maxHeight,
            offsetHeight: faq0.offsetHeight,
            paddingTop: style.paddingTop,
            marginTop: style.marginTop,
            borderTopWidth: style.borderTopWidth,
            borderTopColor: style.borderTopColor,
            hasBorderWhenClosed: style.borderTopWidth !== '0px' && style.borderTopStyle !== 'none'
          });
        }

        // 2. Check header nav item wrapping or overflowing
        const nav = document.querySelector('header nav');
        const headerCapsule = document.querySelector('.master-header-capsule');
        if (nav && headerCapsule) {
          findings.push({
            test: 'Header Capsule Dimensions',
            capsuleWidth: headerCapsule.offsetWidth,
            capsuleScrollWidth: headerCapsule.scrollWidth,
            hasHeaderOverflow: headerCapsule.scrollWidth > headerCapsule.offsetWidth,
            navWidth: nav.offsetWidth,
            navScrollWidth: nav.scrollWidth
          });
        }

        // 3. Check Section 2 (12 Agents) and Section 3 (Themes) IDs
        const sections = Array.from(document.querySelectorAll('section'));
        const sectionSummaries = sections.map((s, idx) => ({
          index: idx,
          id: s.id || '(no id)',
          heading: s.querySelector('h1, h2, h3')?.innerText?.slice(0, 40) || ''
        }));
        findings.push({
          test: 'Sections & IDs',
          sections: sectionSummaries
        });

        // 4. Check Light Mode Contrast for hardcoded white text
        // Toggle to light mode first
        document.documentElement.classList.remove('dark');
        const lightModeIssues = [];
        document.querySelectorAll('h1, h2, h3, h4, p, span, button, a').forEach(el => {
          if (!el.offsetParent) return; // invisible
          const style = window.getComputedStyle(el);
          const color = style.color;
          // Check if text is white (rgb(255, 255, 255)) on a light element
          if (color === 'rgb(255, 255, 255)' || color === 'rgba(255, 255, 255, 1)') {
            // Check background of el or parents
            let cur = el;
            let hasDarkBg = false;
            while (cur && cur !== document.body) {
              const bg = window.getComputedStyle(cur).backgroundColor;
              if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
                const rgb = bg.match(/\\d+/g);
                if (rgb && rgb.length >= 3) {
                  const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]);
                  if (luminance < 140) {
                    hasDarkBg = true;
                    break;
                  }
                }
              }
              cur = cur.parentElement;
            }
            if (!hasDarkBg) {
              lightModeIssues.push({
                text: el.innerText.slice(0, 30),
                tag: el.tagName,
                id: el.id,
                className: el.className ? String(el.className).slice(0, 50) : ''
              });
            }
          }
        });
        document.documentElement.classList.add('dark'); // restore dark mode

        findings.push({
          test: 'Light Mode White-on-White Text Candidates',
          count: lightModeIssues.length,
          issues: lightModeIssues.slice(0, 10)
        });

        // 5. Check Calculator Milestone buttons and layout
        const pills = Array.from(document.querySelectorAll('.milestone-pill'));
        findings.push({
          test: 'Calculator Milestone Pills',
          count: pills.length,
          labels: pills.map(p => p.innerText)
        });

        // 6. Check Themes section images
        const themeCards = Array.from(document.querySelectorAll('#themes .group, section:nth-of-type(4) .group'));
        findings.push({
          test: 'Theme Showcase Cards',
          count: themeCards.length
        });

        return findings;
      })()`,
      returnByValue: true
    });

    console.log('\n--- VISUAL AUDIT FINDINGS ---');
    console.log(JSON.stringify(auditData.result.value, null, 2));

    ws.close();
  } finally {
    chrome.kill();
  }
}

auditElements().catch(console.error);

