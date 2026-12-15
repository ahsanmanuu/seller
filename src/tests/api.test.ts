import "./setupTestEnv.js";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "http";
import { createApp } from "../server.js";

let server: Server;
let baseUrl = "";

before(async () => {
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

test("health endpoint exposes security headers and request id", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, "UP");
  assert.ok(response.headers.get("x-request-id"));
  assert.ok(response.headers.get("content-security-policy"));
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("public storefront page injects the cookie consent script", async () => {
  const response = await fetch(`${baseUrl}/store/artisancrafts`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(html.includes("cookie-consent.js"));
  assert.ok(html.includes("</html>"));
});

test("public storefront payload excludes merchant-private settings", async () => {
  const response = await fetch(`${baseUrl}/api/store/artisancrafts`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.store.id, "store_artisan_01");
  assert.equal(body.store.owner, undefined);
  assert.equal(body.store.address, undefined);
  assert.equal(body.store.kyc, undefined);
  assert.equal(body.store.settings?.finance, undefined);
  assert.equal(body.store.settings?.security, undefined);
  assert.ok(body.store.settings?.invoice?.gstin);
});

test("customer order lookup requires a contact identifier", async () => {
  const response = await fetch(`${baseUrl}/api/customer/order/ord_does_not_exist`);
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.code, "CONTACT_REQUIRED");

  const mismatch = await fetch(
    `${baseUrl}/api/customer/order/ord_does_not_exist?email=nobody%40example.com`
  );
  assert.equal(mismatch.status, 404);
});

test("private upload directories are never served statically", async () => {
  const response = await fetch(`${baseUrl}/uploads/slips/secret.png`);
  assert.equal(response.status, 404);
});

test("compliance consent, export and deletion flow works end to end", async () => {
  const email = "ananya.deshmukh@craftindia.in";
  const storeId = "store_artisan_01";

  const consent = await fetch(`${baseUrl}/api/compliance/consent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId,
      email,
      marketingConsent: true,
      analyticsConsent: true,
      necessaryConsent: true,
      source: "api_test",
      policyVersion: "2026-11",
    }),
  });
  assert.equal(consent.status, 201);
  const consentBody = await consent.json();
  assert.equal(consentBody.success, true);

  const fetched = await fetch(
    `${baseUrl}/api/compliance/consent?storeId=${encodeURIComponent(storeId)}&email=${encodeURIComponent(email)}`
  );
  assert.equal(fetched.status, 200);
  const fetchedBody = await fetched.json();
  assert.equal(fetchedBody.consent.marketingConsent, true);

  const exportRequest = await fetch(`${baseUrl}/api/compliance/export`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId, email }),
  });
  assert.equal(exportRequest.status, 202);
  const exportBody = await exportRequest.json();
  assert.ok(exportBody.token);

  const download = await fetch(`${baseUrl}/api/compliance/export/${exportBody.token}`);
  assert.equal(download.status, 200);
  assert.match(download.headers.get("content-disposition") || "", /attachment/);
  const exported = await download.json();
  assert.ok(exported.storeId === storeId || exported.generatedAt);

  const deletionRequest = await fetch(`${baseUrl}/api/compliance/delete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId, email, reason: "API test", confirm: true }),
  });
  assert.equal(deletionRequest.status, 202);
  const deletionBody = await deletionRequest.json();
  assert.ok(deletionBody.token);

  const confirm = await fetch(`${baseUrl}/api/compliance/delete/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: deletionBody.token }),
  });
  assert.equal(confirm.status, 200);
  const confirmBody = await confirm.json();
  assert.equal(confirmBody.success, true);

  const replay = await fetch(`${baseUrl}/api/compliance/delete/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: deletionBody.token }),
  });
  assert.equal(replay.status, 410);
});

test("offline builder sync applies settings and records history", async () => {
  const storeId = "store_artisan_01";
  const sync = await fetch(`${baseUrl}/api/builder/project/${storeId}/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientId: "test-client",
      baseVersion: 0,
      mutations: [
        {
          id: "mut_settings_1",
          entity: "settings",
          action: "update",
          baseVersion: 0,
          clientId: "test-client",
          payload: { announcement: "Hardening test" },
        },
      ],
    }),
  });
  assert.equal(sync.status, 200);
  const syncBody = await sync.json();
  assert.equal(syncBody.applied, 1);

  const replay = await fetch(`${baseUrl}/api/builder/project/${storeId}/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientId: "test-client",
      baseVersion: 0,
      mutations: [
        {
          id: "mut_settings_1",
          entity: "settings",
          action: "update",
          baseVersion: 0,
          clientId: "test-client",
          payload: { announcement: "Hardening test" },
        },
      ],
    }),
  });
  const replayBody = await replay.json();
  assert.equal(replayBody.results[0].status, "duplicate");

  const history = await fetch(`${baseUrl}/api/builder/project/${storeId}/sync-history`);
  assert.equal(history.status, 200);
  const historyBody = await history.json();
  assert.ok(historyBody.history.length >= 1);
});

test("admin observability endpoints expose operational telemetry", async () => {
  const response = await fetch(`${baseUrl}/api/admin/observability`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.ok(body.alerts);
  assert.ok(body.errors);
  assert.ok(body.cache);
});

test("webhook endpoint verifies idempotency and replays safely", async () => {
  const payload = {
    event: "payment.captured",
    event_id: "evt_api_test_1",
    payload: { payment: { entity: { id: "pay_api_test", status: "captured", notes: { storeId: "store_artisan_01" } } } },
  };
  const first = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  assert.equal(first.status, 200);
  const firstBody = await first.json();
  assert.equal(firstBody.alreadyProcessed, false);

  const second = await fetch(`${baseUrl}/api/webhooks/razorpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const secondBody = await second.json();
  assert.equal(secondBody.alreadyProcessed, true);
});
