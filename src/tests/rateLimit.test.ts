import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import os from "os";
import path from "path";
import type { Server } from "http";

process.env.NODE_ENV = "test";
process.env.RATE_LIMIT_ENABLED = "true";
process.env.RATE_LIMIT_PUBLIC_MAX = "2";
process.env.RATE_LIMIT_WINDOW_MS = "60000";
process.env.PUBLIC_CACHE_ENABLED = "false";
process.env.SKIP_PRODUCTION_CONFIG_CHECK = "true";
process.env.SELLERHUB_DATA_DIR = path.join(os.tmpdir(), `sellerhub-rate-limit-${process.pid}-${Date.now()}`);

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

test("public rate limiter rejects requests beyond the configured limit", async () => {
  const first = await fetch(`${baseUrl}/health`);
  assert.equal(first.status, 200);

  const second = await fetch(`${baseUrl}/health`);
  assert.equal(second.status, 200);

  const third = await fetch(`${baseUrl}/health`);
  assert.equal(third.status, 429);
  const body = await third.json();
  assert.equal(body.code, "RATE_LIMITED");
  assert.ok(third.headers.get("retry-after"));
});
