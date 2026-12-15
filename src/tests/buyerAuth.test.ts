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
process.env.SELLERHUB_DATA_DIR = path.join(os.tmpdir(), `sellerhub-buyer-auth-${process.pid}-${Date.now()}`);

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

function sessionCookie(response: Response): string {
  const cookies = response.headers.getSetCookie();
  const cookie = cookies.find((value) => value.startsWith("sellerhub_buyer_session="));
  assert.ok(cookie, "expected a buyer session cookie");
  return cookie.split(";")[0];
}

async function register(email: string, addressLine1: string): Promise<Response> {
  return fetch(`${baseUrl}/api/buyer/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: email.split("@")[0],
      email,
      phone: "+919876543210",
      password: "BuyerPass123!",
      address: {
        addressLine1,
        city: "Jaipur",
        state: "Rajasthan",
        pincode: "302003",
      },
    }),
  });
}

async function login(email: string, password: string): Promise<Response> {
  return fetch(`${baseUrl}/api/buyer/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

test("buyer account endpoints reject anonymous access", async () => {
  const response = await fetch(`${baseUrl}/api/buyer/addresses`);
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.code, "BUYER_AUTH_REQUIRED");
});

test("public customer rating endpoint requires a buyer session", async () => {
  const response = await fetch(`${baseUrl}/api/stores/store_artisan_01/feedback/rate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ productQuality: 5 }),
  });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "BUYER_AUTH_REQUIRED");
});

test("buyer registration issues a signed HttpOnly session cookie", async () => {
  const response = await register("buyer.one@example.com", "1 Auth Test Marg");
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.buyer.email, "buyer.one@example.com");
  assert.match(body.token, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);

  const rawCookie = response.headers.getSetCookie().find((value) => value.startsWith("sellerhub_buyer_session="));
  assert.ok(rawCookie);
  assert.match(rawCookie, /HttpOnly/i);
  assert.match(rawCookie, /SameSite=Lax/i);
});

test("buyer login rejects unknown accounts and wrong passwords", async () => {
  const unknown = await login("unknown-buyer@example.com", "BuyerPass123!");
  assert.equal(unknown.status, 401);
  assert.equal((await unknown.json()).error.includes("No account found"), true);

  const wrongPassword = await login("buyer.one@example.com", "not-the-password");
  assert.equal(wrongPassword.status, 401);
  assert.equal((await wrongPassword.json()).error.includes("Invalid password"), true);
});

test("buyer login restores a signed session", async () => {
  const response = await login("buyer.one@example.com", "BuyerPass123!");
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.buyer.email, "buyer.one@example.com");
  assert.match(body.token, /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  sessionCookie(response);
});

test("buyer session scopes address book and portal data to the authenticated account", async () => {
  const response = await login("buyer.one@example.com", "BuyerPass123!");
  const cookie = sessionCookie(response);

  const addresses = await fetch(`${baseUrl}/api/buyer/addresses?email=someone-else@example.com`, {
    headers: { cookie },
  });
  assert.equal(addresses.status, 200);
  const addressBody = await addresses.json();
  assert.ok(addressBody.addresses.length > 0);
  for (const address of addressBody.addresses) {
    assert.equal(address.customerEmail, "buyer.one@example.com");
  }

  const portal = await fetch(`${baseUrl}/api/store/artisancrafts/customer/portal?email=someone-else@example.com`, {
    headers: { cookie },
  });
  assert.equal(portal.status, 200);
  const portalBody = await portal.json();
  assert.equal(portalBody.customer.email, "buyer.one@example.com");
  for (const address of portalBody.addresses) {
    assert.equal(address.customerEmail, "buyer.one@example.com");
  }
});

test("buyers cannot edit another buyer's address", async () => {
  const first = await login("buyer.one@example.com", "BuyerPass123!");
  const firstCookie = sessionCookie(first);
  const firstAddresses = await fetch(`${baseUrl}/api/buyer/addresses`, { headers: { cookie: firstCookie } });
  const firstAddress = (await firstAddresses.json()).addresses[0];
  assert.ok(firstAddress?.id);

  const second = await register("buyer.two@example.com", "2 Auth Test Marg");
  assert.equal(second.status, 201);
  const secondCookie = sessionCookie(second);

  const update = await fetch(`${baseUrl}/api/store/store_artisan_01/customer/address/${firstAddress.id}`, {
    method: "PUT",
    headers: { cookie: secondCookie, "content-type": "application/json" },
    body: JSON.stringify({ city: "Mumbai" }),
  });
  assert.equal(update.status, 404);
});

test("buyer logout clears the session cookie", async () => {
  const response = await login("buyer.one@example.com", "BuyerPass123!");
  const cookie = sessionCookie(response);
  const logout = await fetch(`${baseUrl}/api/buyer/auth/logout`, {
    method: "POST",
    headers: { cookie },
  });
  assert.equal(logout.status, 200);

  const cleared = logout.headers.getSetCookie().find((value) => value.startsWith("sellerhub_buyer_session="));
  assert.ok(cleared);
  assert.match(cleared, /Expires=Thu, 01 Jan 1970/i);
});
