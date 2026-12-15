import type { CookieOptions, NextFunction, Request, Response } from "express";
import { config } from "../config/env.js";
import { isSupabaseConfigured, SupabaseAuth } from "../services/supabaseService.js";

export const SELLER_SESSION_COOKIE = "sellerhub_session";

export interface AuthContext {
  userId: string;
  email?: string;
  storeId?: string;
  role?: string;
  provider: "supabase" | "local-dev";
  userMetadata: Record<string, any>;
  token?: string;
  tokenExpiresAt?: number;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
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

export function extractAuthTokens(req: Request): string[] {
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

  push(req.headers["x-seller-token"]);
  push(parseCookies(req.headers.cookie)[SELLER_SESSION_COOKIE]);

  return tokens;
}

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: "lax",
    path: "/",
  };
}

export function setSellerSessionCookie(
  res: Response,
  token: string | undefined,
  expiresInSeconds = config.auth.sessionTtlSeconds
): void {
  if (!token) return;
  const maxAgeSeconds = Math.max(60, Number(expiresInSeconds) || config.auth.sessionTtlSeconds);
  res.cookie(SELLER_SESSION_COOKIE, token, {
    ...cookieOptions(),
    maxAge: maxAgeSeconds * 1000,
  });
}

export function clearSellerSessionCookie(res: Response): void {
  res.clearCookie(SELLER_SESSION_COOKIE, cookieOptions());
}

function queryString(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim()) return value[0].trim();
  return undefined;
}

function localDevStoreId(req: Request): string | undefined {
  const headerStore = req.headers["x-store-id"];
  if (typeof headerStore === "string" && headerStore.trim()) return headerStore.trim();
  return queryString(req.query.storeId)
    || queryString(req.query.store)
    || process.env.AUTH_DEV_STORE_ID
    || "store_artisan_01";
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if ((req as any).auth?.userId) {
      next();
      return;
    }

    const tokens = extractAuthTokens(req);

    if (isSupabaseConfigured()) {
      if (tokens.length === 0) {
        if (!config.auth.devBypass && config.isProduction) {
          res.status(401).json({
            success: false,
            error: "Authentication required",
            code: "AUTH_REQUIRED",
          });
          return;
        }
      } else {
        let user: any = null;
        let validToken: string | undefined;
        for (const token of tokens) {
          const verified = await SupabaseAuth.verifySession(token);
          if (verified) {
            user = verified;
            validToken = token;
            break;
          }
        }

        if (user) {
          const metadata = (user.user_metadata || {}) as Record<string, any>;
          req.auth = {
            userId: user.id,
            email: user.email || undefined,
            storeId: typeof metadata.store_id === "string" ? metadata.store_id : undefined,
            role: typeof metadata.role === "string" ? metadata.role : undefined,
            provider: "supabase",
            userMetadata: metadata,
            token: validToken,
          };
          next();
          return;
        }

        if (!config.auth.devBypass && config.isProduction) {
          res.status(401).json({
            success: false,
            error: "Session expired or invalid",
            code: "AUTH_INVALID",
          });
          return;
        }
      }
    }

    if (config.isProduction) {
      res.status(503).json({
        success: false,
        error: "Authentication is not configured",
        code: "AUTH_NOT_CONFIGURED",
      });
      return;
    }

    if (!config.auth.devBypass) {
      res.status(401).json({
        success: false,
        error: "Authentication required",
        code: "AUTH_REQUIRED",
      });
      return;
    }

    const storeId = localDevStoreId(req);
    const requestedRole = req.headers["x-seller-role"];
    const role = typeof requestedRole === "string" && ["owner", "admin", "staff", "viewer"].includes(requestedRole)
      ? requestedRole
      : "owner";

    req.auth = {
      userId: "local-dev-user",
      email: "local-dev@sellerhub.in",
      storeId,
      role,
      provider: "local-dev",
      userMetadata: {
        store_id: storeId,
        role: role.toUpperCase(),
      },
      token: tokens[0],
    };
    next();
  } catch (error) {
    next(error);
  }
}
