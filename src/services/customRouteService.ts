/**
 * Store Custom Route Editor Service (Flow 16)
 *
 * Purpose:
 * Sellers control what URL renders what across their storefront.
 *
 * Supported Target Types:
 *   - page         : /about -> page (renders an EditorPage)
 *   - function     : /custom-endpoint -> function (executes a StoreFunction)
 *   - redirect     : /old-page -> redirect to /new-page (HTTP 301/302/307/308)
 *   - content_type : /blogs/[slug] -> content type page (renders a CustomRecord from a CustomSchema)
 *   - api          : backwards-compatible alias for function
 *   - proxy        : backwards-compatible proxy
 *
 * Core Fields:
 *   - pattern      : URL pattern with exact segments, dynamic parameters ([slug], :slug), or wildcards (*)
 *   - targetType   : page | function | redirect | content_type | api | proxy
 *   - target       : target page slug, function ID/name, redirect URL, or contentType slug
 *   - statusCode   : HTTP status code (200, 301, 302, 307, 308, etc.)
 *   - authRequired : boolean (whether visitor/buyer login is required)
 *   - priority     : integer (evaluation priority, higher matches first)
 */

import { isSupabaseConfigured, supabaseAdmin } from './supabaseService.js';
import { logger } from '../observability/logger.js';
import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';
import { StorePageEditorService } from './storePageEditorService.js';
import { StoreFunctionService } from './storeFunctionService.js';
import { CustomSchemaService } from './customSchemaService.js';
import type { CustomRoute, CustomRouteType } from '../db/schema.js';

export type { CustomRoute, CustomRouteType };

export interface RouteMatchResult extends CustomRoute {
  matches: boolean;
  params: Record<string, string>;
  specificity: number;
}

export interface RouteExecutionContext {
  isAuthenticated?: boolean;
  user?: any;
  query?: Record<string, any>;
  body?: any;
  headers?: Record<string, string>;
}

export interface RouteExecutionResult {
  matched: boolean;
  statusCode: number;
  route?: CustomRoute;
  params?: Record<string, string>;
  targetType?: CustomRouteType;
  requiresAuth?: boolean;
  redirectUrl?: string;
  page?: any;
  output?: any;
  logs?: string[];
  schema?: any;
  entry?: any;
  error?: string;
}

const localRoutes: CustomRoute[] = [];

export class CustomRouteService {
  /**
   * List all routes for a store ordered by priority descending.
   */
  public static async listRoutes(storeId: string): Promise<CustomRoute[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabaseAdmin
          .from('store_custom_routes')
          .select('*')
          .eq('store_id', storeId)
          .order('priority', { ascending: false });

        if (!error && data) return data.map(this.mapRow);
      } catch (err) {
        logger.warn('CustomRouteService: remote list failed', { err });
      }
    }

    if (!db.customRoutes) db.customRoutes = [];
    const combined = [...localRoutes, ...db.customRoutes];
    const unique = new Map<string, CustomRoute>();
    for (const r of combined) {
      if (r.storeId === storeId) {
        unique.set(r.id, r);
      }
    }

    return Array.from(unique.values()).sort((a, b) => b.priority - a.priority);
  }

  /**
   * Get single route by ID.
   */
  public static async getRoute(storeId: string, routeId: string): Promise<CustomRoute | null> {
    const routes = await this.listRoutes(storeId);
    return routes.find((r) => r.id === routeId) || null;
  }

  /**
   * Match a request path against a pattern.
   * Supports:
   *   - Exact: /about === /about
   *   - Next.js segments: /blogs/[slug] -> { slug: "..." }
   *   - Colon segments: /blogs/:slug -> { slug: "..." }
   *   - Wildcards: /legacy/* -> { wildcard: "..." }
   */
  public static matchPattern(
    pattern: string,
    path: string
  ): { matches: boolean; params: Record<string, string>; specificity: number } {
    const normPattern = this.normalizePath(pattern);
    const normPath = this.normalizePath(path);

    // 1. Exact match
    if (normPattern === normPath) {
      return { matches: true, params: {}, specificity: 100 };
    }

    const patternSegments = normPattern.split('/').filter(Boolean);
    const pathSegments = normPath.split('/').filter(Boolean);

    // 2. Wildcard prefix match, e.g. /legacy/*
    if (normPattern.endsWith('/*')) {
      const prefix = normPattern.slice(0, -2);
      if (normPath === prefix || normPath.startsWith(prefix + '/')) {
        const remainder = normPath.slice(prefix.length).replace(/^\//, '');
        return {
          matches: true,
          params: { wildcard: remainder },
          specificity: 30 + patternSegments.length,
        };
      }
    }

    // 3. Dynamic segments, e.g. /blogs/[slug] or /blogs/:slug
    if (patternSegments.length !== pathSegments.length) {
      return { matches: false, params: {}, specificity: 0 };
    }

    const params: Record<string, string> = {};
    let specificity = 0;

    for (let i = 0; i < patternSegments.length; i++) {
      const pSeg = patternSegments[i];
      const actualSeg = pathSegments[i];

      // Next.js segment [slug]
      if (pSeg.startsWith('[') && pSeg.endsWith(']')) {
        const paramName = pSeg.slice(1, -1);
        params[paramName] = decodeURIComponent(actualSeg);
        specificity += 10;
      }
      // Colon segment :slug
      else if (pSeg.startsWith(':')) {
        const paramName = pSeg.slice(1);
        params[paramName] = decodeURIComponent(actualSeg);
        specificity += 10;
      }
      // Exact segment
      else if (pSeg === actualSeg) {
        specificity += 20;
      } else {
        return { matches: false, params: {}, specificity: 0 };
      }
    }

    return { matches: true, params, specificity };
  }

  /**
   * Resolve a path to the best matching active custom route for a store.
   * Evaluates highest priority routes first, resolving conflicts cleanly.
   */
  public static async resolveRoute(storeId: string, requestPath: string): Promise<RouteMatchResult | null> {
    const routes = await this.listRoutes(storeId);
    const activeRoutes = routes.filter((r) => r.isActive);

    const candidateMatches: RouteMatchResult[] = [];

    for (const route of activeRoutes) {
      const patternToTest = route.pattern || route.fromPath;
      const match = this.matchPattern(patternToTest, requestPath);
      if (match.matches) {
        candidateMatches.push({
          ...route,
          matches: true,
          params: match.params,
          specificity: match.specificity,
        });
      }
    }

    if (candidateMatches.length === 0) return null;

    // Sort by priority descending, then specificity descending
    candidateMatches.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return b.specificity - a.specificity;
    });

    return candidateMatches[0];
  }

  /**
   * Execute or render the target of a resolved route.
   * Handles page resolution, serverless function invocation, redirect generation, and content type loading.
   */
  public static async executeRoute(
    storeId: string,
    requestPath: string,
    context: RouteExecutionContext = {}
  ): Promise<RouteExecutionResult> {
    const match = await this.resolveRoute(storeId, requestPath);
    if (!match) {
      return { matched: false, statusCode: 404, error: 'Route not found' };
    }

    // Auth gate check
    if (match.authRequired && !context.isAuthenticated) {
      return {
        matched: true,
        statusCode: 401,
        requiresAuth: true,
        route: match,
        params: match.params,
        error: 'Authentication required to access this route',
      };
    }

    const targetType = match.targetType || match.type;
    const target = match.target || match.toTarget;

    switch (targetType) {
      case 'redirect': {
        // Interpolate any dynamic parameter in destination target
        let redirectUrl = target;
        for (const [key, val] of Object.entries(match.params)) {
          redirectUrl = redirectUrl.replace(new RegExp(`\\[${key}\\]`, 'g'), val);
          redirectUrl = redirectUrl.replace(new RegExp(`:${key}`, 'g'), val);
        }

        const statusCode = match.statusCode || match.redirectStatus || 302;
        return {
          matched: true,
          statusCode,
          targetType: 'redirect',
          redirectUrl,
          route: match,
          params: match.params,
        };
      }

      case 'page': {
        const page = StorePageEditorService.getPage(storeId, target);
        if (!page) {
          return {
            matched: true,
            statusCode: 404,
            targetType: 'page',
            route: match,
            error: `Target page "${target}" not found.`,
          };
        }
        return {
          matched: true,
          statusCode: match.statusCode || 200,
          targetType: 'page',
          page,
          route: match,
          params: match.params,
        };
      }

      case 'function':
      case 'api': {
        // Search function by ID or name
        let fn = await StoreFunctionService.getFunction(storeId, target);
        if (!fn) {
          const allFns = await StoreFunctionService.listFunctions(storeId);
          fn = allFns.find((f) => f.name === target) || null;
        }

        if (!fn) {
          return {
            matched: true,
            statusCode: 404,
            targetType: 'function',
            route: match,
            error: `Target function "${target}" not found.`,
          };
        }

        const execResult = await StoreFunctionService.executeFunction(storeId, fn.id, {
          ...(context.body || {}),
          params: match.params,
          query: context.query || {},
          user: context.user,
        });

        return {
          matched: true,
          statusCode: execResult.success ? (match.statusCode || 200) : 500,
          targetType: 'function',
          output: execResult.output,
          logs: execResult.logs,
          route: match,
          params: match.params,
        };
      }

      case 'content_type': {
        // Find schema by id or slug
        const schema = await CustomSchemaService.getSchema(storeId, target);
        if (!schema) {
          return {
            matched: true,
            statusCode: 404,
            targetType: 'content_type',
            route: match,
            error: `Content schema "${target}" not found.`,
          };
        }

        let entry: any = null;
        const entrySlug = match.params.slug || match.params.entrySlug || match.params.id;
        if (entrySlug) {
          const records = await CustomSchemaService.listRecords(storeId, schema.id);
          entry = records.find((r) => r.slug === entrySlug || r.id === entrySlug) || null;
        }

        return {
          matched: true,
          statusCode: entry ? (match.statusCode || 200) : 404,
          targetType: 'content_type',
          schema,
          entry,
          route: match,
          params: match.params,
        };
      }

      case 'proxy':
      default: {
        return {
          matched: true,
          statusCode: match.statusCode || 200,
          targetType,
          redirectUrl: target,
          route: match,
          params: match.params,
        };
      }
    }
  }

  /**
   * Create a new custom route.
   */
  public static async createRoute(
    storeId: string,
    params: {
      pattern?: string;
      fromPath?: string;
      target?: string;
      toTarget?: string;
      targetType?: CustomRouteType;
      type?: CustomRouteType;
      statusCode?: number;
      redirectStatus?: 301 | 302;
      authRequired?: boolean;
      isActive?: boolean;
      priority?: number;
      createdBy?: string;
    }
  ): Promise<CustomRoute> {
    const rawPattern = params.pattern || params.fromPath || '/';
    const pattern = this.normalizePath(rawPattern);
    const target = params.target || params.toTarget || '';
    const targetType: CustomRouteType = params.targetType || params.type || 'page';
    const statusCode =
      params.statusCode ??
      (params.redirectStatus ?? (targetType === 'redirect' ? 302 : 200));
    const redirectStatus: 301 | 302 | undefined =
      targetType === 'redirect' ? ((statusCode === 301 ? 301 : 302) as 301 | 302) : undefined;
    const authRequired = params.authRequired ?? false;
    const priority = params.priority ?? 0;
    const isActive = params.isActive !== false;

    // Check for conflict on identical pattern
    const existing = await this.listRoutes(storeId);
    const conflict = existing.find((r) => (r.pattern || r.fromPath) === pattern);
    if (conflict) {
      throw new Error(`A route for path "${pattern}" already exists (id: ${conflict.id}).`);
    }

    const routeId = `route_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();

    const route: CustomRoute = {
      id: routeId,
      storeId,
      pattern,
      fromPath: pattern,
      target,
      toTarget: target,
      targetType,
      type: targetType,
      statusCode,
      redirectStatus,
      authRequired,
      priority,
      isActive,
      createdAt: now,
      updatedAt: now,
      createdBy: params.createdBy || 'seller',
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('store_custom_routes').insert(this.toRow(route));
      } catch (err) {
        logger.warn('CustomRouteService: remote insert failed', { err });
      }
    }

    if (!db.customRoutes) db.customRoutes = [];
    db.customRoutes.unshift(route);
    db.save();

    localRoutes.unshift(route);

    await emit('route.created' as any, {
      storeId,
      routeId: route.id,
      pattern: route.pattern,
      targetType: route.targetType,
    });

    return route;
  }

  /**
   * Update an existing route.
   */
  public static async updateRoute(
    storeId: string,
    routeId: string,
    updates: Partial<{
      pattern?: string;
      fromPath?: string;
      target?: string;
      toTarget?: string;
      targetType?: CustomRouteType;
      type?: CustomRouteType;
      statusCode?: number;
      redirectStatus?: 301 | 302;
      authRequired?: boolean;
      isActive?: boolean;
      priority?: number;
    }>
  ): Promise<CustomRoute> {
    const route = await this.getRoute(storeId, routeId);
    if (!route) throw new Error(`Route "${routeId}" not found.`);

    let pattern = route.pattern;
    if (updates.pattern || updates.fromPath) {
      pattern = this.normalizePath((updates.pattern || updates.fromPath)!);
      const conflict = (await this.listRoutes(storeId)).find(
        (r) => (r.pattern === pattern || r.fromPath === pattern) && r.id !== routeId
      );
      if (conflict) {
        throw new Error(`Path "${pattern}" is already taken by route ${conflict.id}.`);
      }
    }

    const target = updates.target || updates.toTarget || route.target;
    const targetType = updates.targetType || updates.type || route.targetType;
    const statusCode =
      updates.statusCode ??
      (updates.redirectStatus ?? (targetType === 'redirect' ? (route.statusCode || 302) : route.statusCode || 200));
    const redirectStatus: 301 | 302 | undefined =
      targetType === 'redirect' ? ((statusCode === 301 ? 301 : 302) as 301 | 302) : undefined;

    const now = new Date().toISOString();
    const updated: CustomRoute = {
      ...route,
      pattern,
      fromPath: pattern,
      target,
      toTarget: target,
      targetType,
      type: targetType,
      statusCode,
      redirectStatus,
      authRequired: updates.authRequired ?? route.authRequired,
      priority: updates.priority ?? route.priority,
      isActive: updates.isActive ?? route.isActive,
      updatedAt: now,
    };

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('store_custom_routes')
          .update(this.toRow(updated))
          .eq('id', routeId)
          .eq('store_id', storeId);
      } catch (err) {
        logger.warn('CustomRouteService: remote update failed', { err });
      }
    }

    if (!db.customRoutes) db.customRoutes = [];
    const dbIdx = db.customRoutes.findIndex((r: any) => r.id === routeId);
    if (dbIdx !== -1) db.customRoutes[dbIdx] = updated;
    db.save();

    const localIdx = localRoutes.findIndex((r) => r.id === routeId);
    if (localIdx !== -1) localRoutes[localIdx] = updated;

    return updated;
  }

  /**
   * Delete a route by ID.
   */
  public static async deleteRoute(storeId: string, routeId: string): Promise<void> {
    const route = await this.getRoute(storeId, routeId);
    if (!route) throw new Error(`Route "${routeId}" not found.`);

    if (isSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('store_custom_routes')
          .delete()
          .eq('id', routeId)
          .eq('store_id', storeId);
      } catch (err) {
        logger.warn('CustomRouteService: remote delete failed', { err });
      }
    }

    if (!db.customRoutes) db.customRoutes = [];
    db.customRoutes = db.customRoutes.filter((r: any) => r.id !== routeId);
    db.save();

    const idx = localRoutes.findIndex((r) => r.id === routeId);
    if (idx !== -1) localRoutes.splice(idx, 1);

    await emit('route.deleted' as any, { storeId, routeId });
  }

  public static normalizePath(p: string): string {
    return '/' + p.replace(/^\/+|\/+$/g, '');
  }

  private static mapRow(row: any): CustomRoute {
    const pattern = row.pattern || row.from_path;
    const target = row.target || row.to_target;
    const targetType = row.target_type || row.type;
    const statusCode = row.status_code || row.redirect_status || 200;

    return {
      id: row.id,
      storeId: row.store_id,
      pattern,
      fromPath: pattern,
      target,
      toTarget: target,
      targetType,
      type: targetType,
      statusCode,
      redirectStatus: row.redirect_status,
      authRequired: row.auth_required ?? false,
      isActive: row.is_active,
      priority: row.priority ?? 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.created_by,
    };
  }

  private static toRow(r: CustomRoute): Record<string, any> {
    return {
      id: r.id,
      store_id: r.storeId,
      pattern: r.pattern,
      from_path: r.pattern,
      target: r.target,
      to_target: r.target,
      target_type: r.targetType,
      type: r.targetType,
      status_code: r.statusCode,
      redirect_status: r.redirectStatus,
      auth_required: r.authRequired,
      is_active: r.isActive,
      priority: r.priority,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
      created_by: r.createdBy,
    };
  }
}
