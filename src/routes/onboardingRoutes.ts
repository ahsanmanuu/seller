import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../db/database.js';
import { Store } from '../db/schema.js';
import { emit } from '../hooks/registry.js';

export const onboardingRoutes = Router();

/* -------------------- schemas -------------------- */
const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
});

const storeSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  currency: z.string().default('INR'),
  timezone: z.string().default('Asia/Kolkata'),
  locale: z.string().default('en-IN'),
  logo: z.string().optional(),
});

const defaultThemes = [
  { id: 'royal-jaipur-luxe', name: 'Royal Jaipur Luxe', preset: 'Neo-Grotesque' },
];
const defaultNavigations = [
  { id: 'nav_home', label: 'Home', path: '/' },
  { id: 'nav_about', label: 'About', path: '/pages/about' },
  { id: 'nav_contact', label: 'Contact', path: '/pages/contact' },
  { id: 'nav_shipping', label: 'Shipping Policy', path: '/pages/shipping-policy' },
  { id: 'nav_privacy', label: 'Privacy Policy', path: '/pages/privacy-policy' },
];
const defaultPages = [
  { id: 'page_home', path: '/', title: 'Home', isPublished: true },
  { id: 'page_about', path: '/pages/about', title: 'About', isPublished: true },
  { id: 'page_contact', path: '/pages/contact', title: 'Contact', isPublished: true },
  { id: 'page_shipping', path: '/pages/shipping-policy', title: 'Shipping Policy', isPublished: true },
  { id: 'page_privacy', path: '/pages/privacy-policy', title: 'Privacy Policy', isPublished: true },
];

/* -------------------- helpers -------------------- */
function uniqueSlug(db: any, slug: string): string {
  let final = slug;
  let i = 1;
  while (db.stores.find((s: any) => s.slug === final)) {
    final = `${slug}-${i++}`;
  }
  return final;
}

function createDefaults(storeId: string) {
  return {
    theme: {
      id: `theme_${storeId}`,
      storeId,
      themeId: defaultThemes[0].id,
      name: defaultThemes[0].name,
      preset: defaultThemes[0].preset,
      createdAt: new Date().toISOString(),
    },
    navigations: defaultNavigations.map((n) => ({ id: `${n.id}_${storeId}`, storeId, ...(n as any) })),
    pages: defaultPages.map((p) => ({ id: `${p.id}_${storeId}`, storeId, ...(p as any) })),
  };
}

/* -------------------- Flow 1 routes -------------------- */

/**
 * POST /api/auth/signup
 * Creates auth user + profile, emits user.created, redirects to /onboarding if no store.
 */
onboardingRoutes.post('/api/auth/signup', async (req: Request, res: Response) => {
  const { ok, error } = validateObject(signupSchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });

  const { email, password, name } = req.body;

  // Simulate Supabase auth.users creation (fallback-safe)
  const userId = `usr_${Date.now().toString(36)}`;
  const user = { id: userId, email, name, role: 'owner', createdAt: new Date().toISOString() };

  await emit('user.created', { userId, email, name });

  res.json({ success: true, user, redirect: '/onboarding' });
});

/**
 * POST /api/auth/login
 * Returns session token and store list if any.
 */
onboardingRoutes.post('/api/auth/login', async (_req: Request, res: Response) => {
  const stores = db.stores.map((s: any) => ({ id: s.id, name: s.name, slug: s.slug }));
  const hasStore = stores.length > 0;
  const redirect = hasStore ? '/dashboard' : '/onboarding';
  res.json({ success: true, token: `tok_${Date.now()}`, stores, redirect, hasStore });
});

/**
 * GET /api/auth/me
 * Returns current user context (dev fallback).
 */
onboardingRoutes.get('/api/auth/me', (_req: Request, res: Response) => {
  res.json({ success: true, user: { id: 'usr_dev', email: 'dev@sellerhub.in', role: 'owner' } });
});

/**
 * POST /api/onboarding/store
 * Creates first store with defaults, emits hooks, redirects to /dashboard.
 */
onboardingRoutes.post('/api/onboarding/store', async (req: Request, res: Response) => {
  const { ok, error } = validateObject(storeSchema, req.body);
  if (!ok) return res.status(400).json({ success: false, error });

  const { name, slug: rawSlug, currency, timezone, locale, logo } = req.body;
  const slug = uniqueSlug(db, rawSlug);

  const storeId = `store_${slug}`;
  const store = {
    id: storeId,
    name,
    slug,
    currency,
    timezone,
    locale,
    logo: logo || '',
    gstin: '',
    pan: '',
    bankAccountVerified: true,
    ownerId: 'usr_dev',
    status: 'ACTIVE',
    themeId: defaultThemes[0].id,
    themeConfig: defaultThemes[0] as any,
    metrics: { totalSales: 0, totalOrders: 0, rating: 0, reviewCount: 0 },
    feedback: { overallScore: 0, totalReviews: 0 },
    createdAt: new Date().toISOString(),
  };
  db.stores.push(store as unknown as Store);

  const defaults = createDefaults(storeId);
  if (!db.themes) db.themes = [];
  if (!db.navigations) db.navigations = [];
  if (!db.pages) db.pages = [];
  db.themes.push(defaults.theme);
  defaults.navigations.forEach((n: any) => db.navigations.push(n));
  defaults.pages.forEach((p: any) => db.pages.push(p));

  db.save();

  await emit('store.created', { storeId, store });
  await emit('theme.created', { storeId, theme: defaults.theme });
  defaults.pages.forEach((p: any) => emit('page.created', { storeId, page: p }));

  res.status(201).json({
    success: true,
    store,
    defaults,
    redirect: '/dashboard',
  });
});

function validateObject(schema: z.ZodTypeAny, obj: any): { ok: boolean; error?: string } {
  try {
    schema.parse(obj);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e.errors?.map((err: any) => err.message).join(', ') };
  }
}

export {};