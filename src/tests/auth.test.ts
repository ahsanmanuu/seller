import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "http";
import os from "os";
import path from "path";

process.env.NODE_ENV = "test";
process.env.AUTH_DEV_BYPASS = "false";
process.env.SUPABASE_URL = "";
process.env.SUPABASE_ANON_KEY = "";
process.env.SUPABASE_SERVICE_ROLE_KEY = "";
process.env.RATE_LIMIT_ENABLED = "false";
process.env.PUBLIC_CACHE_ENABLED = "false";
process.env.SKIP_PRODUCTION_CONFIG_CHECK = "true";
process.env.SELLERHUB_DATA_DIR = path.join(os.tmpdir(), `sellerhub-auth-${process.pid}-${Date.now()}`);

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

test("builder APIs reject anonymous access", async () => {
  const response = await fetch(`${baseUrl}/api/builder/project/store_artisan_01`);
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.code, "AUTH_REQUIRED");
});

test("builder sync rejects forged bearer tokens", async () => {
  const response = await fetch(`${baseUrl}/api/builder/project/store_artisan_01/sync`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer forged-token",
    },
    body: JSON.stringify({ clientId: "attacker", baseVersion: 0, mutations: [] }),
  });
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.code, "AUTH_REQUIRED");
});

test("theme mutations reject anonymous access", async () => {
  const response = await fetch(`${baseUrl}/api/themes/store/store_artisan_01/apply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ themeId: "royal-jaipur" }),
  });
  assert.equal(response.status, 401);
});

test("public theme catalog remains public", async () => {
  const response = await fetch(`${baseUrl}/api/themes`);
  assert.equal(response.status, 200);
});
