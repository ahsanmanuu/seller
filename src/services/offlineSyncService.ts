import { z } from "zod";
import { offlineSyncMutationSchema, offlineSyncRequestSchema } from "../schemas/builderSchemas.js";
import { storeBuilderService } from "./storeBuilderService.js";
import { sanitizeSiteDocument } from "../security/sanitize.js";
import { isSupabaseConfigured, supabaseAdmin } from "./supabaseService.js";
import { logger } from "../observability/logger.js";

type SyncRequest = z.infer<typeof offlineSyncRequestSchema>;
type SyncMutation = z.infer<typeof offlineSyncMutationSchema>;

export interface SyncMutationResult {
  mutationId: string;
  entity: SyncMutation["entity"];
  action: SyncMutation["action"];
  status: "applied" | "duplicate" | "conflict" | "failed";
  serverVersion: number;
  error?: string;
}

interface SyncRun {
  id: string;
  storeId: string;
  clientId: string;
  baseVersion: number;
  serverVersion: number;
  applied: number;
  conflicts: number;
  failed: number;
  createdAt: string;
  results: SyncMutationResult[];
}

const appliedMutations = new Map<string, SyncMutationResult>();
const runHistory = new Map<string, SyncRun[]>();

function mutationKey(storeId: string, clientId: string, mutationId: string): string {
  return `${storeId}:${clientId}:${mutationId}`;
}

function historyFor(storeId: string): SyncRun[] {
  return runHistory.get(storeId) || [];
}

export class OfflineSyncService {
  public static async sync(storeId: string, request: SyncRequest): Promise<{
    success: boolean;
    serverVersion: number;
    applied: number;
    conflicts: number;
    failed: number;
    results: SyncMutationResult[];
  }> {
    const project = await storeBuilderService.getOrCreateProject(storeId);
    let serverVersion = project.draftVersion;
    const results: SyncMutationResult[] = [];

    const batchBase = request.baseVersion || Math.min(...request.mutations.map((m) => m.baseVersion || 0));

    if (batchBase > 0 && serverVersion > batchBase) {
      const conflictResults = request.mutations.map((mutation) => ({
        mutationId: mutation.id,
        entity: mutation.entity,
        action: mutation.action,
        status: "conflict" as const,
        serverVersion,
        error: `Server is at version ${serverVersion}; client queued against ${batchBase}. Rebase before retrying.`,
      }));
      results.push(...conflictResults);
      await this.recordRun(storeId, request, serverVersion, results);
      return {
        success: false,
        serverVersion,
        applied: 0,
        conflicts: conflictResults.length,
        failed: 0,
        results,
      };
    }

    for (const mutation of request.mutations) {
      const key = mutationKey(storeId, request.clientId, mutation.id);
      const cached = appliedMutations.get(key);
      if (cached) {
        results.push({ ...cached, status: "duplicate" });
        continue;
      }

      try {
        await this.applyMutation(storeId, request.clientId, mutation);
        const latest = await storeBuilderService.getOrCreateProject(storeId);
        serverVersion = latest.draftVersion;
        const result: SyncMutationResult = {
          mutationId: mutation.id,
          entity: mutation.entity,
          action: mutation.action,
          status: "applied",
          serverVersion,
        };
        appliedMutations.set(key, result);
        results.push(result);
      } catch (error: any) {
        const isConflict = /concurrency conflict/i.test(String(error?.message || ""));
        const result: SyncMutationResult = {
          mutationId: mutation.id,
          entity: mutation.entity,
          action: mutation.action,
          status: isConflict ? "conflict" : "failed",
          serverVersion,
          error: error?.message || "Mutation could not be applied",
        };
        results.push(result);
        logger.warn("Offline sync mutation rejected", {
          storeId,
          clientId: request.clientId,
          mutationId: mutation.id,
          entity: mutation.entity,
          conflict: isConflict,
        });
      }
    }

    if (appliedMutations.size > 10_000) {
      const excess = appliedMutations.size - 10_000;
      let removed = 0;
      for (const key of appliedMutations.keys()) {
        appliedMutations.delete(key);
        if (++removed >= excess) break;
      }
    }

    const applied = results.filter((entry) => entry.status === "applied").length;
    const conflicts = results.filter((entry) => entry.status === "conflict").length;
    const failed = results.filter((entry) => entry.status === "failed").length;

    await this.recordRun(storeId, request, serverVersion, results);

    return {
      success: conflicts === 0 && failed === 0,
      serverVersion,
      applied,
      conflicts,
      failed,
      results,
    };
  }

  public static getHistory(storeId: string, limit = 50): SyncRun[] {
    return historyFor(storeId).slice(0, Math.min(Math.max(limit, 1), 200));
  }

  private static async applyMutation(storeId: string, clientId: string, mutation: SyncMutation): Promise<void> {
    const project = await storeBuilderService.getOrCreateProject(storeId);

    if (mutation.entity === "site") {
      if (mutation.action === "delete") throw new Error("Deleting the entire storefront is not supported");
      if (!mutation.payload || typeof mutation.payload !== "object") {
        throw new Error("Site mutation requires a SiteDocument payload");
      }
      const siteDoc = sanitizeSiteDocument({ ...mutation.payload, storeId });
      if (!Array.isArray(siteDoc.pages) || !siteDoc.themeTokens) {
        throw new Error("SiteDocument payload must include pages and themeTokens");
      }
      await storeBuilderService.saveSiteDocument(storeId, siteDoc);
      return;
    }

    if (mutation.entity === "page") {
      const pageId = mutation.payload?.pageId || mutation.payload?.id;
      if (!pageId) throw new Error("Page mutation requires payload.pageId");
      if (mutation.action === "delete") throw new Error("Page deletion is not supported by offline sync");
      if (!mutation.payload?.document) throw new Error("Page mutation requires payload.document");
      const document = sanitizeSiteDocument(mutation.payload.document);
      await storeBuilderService.savePageDocument(String(pageId), document);
      return;
    }

    if (mutation.entity === "settings") {
      if (mutation.action === "delete") throw new Error("Settings deletion is not supported");
      if (!mutation.payload || typeof mutation.payload !== "object") {
        throw new Error("Settings mutation requires an object payload");
      }
      await storeBuilderService.updateProjectSettings(project.id, sanitizeSiteDocument(mutation.payload));
      return;
    }

    throw new Error(`Unsupported sync entity: ${mutation.entity}`);
  }

  private static async recordRun(
    storeId: string,
    request: SyncRequest,
    serverVersion: number,
    results: SyncMutationResult[]
  ): Promise<void> {
    const run: SyncRun = {
      id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      storeId,
      clientId: request.clientId,
      baseVersion: request.baseVersion,
      serverVersion,
      applied: results.filter((entry) => entry.status === "applied").length,
      conflicts: results.filter((entry) => entry.status === "conflict").length,
      failed: results.filter((entry) => entry.status === "failed").length,
      createdAt: new Date().toISOString(),
      results,
    };

    const history = historyFor(storeId);
    history.unshift(run);
    runHistory.set(storeId, history.slice(0, 200));

    if (!isSupabaseConfigured()) return;

    try {
      for (const result of results) {
        const mutation = request.mutations.find((entry) => entry.id === result.mutationId);
        if (!mutation) continue;
        await supabaseAdmin.from("sync_mutation_queue").upsert({
          id: `${storeId}:${request.clientId}:${mutation.id}`,
          store_id: storeId,
          client_id: request.clientId,
          entity: mutation.entity === "site" ? "page" : mutation.entity === "settings" ? "section" : "page",
          action: mutation.action,
          payload: mutation.payload || {},
          base_version: mutation.baseVersion || request.baseVersion,
          server_version: result.serverVersion,
          status: result.status === "applied" || result.status === "duplicate" ? "applied" : result.status,
          retry_count: result.status === "failed" ? 1 : 0,
          applied_at: new Date().toISOString(),
        });

        if (result.status === "conflict") {
          await supabaseAdmin.from("sync_conflict_logs").insert({
            store_id: storeId,
            mutation_id: mutation.id,
            entity: mutation.entity,
            entity_id: mutation.payload?.pageId || storeId,
            client_payload: mutation.payload || {},
            server_payload: { serverVersion: result.serverVersion },
            resolution_strategy: "manual_merge",
            resolved_by: "server",
          });
        }
      }
    } catch (error: any) {
      logger.warn("Supabase offline-sync ledger write failed", { error: error?.message, storeId });
    }
  }
}
