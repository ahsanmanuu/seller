import { Request, Response, NextFunction } from 'express';
import { db } from '../db/database.js';
import { isSupabaseConfigured, supabaseAdmin } from '../services/supabaseService.js';

export type TenantRole = 'owner' | 'admin' | 'staff' | 'viewer';

export interface TenantContext {
  storeId: string;
  store: any;
  userId?: string;
  role: TenantRole;
  permissions: {
    catalog: boolean;
    orders: boolean;
    customers: boolean;
    settings: boolean;
    builder: boolean;
    finances: boolean;
  };
  isOwner: boolean;
  isAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
    }
  }
}

const ROLE_HIERARCHY: Record<TenantRole, number> = {
  viewer: 1,
  staff: 2,
  admin: 3,
  owner: 4
};

const NON_STORE_PATH_PREFIXES = new Set([
  'auth',
  'check-exists',
  'register',
  'onboarding',
  'context',
  'store',
  'settings',
  'stores',
  'orders',
  'catalog',
  'customers',
  'preferences',
  'integrations',
  'theme',
  'theme-files',
  'live-location',
  'notifications',
  'products',
  'shipments',
  'transactions',
  'discounts',
  'api',
]);

const STORE_ID_SECOND_SEGMENT_PREFIXES = new Set(['project', 'render', 'ai-config', 'schemas', 'flows', 'functions', 'hooks', 'routes']);

function decodePathSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function storeIdFromPath(pathname: string): string | null {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;
  const [first, second, third] = segments;
  if (STORE_ID_SECOND_SEGMENT_PREFIXES.has(first) && second) {
    return decodePathSegment(second);
  }
  if (first === 'store' && second && third && ['apply', 'customize', 'active'].includes(third)) {
    return decodePathSegment(second);
  }
  if (!NON_STORE_PATH_PREFIXES.has(first)) {
    return decodePathSegment(first);
  }
  return null;
}

export function resolveStoreIdFromRequest(req: Request): string | null {
  const headerStore = req.headers['x-store-id'];
  if (headerStore && typeof headerStore === 'string' && headerStore.trim()) {
    return headerStore.trim();
  }
  if (req.params?.storeId && typeof req.params.storeId === 'string' && req.params.storeId.trim()) {
    return req.params.storeId.trim();
  }
  if (req.query?.storeId && typeof req.query.storeId === 'string' && req.query.storeId.trim()) {
    return req.query.storeId.trim();
  }
  if (req.query?.store && typeof req.query.store === 'string' && req.query.store.trim()) {
    return req.query.store.trim();
  }
  const fromPath = storeIdFromPath(req.path) || storeIdFromPath(req.originalUrl || '');
  if (fromPath) {
    return fromPath;
  }
  const host = req.hostname || req.headers.host || '';
  const bareHost = host.replace(/^\[|\]$/g, '');
  const isIpAddress = /^\d{1,3}(\.\d{1,3}){3}$/.test(bareHost) || bareHost.includes(':');
  const hostParts = host.split('.');
  if (!isIpAddress && hostParts.length > 2 && hostParts[0] !== 'www' && hostParts[0] !== 'localhost' && hostParts[0] !== 'api') {
    return hostParts[0].trim();
  }
  return null;
}

export async function tenantContextMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const requestedStoreId = resolveStoreIdFromRequest(req);
    if (!requestedStoreId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required tenant store context. Provide x-store-id, a store route parameter, or storeId query parameter.'
      });
    }

    const store = db.stores.find(
      (s: any) => s.id === requestedStoreId || s.slug === requestedStoreId
    );
    if (!store) {
      return res.status(404).json({
        success: false,
        error: 'Tenant store not found for identifier "' + requestedStoreId + '".'
      });
    }
    // Canonical store id (may differ from slug used in request)
    const storeId: string = store.id;

    const auth = req.auth;
    if (!auth) {
      req.tenant = {
        storeId: store.id,
        store,
        userId: undefined,
        role: 'owner',
        permissions: {
          catalog: true,
          orders: true,
          customers: false,
          settings: false,
          builder: false,
          finances: false
        },
        isOwner: true,
        isAdmin: true
      };
      next();
      return;
    }

    const ownerId = (store as any).owner_id || (store as any).ownerId || (store as any).owner?.id;
    const ownerEmail = ((store as any).owner_email || (store as any).owner?.email || '') as string;
    const emailMatches = Boolean(
      ownerEmail && auth.email && ownerEmail.toLowerCase() === auth.email.toLowerCase()
    );

    let role: TenantRole | null = null;
    let isMember = false;

    if (ownerId === auth.userId || emailMatches || auth.provider === 'local-dev') {
      isMember = true;
      role = normalizeRole(req.headers['x-seller-role']) || normalizeRole(auth.role) || 'owner';
    } else if (isSupabaseConfigured()) {
      try {
        const { data: member } = await supabaseAdmin
          .from('store_members')
          .select('role')
          .eq('store_id', store.id)
          .eq('user_id', auth.userId)
          .eq('is_active', true)
          .single();

        const normalized = normalizeRole(member?.role);
        if (normalized) {
          role = normalized;
          isMember = true;
        }
      } catch {
        // Membership lookup failure is an authorization failure, not an anonymous fallback.
      }
    }

    if (!isMember || !role) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: you do not have access to store "' + store.id + '".',
        code: 'TENANT_FORBIDDEN'
      });
    }

    const isOwner = role === 'owner';
    const isAdmin = role === 'admin' || isOwner;

    req.tenant = {
      storeId,
      store,
      userId: auth.userId,
      role,
      permissions: {
        catalog: true,
        orders: true,
        customers: isAdmin,
        settings: isAdmin,
        builder: isAdmin,
        finances: isOwner
      },
      isOwner,
      isAdmin
    };

    next();
  } catch (error: any) {
    console.error('[TenantMiddleware] Error resolving tenant context:', error);
    next(error);
  }
}

function normalizeRole(role: unknown): TenantRole | null {
  switch (role) {
    case 'owner': return 'owner';
    case 'admin': return 'admin';
    case 'staff': return 'staff';
    case 'viewer': return 'viewer';
    default: return null;
  }
}

export function requireStoreRole(minRole: TenantRole = 'viewer') {
  return function (req: Request, res: Response, next: NextFunction) {
    if (!req.tenant || !req.tenant.role) {
      return res.status(403).json({ success: false, error: 'TENANT_FORBIDDEN' });
    }
    if (ROLE_HIERARCHY[req.tenant.role] < ROLE_HIERARCHY[minRole]) {
      return res.status(403).json({
        success: false,
        error: `Forbidden: requires role "${minRole}" or higher.`,
        code: 'INSUFFICIENT_ROLE'
      });
    }
    return next();
  };
}

export function requireStoreTenant(req: Request, res: Response, next: NextFunction) {
  if (!req.tenant || !req.tenant.storeId) {
    return res.status(400).json({ success: false, error: 'Missing tenant context' });
  }
  next();
}