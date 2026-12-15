import { spawn } from 'child_process';
import http from 'http';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fetchUrl(url: string): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ statusCode: res.statusCode || 0, body }));
    });
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error('Request timeout'));
    });
  });
}

async function main() {
  console.log('🚀 Spawning Next.js dev server on port 3000...');
  const nextBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const child = spawn(nextBin, ['next', 'dev', '-p', '3000'], {
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', (d) => {
    process.stdout.write(`[next] ${d.toString()}`);
  });
  child.stderr.on('data', (d) => {
    process.stderr.write(`[next err] ${d.toString()}`);
  });

  let isReady = false;
  // Poll /api/health for up to 40 seconds
  for (let i = 0; i < 40; i++) {
    await sleep(1000);
    try {
      const res = await fetchUrl('http://127.0.0.1:3000/api/health');
      if (res.statusCode === 200) {
        console.log(`\n✅ Health check succeeded! Response: ${res.body}`);
        isReady = true;
        break;
      }
    } catch {
      // still starting
    }
  }

  if (!isReady) {
    child.kill();
    console.error('❌ Server failed to respond to /api/health in time.');
    process.exit(1);
  }

  const routes = [
    { path: '/api/health', check: (b: string) => b.includes('"status":"ok"') },
    { path: '/', check: (b: string) => b.includes('Store Builder') },
    { path: '/builder', check: (b: string) => b.includes('Build Store Studio') },
    { path: '/admin/inventory', check: (b: string) => b.includes('Inventory') },
    { path: '/admin/orders', check: (b: string) => b.includes('Order Management') },
    { path: '/admin/logistics', check: (b: string) => b.includes('Logistics') },
    { path: '/admin/store-settings', check: (b: string) => b.includes('Store Business Settings') },
    { path: '/preview/draft', check: (b: string) => b.includes('Live Storefront Sandbox Preview') },
  ];

  let allPassed = true;
  for (const r of routes) {
    try {
      const res = await fetchUrl(`http://127.0.0.1:3000${r.path}`);
      if (res.statusCode === 200 && r.check(res.body)) {
        console.log(`✅ Route ${r.path.padEnd(25)} -> HTTP 200 OK & Verified`);
      } else {
        console.error(`❌ Route ${r.path} failed with status ${res.statusCode}`);
        allPassed = false;
      }
    } catch (err: any) {
      console.error(`❌ Route ${r.path} failed: ${err.message}`);
      allPassed = false;
    }
  }

  console.log('\n🛑 Shutting down dev server process...');
  child.kill();
  // Ensure child process tree is dead on Windows
  if (child.pid) {
    try {
      process.kill(child.pid);
    } catch {}
  }

  if (allPassed) {
    console.log('🎉 ALL BASE ROUTES VERIFIED IN NEXT.JS DEV SERVER!');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

