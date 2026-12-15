const http = require('http');

http.get('http://127.0.0.1:9222/json', (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    const tabs = JSON.parse(body);
    const pageTab = tabs.find(t => t.type === 'page' && t.url.includes('3000'));
    console.log('Active page tab:', pageTab?.url);
    if (!pageTab) {
      console.log('Available tabs:', tabs.map(t => ({ title: t.title, url: t.url, type: t.type })));
      return;
    }
    const ws = new WebSocket(pageTab.webSocketDebuggerUrl);
    ws.on('open', () => {
      ws.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression: `JSON.stringify({
            url: window.location.href,
            brand: document.getElementById('store-brand-name')?.innerText,
            heroTitle: document.getElementById('preview-hero-title')?.innerText,
            announcement: document.getElementById('announcement-text')?.innerText,
            nav: document.getElementById('storefront-theme-nav')?.innerText
          })`
        }
      }));
    });
    ws.on('message', (msg) => {
      const parsed = JSON.parse(msg);
      if (parsed.id === 1) {
        console.log('DOM Evaluation:', parsed.result?.result?.value);
        ws.close();
      }
    });
  });
}).on('error', err => console.log('CDP error:', err.message));

