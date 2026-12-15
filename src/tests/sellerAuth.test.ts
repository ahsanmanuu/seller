import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "http";
import os from "os";
import path from "path";

process.env.NODE_ENV = "test";
process.env.AUTH_DEV_BYPASS = "true";
process.env.SUPABASE_URL = "";
process.env.SUPABASE_ANON_KEY = "";
process.env.SUPABASE_SERVICE_ROLE_KEY = "";
process.env.RATE_LIMIT_ENABLED = "false";
process.env.PUBLIC_CACHE_ENABLED = "false";
process.env.SKIP_PRODUCTION_CONFIG_CHECK = "true";
process.env.SELLERHUB_DATA_DIR = path.join(os.tmpdir(), `sellerhub-seller-auth-${process.pid}-${Date.now()}`);

let server: Server;
let baseUrl = "";

before(async () => {
  const { createApp } = await import("../server.js");
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server failed to bind");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("local dev auth can access protected seller context", async () => {
  const response = await fetch(`${baseUrl}/api/seller/context?storeId=store_artisan_01`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.storeId, "store_artisan_01");
});

test("local dev auth defaults to the configured store for routes without store context", async () => {
  const response = await fetch(`${baseUrl}/api/seller/orders/cancelled`);
  assert.equal(response.status, 200);
});

test("seller store listing is scoped to the resolved tenant", async () => {
  const response = await fetch(`${baseUrl}/api/seller/stores?storeId=store_artisan_01`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.count, 1);
  assert.equal(body.stores[0].id, "store_artisan_01");
});
