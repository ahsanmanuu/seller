import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { config, isMockConfiguredSecret } from "../config/env.js";

export type WebhookProvider = "whatsapp" | "meta_ads" | "razorpay" | "shopify" | "shiprocket" | "linkedin" | "custom";

interface VerifyOptions {
  enforce?: boolean;
  secret?: string;
}

export interface SignatureResult {
  valid: boolean;
  skipped: boolean;
  reason?: string;
}

const SIGNATURE_HEADERS: Record<Exclude<WebhookProvider, "custom">, string[]> = {
  whatsapp: ["x-hub-signature-256", "x-hub-signature"],
  meta_ads: ["x-hub-signature-256", "x-hub-signature"],
  razorpay: ["x-razorpay-signature"],
  shopify: ["x-shopify-hmac-sha256"],
  shiprocket: ["x-shiprocket-signature", "x-webhook-signature"],
  linkedin: ["x-linkedin-signature", "x-webhook-signature"],
};

export function getWebhookSecret(provider: WebhookProvider): string {
  switch (provider) {
    case "whatsapp":
    case "meta_ads":
      return config.security.webhooks.metaAppSecret;
    case "razorpay":
      return config.security.webhooks.razorpaySecret;
    case "shopify":
      return config.security.webhooks.shopifySecret;
    case "shiprocket":
      return config.security.webhooks.shiprocketSecret;
    case "linkedin":
      return config.security.webhooks.linkedinSecret;
    default:
      return config.security.webhooks.shiprocketSecret;
  }
}

export function captureRawBody(_req: Request, _res: Response, buffer: Buffer): void {
  if (buffer?.length) {
    (_req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
  }
}

export function getRawBody(req: Request): Buffer | null {
  const raw = (req as Request & { rawBody?: Buffer }).rawBody;
  if (raw?.length) return raw;
  if (req.body === undefined) return null;
  try {
    return Buffer.from(JSON.stringify(req.body));
  } catch {
    return null;
  }
}

export function signWebhookPayload(secret: string, rawBody: Buffer | string, encoding: "hex" | "base64" = "hex"): string {
  return crypto.createHmac("sha256", secret).update(rawBody).digest(encoding);
}

function timingSafeHexEqual(expectedHex: string, providedHex: string): boolean {
  try {
    const expected = Buffer.from(expectedHex, "hex");
    const provided = Buffer.from(providedHex, "hex");
    if (expected.length === 0 || expected.length !== provided.length) return false;
    return crypto.timingSafeEqual(expected, provided);
  } catch {
    return false;
  }
}

function timingSafeBase64Equal(expectedB64: string, providedB64: string): boolean {
  try {
    const expected = Buffer.from(expectedB64, "base64");
    const provided = Buffer.from(providedB64, "base64");
    if (expected.length === 0 || expected.length !== provided.length) return false;
    return crypto.timingSafeEqual(expected, provided);
  } catch {
    return false;
  }
}

function headerValue(req: Request, names: string[]): { name: string; value: string } | null {
  for (const name of names) {
    const raw = req.headers[name];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value) return { name, value: String(value).trim() };
  }
  return null;
}

export function verifyWebhookRequest(
  provider: WebhookProvider,
  req: Request,
  options: VerifyOptions = {}
): SignatureResult {
  const enforce = options.enforce ?? config.security.webhooks.enforce;
  const secret = options.secret ?? getWebhookSecret(provider);
  const provided = headerValue(
    req,
    provider === "custom" ? ["x-webhook-signature", "x-hub-signature-256"] : SIGNATURE_HEADERS[provider]
  );

  if (!secret || isMockConfiguredSecret(secret)) {
    if (enforce) {
      return { valid: false, skipped: false, reason: `Webhook secret for ${provider} is not configured` };
    }
    return { valid: true, skipped: true, reason: `Webhook secret for ${provider} is not configured (dev mode)` };
  }

  if (!provided) {
    if (enforce) {
      return { valid: false, skipped: false, reason: "Missing webhook signature header" };
    }
    return { valid: true, skipped: true, reason: "Missing webhook signature header (dev mode)" };
  }

  const rawBody = getRawBody(req);
  if (!rawBody) {
    return { valid: false, skipped: false, reason: "Raw request body unavailable for signature verification" };
  }

  const expectedHex = signWebhookPayload(secret, rawBody, "hex");
  const expectedB64 = signWebhookPayload(secret, rawBody, "base64");
  const value = provided.value;

  let valid = false;
  if (provider === "shopify") {
    valid = timingSafeBase64Equal(expectedB64, value);
  } else if (provider === "razorpay") {
    valid = timingSafeHexEqual(expectedHex, value);
  } else if (provider === "whatsapp" || provider === "meta_ads") {
    if (provided.name === "x-hub-signature-256") {
      valid = timingSafeHexEqual(expectedHex, value.replace(/^sha256=/i, ""));
    } else {
      const expectedSha1 = crypto.createHmac("sha1", secret).update(rawBody).digest("hex");
      valid = timingSafeHexEqual(expectedSha1, value.replace(/^sha1=/i, ""));
    }
  } else {
    const normalized = value.replace(/^(sha256=|v1=)/i, "");
    valid = timingSafeHexEqual(expectedHex, normalized) || timingSafeBase64Equal(expectedB64, normalized);
  }

  return valid
    ? { valid: true, skipped: false }
    : { valid: false, skipped: false, reason: "Invalid webhook signature" };
}

export function webhookSignatureMiddleware(provider: WebhookProvider) {
  return function verifySignature(req: Request, res: Response, next: NextFunction): void {
    const result = verifyWebhookRequest(provider, req);
    if (!result.valid) {
      res.status(401).json({
        success: false,
        error: "Webhook signature verification failed",
        code: "INVALID_WEBHOOK_SIGNATURE",
        reason: result.reason,
      });
      return;
    }
    if (result.skipped && !config.isTest) {
      console.warn(`[WebhookSecurity] Unsigned ${provider} webhook accepted: ${result.reason}`);
    }
    next();
  };
}

export function verifyWhatsAppChallenge(req: Request, res: Response): void {
  const mode = String(req.query["hub.mode"] || "");
  const token = String(req.query["hub.verify_token"] || "");
  const challenge = String(req.query["hub.challenge"] || "");
  if (mode !== "subscribe") {
    res.status(400).json({ error: "Unsupported WhatsApp verification mode" });
    return;
  }
  if (!config.whatsapp.verifyToken || token !== config.whatsapp.verifyToken) {
    res.status(403).json({ error: "Invalid WhatsApp verify token" });
    return;
  }
  res.status(200).type("text/plain").send(challenge);
}
