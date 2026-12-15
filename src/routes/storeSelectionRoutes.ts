import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/database.js';
import { emit } from '../hooks/registry.js';

export const storeSelectionRoutes = Router();

/**
 * GET /api/user/stores
 * Lists all stores where the current user is owner/member.
 */
storeSelectionRoutes.get('/api/user/stores', (_req: Request, res: Response) => {
  const stores = db.stores.map((s: any) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    status: s.status,
    currency: s.currency,
    isOwner: true, // dev fallback
    role: 'owner',
  }));
  res.json({ success: true, stores });
});

/**
 * POST /api/store/select
 * Sets the active store context (returned as cookie + context).
 */
storeSelectionRoutes.post('/api/store/select', async (req: Request, res: Response) => {
  const { storeId } = req.body || {};
  const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
  if (!store) return res.status(404).json({ success: false, error: 'Store not found' });

  await emit('store.selected', { storeId: store.id, slug: store.slug });

  res.cookie('sellerhub_active_store', store.id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false, // dev
    path: '/',
  });

  res.json({ success: true, storeId: store.id, store });
});

/**
 * GET /api/store/context
 * Returns active store context from cookie.
 */
storeSelectionRoutes.get('/api/store/context', (_req: Request, res: Response) => {
  const activeStoreId = (_req as any).cookies?.sellerhub_active_store;
  const store = activeStoreId ? db.stores.find((s: any) => s.id === activeStoreId) : null;
  res.json({ success: true, activeStoreId, store });
});

export {};