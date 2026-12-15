/**
 * GDPR / DPDP Act 2023 compliance service.
 *
 * Handles consent capture, subject access exports, and erasure/anonymization.
 * Download and deletion links are signed, single-purpose, expiring tokens.
 */

import crypto from "crypto";
import { config } from "../config/env.js";
import { db } from "../db/database.js";
import type { ConsentRecord, PrivacyRequest } from "../db/schema.js";
import { isSupabaseConfigured, supabaseAdmin } from "./supabaseService.js";
import { emailService } from "./emailService.js";
import { logger } from "../observability/logger.js";
import { raiseAlert } from "../observability/alerting.js";

export interface ConsentInput {
  storeId: string;
  email: string;
  marketingConsent: boolean;
  analyticsConsent: boolean;
  necessaryConsent?: boolean;
  source?: string;
  policyVersion?: string;
}

interface TokenPayload {
  kind: "export" | "delete";
  storeId: string;
  email: string;
  requestId: string;
  exp: number;
}

const log = logger.child("compliance");

function secret(): string {
  return config.security.compliance.hmacSecret;
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function hashIp(ip: string | undefined): string {
  if (!ip) return "";
  return crypto.createHmac("sha256", secret()).update(ip).digest("hex").slice(0, 32);
}

function hashEmail(email: string): string {
  return crypto.createHmac("sha256", secret()).update(email.trim().toLowerCase()).digest("hex").slice(0, 24);
}

function anonymizedEmail(email: string): string {
  return `deleted+${hashEmail(email)}@anonymized.invalid`;
}

function signToken(payload: TokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${signature}`;
}

function verifyToken(token: string, kind: "export" | "delete"): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  const expected = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(signature);
  if (expectedBuffer.length !== providedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, providedBuffer)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
    if (payload.kind !== kind) return null;
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function newRequestId(): string {
  return `privacy_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
}

function saveRequest(request: PrivacyRequest): void {
  db.privacyRequests.unshift(request);
  if (db.privacyRequests.length > 2_000) db.privacyRequests.length = 2_000;
}

export class ComplianceService {
  public static async recordConsent(
    input: ConsentInput,
    context: { ip?: string; userAgent?: string } = {}
  ): Promise<ConsentRecord> {
    const email = input.email.trim().toLowerCase();
    const record: ConsentRecord = {
      id: `consent_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
      storeId: input.storeId,
      email,
      marketingConsent: Boolean(input.marketingConsent),
      analyticsConsent: Boolean(input.analyticsConsent),
      necessaryConsent: input.necessaryConsent !== false,
      source: input.source || "storefront",
      policyVersion: input.policyVersion || "2026-11",
      ipHash: hashIp(context.ip),
      userAgent: (context.userAgent || "").slice(0, 300),
      createdAt: new Date().toISOString(),
    };

    db.consentRecords.unshift(record);
    const customer = db.customers.find(
      (entry) => entry.storeId === input.storeId && entry.email.toLowerCase() === email
    );
    if (customer) {
      customer.marketingConsent = record.marketingConsent;
      customer.analyticsConsent = record.analyticsConsent;
      customer.consentUpdatedAt = record.createdAt;
      customer.consentSource = record.source;
      customer.updatedAt = record.createdAt;
    }

    await db.save();
    log.info("Consent recorded", {
      storeId: input.storeId,
      consentId: record.id,
      marketing: record.marketingConsent,
      analytics: record.analyticsConsent,
    });

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from("consent_records").insert({
          id: record.id,
          store_id: record.storeId,
          email: record.email,
          marketing_consent: record.marketingConsent,
          analytics_consent: record.analyticsConsent,
          necessary_consent: record.necessaryConsent,
          source: record.source,
          policy_version: record.policyVersion,
          ip_hash: record.ipHash,
          user_agent: record.userAgent,
          created_at: record.createdAt,
        });
      } catch (error: any) {
        log.warn("Supabase consent insert failed", { error: error?.message });
      }
    }

    return record;
  }

  public static getConsent(storeId: string, email: string): ConsentRecord | null {
    const normalized = email.trim().toLowerCase();
    return (
      db.consentRecords.find(
        (entry) => entry.storeId === storeId && entry.email.toLowerCase() === normalized
      ) || null
    );
  }

  public static async createExportRequest(
    storeId: string,
    email: string,
    context: { ip?: string; userAgent?: string } = {}
  ): Promise<{ expiresAt: string; token?: string; emailed: boolean }> {
    const normalized = email.trim().toLowerCase();
    const requestId = newRequestId();
    const expiresAt = new Date(
      Date.now() + config.security.compliance.exportTokenTtlMinutes * 60_000
    ).toISOString();
    const token = signToken({
      kind: "export",
      storeId,
      email: normalized,
      requestId,
      exp: new Date(expiresAt).getTime(),
    });

    saveRequest({
      id: requestId,
      storeId,
      email: normalized,
      type: "export",
      status: "pending",
      tokenHash: hashToken(token),
      requestedAt: new Date().toISOString(),
      expiresAt,
      ipHash: hashIp(context.ip),
    });
    await db.save();

    const downloadUrl = `${config.app.baseUrl}/api/compliance/export/${encodeURIComponent(token)}`;
    const emailed = await this.sendComplianceEmail(
      normalized,
      "Your SellerHub data export is ready",
      `<p>You requested a copy of the personal data held about you.</p>
       <p><a href="${downloadUrl}">Download your data export</a>. This link expires at ${expiresAt}.</p>
       <p>If you did not request this, you can safely ignore this email.</p>`
    );

    log.info("Data export requested", { storeId, requestId, emailed });
    return {
      expiresAt,
      emailed,
      ...(config.isProduction ? {} : { token }),
    };
  }

  public static async buildExport(
    token: string
  ): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; reason: string }> {
    const payload = verifyToken(token, "export");
    if (!payload) return { ok: false, reason: "Export link is invalid or has expired" };

    const normalized = payload.email.trim().toLowerCase();
    const store = db.stores.find((entry) => entry.id === payload.storeId);
    const customerIds = new Set(
      db.customers
        .filter((entry) => entry.storeId === payload.storeId && entry.email.toLowerCase() === normalized)
        .map((entry) => entry.id)
    );

    const buyerAccount = db.buyerAccounts.find((entry) => entry.email.toLowerCase() === normalized);

    const data = {
      formatVersion: "1.0",
      generatedAt: new Date().toISOString(),
      requestId: payload.requestId,
      store: store ? { id: store.id, name: store.name, slug: store.slug } : { id: payload.storeId },
      subject: { email: normalized, storeId: payload.storeId },
      customer: db.customers.filter(
        (entry) => entry.storeId === payload.storeId && entry.email.toLowerCase() === normalized
      ),
      orders: db.orders.filter(
        (entry) =>
          entry.storeId === payload.storeId &&
          entry.customer?.email?.toLowerCase() === normalized
      ),
      addresses: db.customerAddresses.filter(
        (entry) => entry.storeId === payload.storeId && entry.customerEmail.toLowerCase() === normalized
      ),
      supportTickets: db.supportTickets.filter(
        (entry) => entry.storeId === payload.storeId && entry.customerEmail.toLowerCase() === normalized
      ),
      warranties: db.warranties.filter(
        (entry) => entry.storeId === payload.storeId && entry.customerEmail.toLowerCase() === normalized
      ),
      wallet: db.customerWallets.filter(
        (entry) => entry.storeId === payload.storeId && entry.customerEmail.toLowerCase() === normalized
      ),
      walletTransactions: db.walletTransactions.filter(
        (entry) => entry.storeId === payload.storeId && entry.customerEmail.toLowerCase() === normalized
      ),
      reviews: [
        ...db.customerReviews.filter(
          (entry) => entry.storeId === payload.storeId && entry.customerEmail.toLowerCase() === normalized
        ),
        ...db.reviews.filter(
          (entry) =>
            entry.storeId === payload.storeId &&
            customerIds.size > 0 &&
            [...customerIds].length > 0 &&
            entry.customerName.length > 0 &&
            db.customers.some(
              (customer) =>
                customerIds.has(customer.id) &&
                customer.name.toLowerCase() === entry.customerName.toLowerCase()
            )
        ),
      ],
      leads: db.leads.filter(
        (entry) =>
          entry.storeId === payload.storeId &&
          ((entry.sourceMetadata?.email || "").toLowerCase() === normalized ||
            (entry.customerHandle || "").toLowerCase() === normalized)
      ),
      buyerAccount: buyerAccount
        ? {
            id: buyerAccount.id,
            email: buyerAccount.email,
            phone: buyerAccount.phone,
            name: buyerAccount.name,
            isVerified: buyerAccount.isVerified,
            createdAt: buyerAccount.createdAt,
            updatedAt: buyerAccount.updatedAt,
          }
        : null,
      consentRecords: db.consentRecords.filter(
        (entry) => entry.storeId === payload.storeId && entry.email.toLowerCase() === normalized
      ),
      privacyRequests: db.privacyRequests
        .filter((entry) => entry.storeId === payload.storeId && entry.email.toLowerCase() === normalized)
        .map(({ tokenHash: _tokenHash, ...rest }) => rest),
    };

    const request = db.privacyRequests.find(
      (entry) => entry.id === payload.requestId && entry.tokenHash === hashToken(token)
    );
    if (request && request.status === "pending") {
      request.status = "completed";
      request.completedAt = new Date().toISOString();
      await db.save();
    }

    log.info("Data export downloaded", { storeId: payload.storeId, requestId: payload.requestId });
    return { ok: true, data };
  }

  public static async createDeletionRequest(
    storeId: string,
    email: string,
    reason: string | undefined,
    context: { ip?: string; userAgent?: string } = {}
  ): Promise<{ expiresAt: string; token?: string; emailed: boolean }> {
    const normalized = email.trim().toLowerCase();
    const requestId = newRequestId();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60_000).toISOString();
    const token = signToken({
      kind: "delete",
      storeId,
      email: normalized,
      requestId,
      exp: new Date(expiresAt).getTime(),
    });

    saveRequest({
      id: requestId,
      storeId,
      email: normalized,
      type: "delete",
      status: "pending",
      reason: reason?.slice(0, 500),
      tokenHash: hashToken(token),
      requestedAt: new Date().toISOString(),
      expiresAt,
      ipHash: hashIp(context.ip),
    });
    await db.save();

    const confirmUrl = `${config.app.baseUrl}/api/compliance/delete/confirm?token=${encodeURIComponent(token)}`;
    const emailed = await this.sendComplianceEmail(
      normalized,
      "Confirm your SellerHub data deletion request",
      `<p>You requested deletion of your personal data from this store.</p>
       <p><a href="${confirmUrl}">Confirm deletion</a>. This link expires at ${expiresAt}.</p>
       <p>Order and tax records required by law will be retained but anonymized.</p>
       <p>If you did not request this, ignore this email and no data will be deleted.</p>`
    );

    log.info("Data deletion requested", { storeId, requestId, emailed });
    return {
      expiresAt,
      emailed,
      ...(config.isProduction ? {} : { token }),
    };
  }

  public static async confirmDeletion(
    token: string
  ): Promise<{ ok: true; requestId: string; anonymized: Record<string, number> } | { ok: false; reason: string }> {
    const payload = verifyToken(token, "delete");
    if (!payload) return { ok: false, reason: "Deletion link is invalid or has expired" };

    const request = db.privacyRequests.find(
      (entry) =>
        entry.id === payload.requestId &&
        entry.tokenHash === hashToken(token) &&
        entry.type === "delete"
    );
    if (!request) return { ok: false, reason: "Deletion request was not found" };
    if (request.status !== "pending") return { ok: false, reason: `Deletion request is already ${request.status}` };
    if (new Date(request.expiresAt).getTime() < Date.now()) {
      request.status = "expired";
      await db.save();
      return { ok: false, reason: "Deletion link has expired" };
    }

    const storeId = request.storeId;
    const email = request.email.toLowerCase();
    const pseudonym = anonymizedEmail(email);
    const now = new Date().toISOString();
    const counts = {
      customers: 0,
      orders: 0,
      addresses: 0,
      tickets: 0,
      warranties: 0,
      wallets: 0,
      walletTransactions: 0,
      reviews: 0,
      leads: 0,
      buyerAccounts: 0,
      recoveryTokens: 0,
    };

    const customerPhones = new Set<string>();

    for (const customer of db.customers) {
      if (customer.storeId !== storeId || customer.email.toLowerCase() !== email) continue;
      if (customer.phone) customerPhones.add(customer.phone);
      customer.name = "Deleted Customer";
      customer.email = pseudonym;
      customer.phone = "";
      customer.avatar = undefined;
      customer.marketingConsent = false;
      customer.analyticsConsent = false;
      customer.anonymizedAt = now;
      customer.consentUpdatedAt = now;
      customer.tags = ["anonymized"];
      customer.primaryAddress = {
        addressLine1: "",
        city: "",
        state: "",
        pincode: "",
        region: "WEST",
        isComplete: false,
        addressQualityScore: 0,
      };
      customer.updatedAt = now;
      counts.customers += 1;
    }

    for (const order of db.orders) {
      if (order.storeId !== storeId || order.customer?.email?.toLowerCase() !== email) continue;
      order.customer.name = "Deleted Customer";
      order.customer.email = pseudonym;
      order.customer.phone = "";
      order.customer.address = "";
      order.customer.city = "";
      order.customer.state = "";
      order.customer.pincode = "";
      order.updatedAt = now;
      counts.orders += 1;
    }

    const beforeAddresses = db.customerAddresses.length;
    db.customerAddresses = db.customerAddresses.filter(
      (entry) => !(entry.storeId === storeId && entry.customerEmail.toLowerCase() === email)
    );
    counts.addresses = beforeAddresses - db.customerAddresses.length;

    const beforeTickets = db.supportTickets.length;
    db.supportTickets = db.supportTickets.filter(
      (entry) => !(entry.storeId === storeId && entry.customerEmail.toLowerCase() === email)
    );
    counts.tickets = beforeTickets - db.supportTickets.length;

    const beforeWarranties = db.warranties.length;
    db.warranties = db.warranties.filter(
      (entry) => !(entry.storeId === storeId && entry.customerEmail.toLowerCase() === email)
    );
    counts.warranties = beforeWarranties - db.warranties.length;

    const walletIds = new Set(
      db.customerWallets
        .filter((entry) => entry.storeId === storeId && entry.customerEmail.toLowerCase() === email)
        .map((entry) => entry.id)
    );
    const beforeWallets = db.customerWallets.length;
    db.customerWallets = db.customerWallets.filter(
      (entry) => !(entry.storeId === storeId && entry.customerEmail.toLowerCase() === email)
    );
    counts.wallets = beforeWallets - db.customerWallets.length;

    const beforeWalletTx = db.walletTransactions.length;
    db.walletTransactions = db.walletTransactions.filter(
      (entry) =>
        !(entry.storeId === storeId && entry.customerEmail.toLowerCase() === email) &&
        !walletIds.has(entry.walletId)
    );
    counts.walletTransactions = beforeWalletTx - db.walletTransactions.length;

    const beforeReviews = db.customerReviews.length;
    db.customerReviews = db.customerReviews.filter(
      (entry) => !(entry.storeId === storeId && entry.customerEmail.toLowerCase() === email)
    );
    counts.reviews = beforeReviews - db.customerReviews.length;

    const beforeLeads = db.leads.length;
    db.leads = db.leads.filter((entry) => {
      if (entry.storeId !== storeId) return true;
      const emailMatch = (entry.sourceMetadata?.email || "").toLowerCase() === email;
      const phoneMatch = entry.customerPhone ? customerPhones.has(entry.customerPhone) : false;
      return !(emailMatch || phoneMatch);
    });
    counts.leads = beforeLeads - db.leads.length;

    const beforeBuyers = db.buyerAccounts.length;
    db.buyerAccounts = db.buyerAccounts.filter((entry) => entry.email.toLowerCase() !== email);
    counts.buyerAccounts = beforeBuyers - db.buyerAccounts.length;

    const beforeTokens = db.recoveryTokens.length;
    db.recoveryTokens = db.recoveryTokens.filter((entry) => entry.email.toLowerCase() !== email);
    counts.recoveryTokens = beforeTokens - db.recoveryTokens.length;

    for (const consent of db.consentRecords) {
      if (consent.email.toLowerCase() === email) {
        consent.email = pseudonym;
        consent.marketingConsent = false;
        consent.analyticsConsent = false;
      }
    }

    for (const entry of db.privacyRequests) {
      if (entry.email.toLowerCase() === email) entry.email = pseudonym;
    }

    request.status = "completed";
    request.completedAt = now;
    await db.save();

    await this.anonymizeSupabase(storeId, email, pseudonym);
    log.info("Data deletion completed", { storeId, requestId: request.id, counts });
    raiseAlert("COMPLIANCE_DELETION_COMPLETED", "A customer data deletion request was completed", "info", {
      storeId,
      requestId: request.id,
      counts,
    });

    return { ok: true, requestId: request.id, anonymized: counts };
  }

  public static listRequests(storeId?: string): Array<Omit<PrivacyRequest, "tokenHash">> {
    return db.privacyRequests
      .filter((entry) => (storeId ? entry.storeId === storeId : true))
      .slice(0, 200)
      .map(({ tokenHash: _tokenHash, ...entry }) => entry);
  }

  private static async anonymizeSupabase(storeId: string, email: string, pseudonym: string): Promise<void> {
    if (!isSupabaseConfigured()) return;
    const jobs: Array<PromiseLike<unknown>> = [
      supabaseAdmin.from("customers").update({ name: "Deleted Customer", email: pseudonym, phone: "" }).eq("store_id", storeId).eq("email", email),
      supabaseAdmin.from("customer_addresses").delete().eq("store_id", storeId).eq("customer_email", email),
      supabaseAdmin.from("customer_tickets").delete().eq("store_id", storeId).eq("customer_email", email),
      supabaseAdmin.from("customer_warranties").delete().eq("store_id", storeId).eq("customer_email", email),
      supabaseAdmin.from("customer_wallets").delete().eq("store_id", storeId).eq("customer_email", email),
      supabaseAdmin.from("customer_reviews").delete().eq("store_id", storeId).eq("customer_email", email),
      supabaseAdmin.from("buyer_accounts").delete().eq("email", email),
      supabaseAdmin.from("consent_records").update({ email: pseudonym, marketing_consent: false, analytics_consent: false }).eq("email", email),
    ];
    const results = await Promise.allSettled(jobs);
    const failed = results.filter((result) => result.status === "rejected");
    if (failed.length > 0) {
      log.warn("Some Supabase deletions failed; local records were anonymized", { failed: failed.length });
      raiseAlert(
        "COMPLIANCE_SUPABASE_DELETE_PARTIAL",
        "Some Supabase records could not be anonymized during a deletion request",
        "warning",
        { storeId, failed: failed.length }
      );
    }
  }

  private static async sendComplianceEmail(to: string, subject: string, html: string): Promise<boolean> {
    try {
      const result = await emailService.sendEmail({
        to,
        subject,
        html,
        text: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
      });
      return Boolean(result?.success);
    } catch (error: any) {
      log.warn("Compliance email dispatch failed", { error: error?.message });
      return false;
    }
  }
}
