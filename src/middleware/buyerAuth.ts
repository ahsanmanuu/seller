import type { CookieOptions, NextFunction, Request, Response } from "express";
import { createHmac, timingSafeEqual } from "crypto";
import { config } from "../config/env.js";

export const BUYER_SESSION_COOKIE = "sellerhub_buyer_session";

export interface BuyerAuthContext {
  buyerId: string;
  email: string;
  token: string;
  expiresAt: number;
}

declare global {
  namespace Express {
    interface Request {
      buyer?: BuyerAuthContext;
    }
  }
}

interface BuyerSessionPayload {
  sub: string;
  email: string;
  exp: number;
}

function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    const rawValue = part.slice(separator + 1).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      cookies[name] = rawValue;
    }
  }
  return cookies;
}

function secret(): string {
  return config.auth.buyerSessionSecret;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: "lax",
    path: "/",
  };
}

export function issueBuyerSession(buyer: { id: string; email: string }): {
  token: string;
  expiresAt: number;
} {
  const expiresAt = Math.floor(Date.now() / 1000) + config.auth.buyerSessionTtlSeconds;
  const payload: BuyerSessionPayload = {
    sub: buyer.id,
    email: buyer.email.trim().toLowerCase(),
    exp: expiresAt,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return {
    token: `${encoded}.${sign(encoded)}`,
    expiresAt,
  };
}

export function verifyBuyerSession(token: string): BuyerSessionPayload | null {
  if (!secret() || !token) return null;
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;

  const encoded = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  if (!signature) return null;

  const expected = Buffer.from(sign(encoded));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as BuyerSessionPayload;
    if (!parsed || typeof parsed.sub !== "string" || typeof parsed.email !== "string") return null;
    if (!Number.isFinite(parsed.exp) || parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setBuyerSessionCookie(res: Response, token: string, expiresAt: number): void {
  const maxAgeSeconds = Math.max(60, expiresAt - Math.floor(Date.now() / 1000));
  res.cookie(BUYER_SESSION_COOKIE, token, {
    ...cookieOptions(),
    maxAge: maxAgeSeconds * 1000,
  });
}

export function clearBuyerSessionCookie(res: Response): void {
  res.clearCookie(BUYER_SESSION_COOKIE, cookieOptions());
}

function extractBuyerTokens(req: Request): string[] {
  const tokens: string[] = [];
  const push = (value: unknown) => {
    if (typeof value === "string" && value.trim() && !tokens.includes(value.trim())) {
      tokens.push(value.trim());
    }
  };

  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && /^Bearer\s+/i.test(authHeader)) {
    push(authHeader.replace(/^Bearer\s+/i, ""));
  }
  push(req.headers["x-buyer-token"]);
  push(parseCookies(req.headers.cookie)[BUYER_SESSION_COOKIE]);

  return tokens;
}

export function requireBuyerAuth(req: Request, res: Response, next: NextFunction): void {
  if (!secret()) {
    res.status(503).json({
      success: false,
      error: "Buyer authentication is not configured",
      code: "BUYER_AUTH_NOT_CONFIGURED",
    });
    return;
  }

  for (const token of extractBuyerTokens(req)) {
    const session = verifyBuyerSession(token);
    if (!session) continue;
    req.buyer = {
      buyerId: session.sub,
      email: session.email,
      token,
      expiresAt: session.exp,
    };
    next();
    return;
  }

  res.status(401).json({
    success: false,
    error: "Buyer authentication required",
    code: "BUYER_AUTH_REQUIRED",
  });
}
