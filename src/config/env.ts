import dotenv from "dotenv";
dotenv.config();

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";
const isTest = nodeEnv === "test";

function bool(value: string | undefined, fallback = false): boolean {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function int(value: string | undefined, fallback: number): number {
  const parsed = parseInt(value || "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function list(value: string | undefined): string[] {
  return (value || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function isMockSecret(value: string | undefined): boolean {
  if (!value) return true;
  const normalized = value.toLowerCase();
  return (
    normalized.startsWith("mock_") ||
    normalized.includes("demo_") ||
    normalized.includes("changeme") ||
    normalized.includes("sellerhub_verify_token")
  );
}

export const config = {
  port: int(process.env.PORT, 3000),
  nodeEnv,
  isProduction,
  isTest,
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  redisUrl: process.env.REDIS_URL || "",
  dataDir: process.env.SELLERHUB_DATA_DIR || "",

  app: {
    baseUrl: process.env.APP_BASE_URL || `http://localhost:${int(process.env.PORT, 3000)}`,
    corsOrigins: list(process.env.CORS_ORIGINS),
    trustProxy: bool(process.env.TRUST_PROXY, isProduction),
  },

  auth: {
    devBypass: bool(process.env.AUTH_DEV_BYPASS, !isProduction),
    sessionTtlSeconds: int(process.env.AUTH_SESSION_TTL_SECONDS, 3600),
    buyerSessionSecret:
      process.env.BUYER_SESSION_SECRET ||
      process.env.AUTH_SESSION_SECRET ||
      (isProduction ? "" : "dev_buyer_session_secret_change_me"),
    buyerSessionTtlSeconds: int(process.env.BUYER_SESSION_TTL_SECONDS, 60 * 60 * 24 * 7),
  },

  // Third-Party Free Tier API Credentials (Optional / Mockable)
  shiprocket: {
    email: process.env.SHIPROCKET_EMAIL || "seller@artisancrafts.in",
    password: process.env.SHIPROCKET_PASSWORD || "demo_pass",
    apiKey: process.env.SHIPROCKET_API_KEY || "mock_shiprocket_token",
    webhookSecret: process.env.SHIPROCKET_WEBHOOK_SECRET || "",
  },
  whatsapp: {
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "919876543210",
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN || "mock_whatsapp_token",
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || "sellerhub_verify_token_123",
  },
  meta: {
    appId: process.env.META_APP_ID || "mock_meta_app_id",
    appSecret: process.env.META_APP_SECRET || "mock_meta_secret",
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || "rzp_test_mock_123",
    keySecret: process.env.RAZORPAY_KEY_SECRET || "mock_secret_456",
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  },
  linkedin: {
    webhookSecret: process.env.LINKEDIN_WEBHOOK_SECRET || "",
  },
  shopify: {
    webhookSecret: process.env.SHOPIFY_WEBHOOK_SECRET || "",
  },
  email: {
    provider: process.env.EMAIL_PROVIDER || "resend", // resend or brevo
    apiKey: process.env.EMAIL_API_KEY || "mock_resend_api_key",
    from: process.env.EMAIL_FROM || "notifications@sellerhub.in",
  },
  sms: {
    provider: process.env.SMS_PROVIDER || "msg91", // msg91 or twilio
    apiKey: process.env.SMS_API_KEY || "mock_msg91_auth_key",
    senderId: process.env.SMS_SENDER_ID || "SLRHUB",
  },
  storage: {
    provider: process.env.STORAGE_PROVIDER || "cloudflare_r2",
    endpoint: process.env.STORAGE_ENDPOINT || "https://mock.r2.cloudflarestorage.com",
    bucket: process.env.STORAGE_BUCKET || "sellerhub-assets",
  },
  security: {
    webhooks: {
      metaAppSecret: process.env.META_APP_SECRET || "",
      razorpaySecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
      shopifySecret: process.env.SHOPIFY_WEBHOOK_SECRET || "",
      shiprocketSecret: process.env.SHIPROCKET_WEBHOOK_SECRET || "",
      linkedinSecret: process.env.LINKEDIN_WEBHOOK_SECRET || "",
      enforce: bool(process.env.ENFORCE_WEBHOOK_SIGNATURES, isProduction),
    },
    rateLimit: {
      enabled: bool(process.env.RATE_LIMIT_ENABLED, !isTest),
      windowMs: int(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
      publicMax: int(process.env.RATE_LIMIT_PUBLIC_MAX, 300),
      sellerMax: int(process.env.RATE_LIMIT_SELLER_MAX, 600),
      authMax: int(process.env.RATE_LIMIT_AUTH_MAX, 10),
      webhookMax: int(process.env.RATE_LIMIT_WEBHOOK_MAX, 120),
    },
    csp: {
      enabled: bool(process.env.CSP_ENABLED, true),
      reportOnly: bool(process.env.CSP_REPORT_ONLY, false),
      reportUri: process.env.CSP_REPORT_URI || "",
    },
    compliance: {
      hmacSecret: process.env.COMPLIANCE_HMAC_SECRET || "dev_compliance_hmac_secret_change_me",
      exportTokenTtlMinutes: int(process.env.COMPLIANCE_EXPORT_TTL_MINUTES, 30),
      dataRetentionDays: int(process.env.DATA_RETENTION_DAYS, 365),
    },
    admin: {
      token: process.env.ADMIN_API_TOKEN || "",
    },
    uploads: {
      maxBytes: int(process.env.UPLOAD_MAX_BYTES, 15 * 1024 * 1024),
      allowedMimeTypes: list(process.env.UPLOAD_ALLOWED_MIME_TYPES).length
        ? list(process.env.UPLOAD_ALLOWED_MIME_TYPES)
        : [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/avif",
            "video/mp4",
            "video/webm",
            "application/zip",
            "application/pdf",
          ],
    },
    cache: {
      enabled: bool(process.env.PUBLIC_CACHE_ENABLED, true),
      ttlMs: int(process.env.PUBLIC_CACHE_TTL_MS, 30_000),
    },
  },
};

export function getRequiredProductionSecrets(): string[] {
  const required: Array<[string, string | undefined]> = [
    ["META_APP_SECRET", config.security.webhooks.metaAppSecret],
    ["RAZORPAY_WEBHOOK_SECRET", config.security.webhooks.razorpaySecret],
    ["SHOPIFY_WEBHOOK_SECRET", config.security.webhooks.shopifySecret],
    ["SHIPROCKET_WEBHOOK_SECRET", config.security.webhooks.shiprocketSecret],
    ["COMPLIANCE_HMAC_SECRET", process.env.COMPLIANCE_HMAC_SECRET],
    ["BUYER_SESSION_SECRET", config.auth.buyerSessionSecret],
    ["ADMIN_API_TOKEN", config.security.admin.token],
  ];
  return required
    .filter(([, value]) => !value || isMockSecret(value))
    .map(([name]) => name);
}

export function assertProductionConfig(): void {
  if (!isProduction || bool(process.env.SKIP_PRODUCTION_CONFIG_CHECK, false)) return;
  const missing = getRequiredProductionSecrets();
  if (missing.length > 0) {
    throw new Error(
      `Refusing to start in production with missing or mock secrets: ${missing.join(", ")}. ` +
        "Set these environment variables before launch (see docs/LAUNCH_CHECKLIST.md)."
    );
  }
}

export function isMockConfiguredSecret(value: string | undefined): boolean {
  return isMockSecret(value);
}
