import crypto from "crypto";
import { logger } from "./logger.js";

export type AlertSeverity = "info" | "warning" | "critical";

export interface AlertRecord {
  id: string;
  code: string;
  severity: AlertSeverity;
  message: string;
  context?: Record<string, unknown>;
  count: number;
  firstSeenAt: string;
  lastSeenAt: string;
  delivered: boolean;
}

const recentAlerts: AlertRecord[] = [];
const dedupeIndex = new Map<string, string>();
const DEDUPE_WINDOW_MS = 60_000;
const MAX_ALERTS = 200;

function alertWebhookUrl(): string {
  return process.env.ALERT_WEBHOOK_URL || "";
}

async function deliver(alert: AlertRecord): Promise<void> {
  const url = alertWebhookUrl();
  if (!url) return;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `[${alert.severity.toUpperCase()}] ${alert.code}: ${alert.message}`,
        alert,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    alert.delivered = response.ok;
    if (!response.ok) {
      logger.warn("Alert webhook rejected payload", { status: response.status, alertCode: alert.code });
    }
  } catch (error: any) {
    logger.warn("Alert webhook delivery failed", { error: error?.message, alertCode: alert.code });
  }
}

export function raiseAlert(
  code: string,
  message: string,
  severity: AlertSeverity = "warning",
  context?: Record<string, unknown>
): AlertRecord {
  const now = new Date();
  const fingerprint = crypto
    .createHash("sha256")
    .update(`${code}:${message}`)
    .digest("hex")
    .slice(0, 16);

  const existingId = dedupeIndex.get(fingerprint);
  if (existingId) {
    const existing = recentAlerts.find((alert) => alert.id === existingId);
    if (existing && now.getTime() - new Date(existing.lastSeenAt).getTime() < DEDUPE_WINDOW_MS) {
      existing.count += 1;
      existing.lastSeenAt = now.toISOString();
      return existing;
    }
  }

  const alert: AlertRecord = {
    id: `alert_${fingerprint}_${now.getTime()}`,
    code,
    severity,
    message,
    context,
    count: 1,
    firstSeenAt: now.toISOString(),
    lastSeenAt: now.toISOString(),
    delivered: false,
  };

  dedupeIndex.set(fingerprint, alert.id);
  recentAlerts.unshift(alert);
  if (recentAlerts.length > MAX_ALERTS) {
    recentAlerts.pop();
  }
  if (dedupeIndex.size > MAX_ALERTS * 4) {
    const liveIds = new Set(recentAlerts.map((entry) => entry.id));
    for (const [key, id] of dedupeIndex) {
      if (!liveIds.has(id)) dedupeIndex.delete(key);
    }
  }

  if (severity === "critical") logger.error(`ALERT ${code}: ${message}`, context);
  else if (severity === "warning") logger.warn(`ALERT ${code}: ${message}`, context);
  else logger.info(`ALERT ${code}: ${message}`, context);

  void deliver(alert);
  return alert;
}

export function listAlerts(limit = 50): AlertRecord[] {
  return recentAlerts.slice(0, Math.max(1, Math.min(limit, MAX_ALERTS)));
}

export function getAlertStats(): { total: number; critical: number; last24h: number; webhookConfigured: boolean } {
  const since = Date.now() - 24 * 60 * 60 * 1000;
  return {
    total: recentAlerts.length,
    critical: recentAlerts.filter((alert) => alert.severity === "critical").length,
    last24h: recentAlerts.filter((alert) => new Date(alert.lastSeenAt).getTime() >= since).length,
    webhookConfigured: Boolean(alertWebhookUrl()),
  };
}

export function clearAlerts(): void {
  recentAlerts.length = 0;
  dedupeIndex.clear();
}
