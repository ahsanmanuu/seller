import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "../config/env.js";
import { cacheService } from "../services/cacheService.js";

interface CacheOptions {
  ttlMs?: number;
  tag?: string;
  keyPrefix?: string;
}

function cacheKey(req: Request, prefix: string): string {
  const raw = `${req.method}:${prefix}:${req.originalUrl}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function responseCache(options: CacheOptions = {}) {
  const ttlMs = options.ttlMs ?? config.security.cache.ttlMs;
  const tag = options.tag ?? "public";
  const prefix = options.keyPrefix ?? "public";

  return function cacheMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (!config.security.cache.enabled || req.method !== "GET") {
      next();
      return;
    }
    if (req.headers.authorization || req.headers.cookie) {
      next();
      return;
    }

    const key = cacheKey(req, prefix);
    const cached = cacheService.get<{ body: unknown; status: number }>(key);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      res.setHeader("Cache-Control", `public, max-age=${Math.floor(ttlMs / 1000)}`);
      res.status(cached.status).json(cached.body);
      return;
    }

    res.setHeader("X-Cache", "MISS");
    const originalJson = res.json.bind(res);
    res.json = function jsonWithCache(body: unknown) {
      if (res.statusCode === 200) {
        cacheService.set(key, { body, status: res.statusCode }, ttlMs, [tag]);
        res.setHeader("Cache-Control", `public, max-age=${Math.floor(ttlMs / 1000)}`);
      }
      return originalJson(body);
    } as Response["json"];

    next();
  };
}

export function invalidatePublicCacheOnWrite(req: Request, res: Response, next: NextFunction): void {
  if (!config.security.cache.enabled || ["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }
  res.on("finish", () => {
    if (res.statusCode < 400) {
      cacheService.clear();
    }
  });
  next();
}
