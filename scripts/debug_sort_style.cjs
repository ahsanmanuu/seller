const http = require('http');

async function test() {
  const tabs = await new Promise((res, rej) => {
    http.get('http://localhost:9240/json', r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d)));
    }).on('error', rej);
  });
  const tab = tabs.find(t => t.type === 'page') || tabs[0];
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 1;
  const send = (m, p = {}) => new Promise((resolve, reject) => {
    const mid = id++;
    const handler = event => {
      const resp = JSON.parse(event.data);
      if (resp.id === mid) {
        ws.removeEventListener('message', handler);
        if (resp.error) reject(resp.error);
        else resolve(resp.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: mid, method: m, params: p }));
  });

  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const el = document.getElementById('table-sort-select');
      if (!el) return 'NOT FOUND';
      const cs = window.getComputedStyle(el);
      return {
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        color: cs.color,
        border: cs.border,
        outline: cs.outline,
        borderRadius: cs.borderRadius,
        padding: cs.padding,
        className: el.className
      };
    })()`,
    returnByValue: true
  });
  console.log('COMPUTED STYLE:', res.result.value);
  ws.close();
}
test().catch(console.error);
