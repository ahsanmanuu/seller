import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "../config/env.js";
import { logger } from "../observability/logger.js";

function safeEqual(expected: string, provided: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function adminAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
  const configured = config.security.admin.token;
  if (!configured) {
    if (config.isProduction) {
      res.status(503).json({
        success: false,
        error: "Admin API is disabled until ADMIN_API_TOKEN is configured",
        code: "ADMIN_NOT_CONFIGURED",
      });
      return;
    }
    logger.warn("Admin API accessed without ADMIN_API_TOKEN in non-production", { path: req.originalUrl });
    next();
    return;
  }

  const headerToken = String(req.headers["x-admin-token"] || "").trim();
  const authHeader = String(req.headers.authorization || "").trim();
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  const provided = headerToken || bearerToken;

  if (!provided || !safeEqual(configured, provided)) {
    res.status(401).json({
      success: false,
      error: "Admin authentication required",
      code: "ADMIN_UNAUTHORIZED",
      requestId: (req as Request & { id?: string }).id,
    });
    return;
  }

  next();
}
