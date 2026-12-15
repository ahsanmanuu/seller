import crypto from "crypto";
import { logger } from "./logger.js";
import { raiseAlert } from "./alerting.js";

export interface ErrorRecord {
  id: string;
  fingerprint: string;
  name: string;
  message: string;
  stack?: string;
  route?: string;
  method?: string;
  requestId?: string;
  storeId?: string;
  statusCode?: number;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

const errors: ErrorRecord[] = [];
const index = new Map<string, ErrorRecord>();
const MAX_ERRORS = 300;

function fingerprintOf(name: string, message: string, stack?: string): string {
  const topFrame = (stack || "").split("\n").find((line) => line.includes("at ")) || "";
  return crypto
    .createHash("sha256")
    .update(`${name}:${message}:${topFrame.trim()}`)
    .digest("hex")
    .slice(0, 16);
}

export function captureError(
  error: unknown,
  context: {
    route?: string;
    method?: string;
    requestId?: string;
    storeId?: string;
    statusCode?: number;
    extra?: Record<string, unknown>;
  } = {}
): ErrorRecord {
  const err = error instanceof Error ? error : new Error(String(error));
  const name = err.name || "Error";
  const message = err.message || "Unknown error";
  const fingerprint = fingerprintOf(name, message, err.stack);
  const now = new Date().toISOString();

  const existing = index.get(fingerprint);
  if (existing) {
    existing.count += 1;
    existing.lastSeenAt = now;
    existing.route = context.route || existing.route;
    existing.method = context.method || existing.method;
    existing.requestId = context.requestId || existing.requestId;
    existing.storeId = context.storeId || existing.storeId;
    existing.statusCode = context.statusCode || existing.statusCode;
    if (existing.count === 5 || existing.count === 25) {
      raiseAlert(
        "REPEATED_ERROR",
        `${name}: ${message} repeated ${existing.count} times on ${existing.route || "unknown route"}`,
        "warning",
        { fingerprint, route: existing.route, count: existing.count }
      );
    }
    return existing;
  }

  const record: ErrorRecord = {
    id: `err_${fingerprint}_${Date.now()}`,
    fingerprint,
    name,
    message,
    stack: err.stack,
    route: context.route,
    method: context.method,
    requestId: context.requestId,
    storeId: context.storeId,
    statusCode: context.statusCode,
    count: 1,
    firstSeenAt: now,
    lastSeenAt: now,
  };

  errors.unshift(record);
  index.set(fingerprint, record);
  if (errors.length > MAX_ERRORS) {
    const removed = errors.pop();
    if (removed) index.delete(removed.fingerprint);
  }

  const status = context.statusCode || 500;
  if (status >= 500) {
    raiseAlert("SERVER_ERROR", `${name}: ${message} on ${context.method || ""} ${context.route || "unknown"}`, "critical", {
      requestId: context.requestId,
      storeId: context.storeId,
      statusCode: status,
      ...(context.extra || {}),
    });
  }

  logger.error("Captured application error", {
    name,
    message,
    route: context.route,
    method: context.method,
    requestId: context.requestId,
    storeId: context.storeId,
    statusCode: status,
  });

  return record;
}

export function listErrors(limit = 50): ErrorRecord[] {
  return errors.slice(0, Math.max(1, Math.min(limit, MAX_ERRORS)));
}

export function getErrorStats(): {
  trackedFingerprints: number;
  totalOccurrences: number;
  last24h: number;
  serverErrors: number;
} {
  const since = Date.now() - 24 * 60 * 60 * 1000;
  return {
    trackedFingerprints: errors.length,
    totalOccurrences: errors.reduce((sum, error) => sum + error.count, 0),
    last24h: errors.filter((error) => new Date(error.lastSeenAt).getTime() >= since).length,
    serverErrors: errors.filter((error) => (error.statusCode || 500) >= 500).length,
  };
}

export function clearErrors(): void {
  errors.length = 0;
  index.clear();
}
