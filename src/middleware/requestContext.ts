import { randomUUID } from "crypto";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../observability/logger.js";
import { captureError } from "../observability/errorTracker.js";
import { sanitizeIdentifier } from "../security/sanitize.js";

type RequestWithContext = Request & { id?: string; storeId?: string };

export function requestContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.headers["x-request-id"];
  const rawId = Array.isArray(incoming) ? incoming[0] : incoming;
  const requestId = rawId ? sanitizeIdentifier(rawId, 64) || randomUUID() : randomUUID();

  (req as RequestWithContext).id = requestId;
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const startedAt = process.hrtime.bigint();
  const isApi = req.path.startsWith("/api/");

  res.on("finish", () => {
    if (!isApi) return;
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const event = {
      requestId,
      method: req.method,
      path: req.originalUrl.split("?")[0],
      status: res.statusCode,
      durationMs: Math.round(durationMs * 10) / 10,
      storeId: (req as RequestWithContext).storeId || (typeof req.params?.storeId === "string" ? req.params.storeId : undefined),
    };
    if (res.statusCode >= 500) logger.error("API request failed", event);
    else if (res.statusCode >= 400) logger.warn("API request rejected", event);
    else logger.info("API request completed", event);
  });

  next();
}

export function apiNotFoundHandler(req: Request, res: Response): void {
  if (!req.path.startsWith("/api/")) {
    res.status(404).send("Not found");
    return;
  }
  res.status(404).json({
    success: false,
    error: "Endpoint not found",
    code: "NOT_FOUND",
    requestId: (req as RequestWithContext).id,
  });
}

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  let statusCode = Number(err?.statusCode || err?.status) || 500;
  if (err?.type === "entity.too.large" || err?.code === "LIMIT_FILE_SIZE") statusCode = 413;
  if (err?.type === "entity.parse.failed" || err instanceof SyntaxError && "body" in err) statusCode = 400;

  const requestId = (req as RequestWithContext).id;
  const storeId =
    (req as RequestWithContext).storeId ||
    (typeof req.params?.storeId === "string" ? req.params.storeId : undefined) ||
    (typeof req.body?.storeId === "string" ? req.body.storeId : undefined);

  if (statusCode >= 500) {
    captureError(err, {
      route: req.originalUrl.split("?")[0],
      method: req.method,
      requestId,
      storeId,
      statusCode,
    });
  } else {
    logger.warn("Request error", {
      requestId,
      statusCode,
      method: req.method,
      path: req.originalUrl.split("?")[0],
      message: err?.message,
    });
  }

  const message =
    statusCode >= 500 ? "Internal server error" : err?.message || "Request could not be processed";

  res.status(statusCode).json({
    success: false,
    error: message,
    code: err?.code || (statusCode >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR"),
    requestId,
    ...(process.env.NODE_ENV !== "production" && statusCode < 500 && err?.details ? { details: err.details } : {}),
  });
}
