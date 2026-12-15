import helmet from "helmet";
import cors from "cors";
import type { CorsOptions } from "cors";
import { config } from "../config/env.js";

function allowedOrigins(): string[] {
  const origins = new Set(config.app.corsOrigins);
  try {
    origins.add(new URL(config.app.baseUrl).origin);
  } catch {
    // ignore invalid APP_BASE_URL; production config check requires it separately
  }
  return Array.from(origins);
}

export function buildCorsOptions(): CorsOptions {
  if (!config.isProduction) {
    return {
      origin: true,
      credentials: true,
      methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id", "X-Store-Id", "X-Tenant-Id"],
      exposedHeaders: ["X-Request-Id", "X-Total-Count", "X-Page", "X-Page-Size", "RateLimit", "Retry-After"],
      maxAge: 600,
    };
  }

  const origins = allowedOrigins();
  return {
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      return callback(null, origins.includes(origin));
    },
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id", "X-Store-Id", "X-Tenant-Id"],
    exposedHeaders: ["X-Request-Id", "X-Total-Count", "X-Page", "X-Page-Size", "RateLimit", "Retry-After"],
    maxAge: 600,
  };
}

export const corsMiddleware = cors(buildCorsOptions());

export const securityHeadersMiddleware = helmet({
  contentSecurityPolicy: config.security.csp.enabled
    ? {
        reportOnly: config.security.csp.reportOnly,
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          objectSrc: ["'none'"],
          scriptSrc: [
            "'self'",
            "'unsafe-inline'",
            "https://cdn.tailwindcss.com",
            "https://checkout.razorpay.com",
            "https://api.razorpay.com",
          ],
          scriptSrcAttr: ["'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
          imgSrc: ["'self'", "data:", "blob:", "https:"],
          mediaSrc: ["'self'", "blob:", "https:"],
          connectSrc: ["'self'", "https:", "wss:"],
          frameSrc: [
            "'self'",
            "https://checkout.razorpay.com",
            "https://api.razorpay.com",
            "https://www.google.com",
            "https://maps.google.com",
            "https://www.youtube.com",
          ],
          frameAncestors: ["'self'"],
          formAction: ["'self'", "https://checkout.razorpay.com"],
          workerSrc: ["'self'", "blob:"],
          manifestSrc: ["'self'"],
          ...(config.isProduction ? { upgradeInsecureRequests: [] } : { upgradeInsecureRequests: null }),
          ...(config.security.csp.reportUri ? { reportUri: [config.security.csp.reportUri] } : {}),
        },
      }
    : false,
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  crossOriginResourcePolicy: { policy: "cross-origin" },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  strictTransportSecurity: config.isProduction
    ? { maxAge: 31_536_000, includeSubDomains: true, preload: true }
    : false,
  xPoweredBy: false,
  xFrameOptions: { action: "sameorigin" },
  xContentTypeOptions: true,
  xDnsPrefetchControl: { allow: false },
  xPermittedCrossDomainPolicies: { permittedPolicies: "none" },
});

export function securityHeadersForUploads(req: any, res: any, next: any): void {
  res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox");
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
}
