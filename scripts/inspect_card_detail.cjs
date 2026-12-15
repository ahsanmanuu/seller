const { spawn } = require('child_process');
const http = require('http');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

async function inspectPage(url, viewport) {
  const chromeProc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    `--remote-debugging-port=9229`,
    '--hide-scrollbars',
    `--window-size=${viewport.width},${viewport.height}`,
    url
  ]);

  try {
    await wait(2500);
    const targets = await getJson('http://127.0.0.1:9229/json/list');
    const pageTarget = targets.find(t => t.url && t.url.includes('127.0.0.1:3000')) || targets.find(t => t.type === 'page');
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve);
      ws.addEventListener('error', reject);
    });

    let id = 1;
    function send(method, params = {}) {
      return new Promise(resolve => {
        const curId = id++;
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

    const report = await send('Runtime.evaluate', {
      expression: `(() => {
        const results = [];
        const cards = document.querySelectorAll('[id^="dir-card-"], [id^="store-card-"]');
        cards.forEach(card => {
          const cardRect = card.getBoundingClientRect();
          const cardInfo = {
            id: card.id,
            cardHeight: cardRect.height,
            cardWidth: cardRect.width,
            cardBottom: cardRect.bottom,
            cardScrollHeight: card.scrollHeight,
            cardClientHeight: card.clientHeight,
            overflowY: card.scrollHeight > card.clientHeight,
            overflowingChildren: []
          };

          card.querySelectorAll('*').forEach(el => {
            const r = el.getBoundingClientRect();
            // Check if child extends past bottom of card
            if (r.bottom > cardRect.bottom + 1) {
              cardInfo.overflowingChildren.push({
                type: 'BOTTOM_OVERFLOW',
                tag: el.tagName,
                cls: el.className.substring(0, 40),
                text: (el.innerText || '').substring(0, 30),
                childBottom: r.bottom,
                cardBottom: cardRect.bottom,
                diff: r.bottom - cardRect.bottom
              });
            }
            // Check if child extends past right of card
            if (r.right > cardRect.right + 1) {
              cardInfo.overflowingChildren.push({
                type: 'RIGHT_OVERFLOW',
                tag: el.tagName,
                cls: el.className.substring(0, 40),
                text: (el.innerText || '').substring(0, 30),
                childRight: r.right,
                cardRight: cardRect.right,
                diff: r.right - cardRect.right
              });
            }
            // Check internal scrollWidth
            if (el.scrollWidth > el.clientWidth + 1) {
              cardInfo.overflowingChildren.push({
                type: 'INTERNAL_SCROLL_OVERFLOW',
                tag: el.tagName,
                cls: el.className.substring(0, 40),
                text: (el.innerText || '').substring(0, 30),
                scrollWidth: el.scrollWidth,
                clientWidth: el.clientWidth,
                diff: el.scrollWidth - el.clientWidth
              });
            }
          });

          // Also check the scorecard matrix specifically
          const matrix = card.querySelector('.grid.grid-cols-2');
          if (matrix) {
            const matrixRect = matrix.getBoundingClientRect();
            cardInfo.matrix = {
              width: matrixRect.width,
              height: matrixRect.height,
              tiles: Array.from(matrix.children).map(tile => {
                const tr = tile.getBoundingClientRect();
                return {
                  text: (tile.innerText || '').replace(/\\n/g, ' '),
                  scrollWidth: tile.scrollWidth,
                  clientWidth: tile.clientWidth,
                  scrollHeight: tile.scrollHeight,
                  clientHeight: tile.clientHeight,
                  width: tr.width,
                  height: tr.height
                };
              })
            };
          }

          results.push(cardInfo);
        });
        return results;
      })()`,
      returnByValue: true
    });

    ws.close();
    chromeProc.kill();
    return report.result.value;
  } catch (err) {
    chromeProc.kill();
    throw err;
  }
}

async function main() {
  const vps = [
    { name: 'desktop 1440', width: 1440, height: 1100 },
    { name: 'laptop 1280', width: 1280, height: 1000 },
    { name: 'tablet 1024', width: 1024, height: 900 },
    { name: 'small-tablet 768', width: 768, height: 900 },
    { name: 'mobile 390', width: 390, height: 844 }
  ];

  for (const vp of vps) {
    console.log(`=== Testing viewport: ${vp.name} (${vp.width}x${vp.height}) ===`);
    const results = await inspectPage('http://127.0.0.1:3000/registered-stores', vp);
    if (!results || results.length === 0) {
      console.log('No cards found!');
      continue;
    }
    console.log(`Found ${results.length} cards.`);
    const overflowing = results.filter(c => c.overflowY || c.overflowingChildren.length > 0);
    if (overflowing.length === 0) {
      console.log('No overflows detected on this viewport.');
      // print kinetic card stats
      const kinetic = results.find(c => c.id.includes('kinetic'));
      if (kinetic) {
        console.log(`Kinetic card width: ${kinetic.cardWidth}px, height: ${kinetic.cardHeight}px`);
        if (kinetic.matrix) {
          console.log(`Matrix width: ${kinetic.matrix.width}px. Tile widths:`, kinetic.matrix.tiles.map(t => `${t.width}px (${t.text.substring(0, 25)})`));
        }
      }
    } else {
      console.log(`⚠️ Overflows detected on ${overflowing.length} cards:`);
      overflowing.forEach(c => {
        console.log(`Card ${c.id}: scrollH=${c.cardScrollHeight}, clientH=${c.cardClientHeight}`);
        c.overflowingChildren.forEach(child => console.log('  ->', child));
      });
    }
  }
}

main().catch(console.error);

