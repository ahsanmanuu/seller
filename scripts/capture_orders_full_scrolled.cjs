const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');

async function run() {
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--remote-debugging-port=9258',
    '--headless=new',
    '--window-size=1500,1050',
    '--disable-gpu'
  ]);
  await new Promise(r => setTimeout(r, 1500));
  http.get('http://localhost:9258/json', res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', async () => {
      const tabs = JSON.parse(d);
      const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
      ws.onopen = () => {
        ws.send(JSON.stringify({ id: 1, method: 'Page.navigate', params: { url: 'http://localhost:3000/seller/orders' } }));
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 2,
            method: 'Runtime.evaluate',
            params: {
              expression: `
                const sel = document.getElementById("table-sort-select");
                if (sel) {
                  sel.value = "customer_asc";
                  sel.dispatchEvent(new Event("change"));
                  sel.scrollIntoView({ block: "center" });
                }
              `
            }
          }));
          setTimeout(() => {
            ws.send(JSON.stringify({ id: 3, method: 'Page.captureScreenshot', params: { format: 'png' } }));
          }, 800);
        }, 2500);
      };
      ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.id === 3) {
          fs.writeFileSync('C:\\Users\\MANUU\\.gemini\\antigravity\\brain\\97fe9019-4762-4f6f-be46-0a66234e8f87\\verified_orders_table_sort_scrolled.png', Buffer.from(m.result.data, 'base64'));
          console.log('Saved verified_orders_table_sort_scrolled.png successfully!');
          p.kill();
          process.exit(0);
        }
      };
    });
  });
}
run();

