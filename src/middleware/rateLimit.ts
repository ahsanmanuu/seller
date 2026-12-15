import { rateLimit } from "express-rate-limit";
import type { Request, Response } from "express";
import { config } from "../config/env.js";

function shouldSkip(): boolean {
  return !config.security.rateLimit.enabled;
}

function handler(req: Request, res: Response): void {
  const retryAfter = res.getHeader("Retry-After");
  res.status(429).json({
    success: false,
    error: "Too many requests. Please slow down and retry shortly.",
    code: "RATE_LIMITED",
    retryAfterSeconds: retryAfter ? Number(retryAfter) : Math.ceil(config.security.rateLimit.windowMs / 1000),
    requestId: (req as Request & { id?: string }).id,
  });
}

function buildLimiter(limit: number, windowMs = config.security.rateLimit.windowMs) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: shouldSkip,
    handler,
  });
}

export const publicApiLimiter = buildLimiter(config.security.rateLimit.publicMax);
export const sellerApiLimiter = buildLimiter(config.security.rateLimit.sellerMax);
export const authLimiter = buildLimiter(config.security.rateLimit.authMax, 15 * 60_000);
export const webhookLimiter = buildLimiter(config.security.rateLimit.webhookMax);
export const strictWriteLimiter = buildLimiter(Math.max(10, Math.floor(config.security.rateLimit.publicMax / 3)));
