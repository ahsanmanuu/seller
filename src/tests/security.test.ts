import "./setupTestEnv.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  sanitizeHtml,
  sanitizeText,
  sanitizeUrl,
  sanitizePathSegment,
  sanitizeSiteDocument,
} from "../security/sanitize.js";
import { validateUploadInput, isPubliclySafeUploadPath } from "../security/storagePolicy.js";
import { signWebhookPayload, verifyWebhookRequest } from "../security/webhookSignature.js";
import { parsePagination, paginationMeta } from "../middleware/pagination.js";
import { cacheService } from "../services/cacheService.js";

const PNG_BYTES = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const JPEG_BYTES = Buffer.from("ffd8ffe000104a46494600010100000100010000", "hex");

test("sanitizeHtml removes scripts, handlers and javascript URLs", () => {
  const dirty = '<p onclick="steal()">Hello<script>alert(1)</script><a href="javascript:alert(1)">x</a></p>';
  const clean = sanitizeHtml(dirty);
  assert.ok(!clean.toLowerCase().includes("<script"));
  assert.ok(!clean.includes("onclick"));
  assert.ok(!clean.toLowerCase().includes("javascript:"));
  assert.ok(clean.includes("<p>"));
});

test("sanitizeUrl only allows safe schemes and relative paths", () => {
  assert.equal(sanitizeUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeUrl(" jAvAsCrIpT:alert(1)"), "");
  assert.equal(sanitizeUrl("data:text/html;base64,PHNjcmlwdD4="), "");
  assert.equal(sanitizeUrl("https://example.com/a.png"), "https://example.com/a.png");
  assert.equal(sanitizeUrl("/uploads/store/images/a.png"), "/uploads/store/images/a.png");
  assert.equal(sanitizeUrl("//evil.example/x"), "");
});

test("sanitizeText strips markup and control characters", () => {
  assert.equal(sanitizeText("  <b>Hello</b>   world\u0000 "), "Hello world");
});

test("path segments reject traversal", () => {
  assert.equal(sanitizePathSegment("../../etc/passwd"), "");
  assert.equal(sanitizePathSegment("store_artisan_01"), "store_artisan_01");
});

test("upload validation accepts real images and rejects svg, mismatch and traversal", () => {
  const good = validateUploadInput({
    filename: "photo.jpg",
    mimeType: "image/jpeg",
    size: JPEG_BYTES.length,
    storeId: "store_artisan_01",
    assetType: "images",
    buffer: JPEG_BYTES,
  });
  assert.equal(good.ok, true);
  assert.match(good.relativePath || "", /^store_artisan_01\/images\//);

  assert.equal(
    validateUploadInput({
      filename: "evil.svg",
      mimeType: "image/svg+xml",
      size: 200,
      storeId: "store_artisan_01",
      buffer: Buffer.from("<svg onload=alert(1)>"),
    }).ok,
    false
  );

  assert.equal(
    validateUploadInput({
      filename: "photo.png",
      mimeType: "image/jpeg",
      size: PNG_BYTES.length,
      storeId: "store_artisan_01",
      buffer: PNG_BYTES,
    }).ok,
    false
  );

  assert.equal(
    validateUploadInput({
      filename: "photo.jpg",
      mimeType: "image/jpeg",
      size: JPEG_BYTES.length,
      storeId: "../escape",
      buffer: JPEG_BYTES,
    }).ok,
    false
  );
});

test("upload serving policy blocks private directories and documents", () => {
  assert.equal(isPubliclySafeUploadPath("store_artisan_01/images/photo.png"), true);
  assert.equal(isPubliclySafeUploadPath("store_artisan_01/slips/slip.png"), false);
  assert.equal(isPubliclySafeUploadPath("store_artisan_01/invoices/invoice.pdf"), false);
  assert.equal(isPubliclySafeUploadPath("../secret.png"), false);
  assert.equal(isPubliclySafeUploadPath("store_artisan_01/images/evil.svg"), false);
});

test("sanitizeSiteDocument strips event handlers and unsafe URLs recursively", () => {
  const clean: any = sanitizeSiteDocument({
    pages: [
      {
        sections: [
          {
            props: {
              headline: "<script>alert(1)</script>Hello",
              image: "javascript:alert(1)",
              onclick: "alert(1)",
            },
          },
        ],
      },
    ],
  });
  assert.ok(!JSON.stringify(clean).toLowerCase().includes("javascript:"));
  assert.ok(!JSON.stringify(clean).includes("onclick"));
  assert.ok(!String(clean.pages[0].sections[0].props.headline).includes("<script"));
});

test("webhook HMAC verification is timing-safe and rejects tampering", () => {
  const secret = "unit_test_webhook_secret";
  const raw = Buffer.from(JSON.stringify({ event: "payment.captured", id: "pay_1" }));
  const signature = signWebhookPayload(secret, raw, "hex");

  const validReq = {
    headers: { "x-razorpay-signature": signature },
    rawBody: raw,
    body: { event: "payment.captured", id: "pay_1" },
  } as any;
  assert.equal(verifyWebhookRequest("razorpay", validReq, { enforce: true, secret }).valid, true);

  const tamperedReq = {
    headers: { "x-razorpay-signature": signature },
    rawBody: Buffer.from(JSON.stringify({ event: "payment.captured", id: "pay_2" })),
    body: {},
  } as any;
  assert.equal(verifyWebhookRequest("razorpay", tamperedReq, { enforce: true, secret }).valid, false);

  const shopifySignature = signWebhookPayload(secret, raw, "base64");
  const shopifyReq = {
    headers: { "x-shopify-hmac-sha256": shopifySignature },
    rawBody: raw,
    body: {},
  } as any;
  assert.equal(verifyWebhookRequest("shopify", shopifyReq, { enforce: true, secret }).valid, true);
});

test("pagination clamps page sizes and emits metadata", () => {
  const req = { query: { page: "2", limit: "9999" } } as any;
  const params = parsePagination(req);
  assert.equal(params.page, 2);
  assert.equal(params.pageSize, 200);
  const meta = paginationMeta(450, params);
  assert.equal(meta.totalPages, 3);
  assert.equal(meta.hasPrev, true);
  assert.equal(meta.hasNext, true);
});

test("cache service supports TTL get/set and clear", async () => {
  cacheService.set("unit-key", { ok: true }, 1000, ["unit"]);
  assert.deepEqual(cacheService.get("unit-key"), { ok: true });
  await new Promise((resolve) => setTimeout(resolve, 1100));
  assert.equal(cacheService.get("unit-key"), null);
  cacheService.set("unit-key-2", 1, 1000, ["unit"]);
  cacheService.clear();
  assert.equal(cacheService.get("unit-key-2"), null);
});
