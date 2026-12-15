/**
 * Flow 24: Storefront Rendering API Routes
 *
 * Publicly accessible routes for:
 * - Rendering published storefront pages (ISR cached HTML or JSON metadata)
 * - Dynamic route matching (pages, products, custom routes, redirects, 404)
 * - On-demand ISR cache revalidation
 * - Selective catalog fetching (products & collections)
 */

import { Router, Request, Response } from 'express';
import { StorefrontRenderingService } from '../services/storefrontRenderingService.js';
import {
  renderStorefrontRequestSchema,
  revalidateStorefrontRequestSchema,
} from '../schemas/storefrontRenderingSchemas.js';

export const storefrontRoutes = Router();

/**
 * GET /api/storefront/:identifier/render
 * Public endpoint to render a storefront page by store slug, ID, or domain.
 * Query options:
 *   - path: Route to render (e.g. "/", "/about", "/products/prod_1")
 *   - device: "desktop" | "tablet" | "mobile"
 *   - bypassCache: "true" | "false"
 *   - format: "html" | "json"
 */
storefrontRoutes.get('/:identifier/render', async (req: Request, res: Response) => {
  try {
    const identifier = String(req.params.identifier);
    const path = typeof req.query.path === 'string' ? req.query.path : '/';
    const device = (req.query.device as any) || 'desktop';
    const bypassCache = req.query.bypassCache === 'true' || req.query.bypassCache === '1';

    const parseRes = renderStorefrontRequestSchema.safeParse({ path, device, bypassCache });
    if (!parseRes.success) {
      return res.status(400).json({ success: false, error: 'Invalid render options', details: parseRes.error.flatten() });
    }

    const result = await StorefrontRenderingService.renderStorefrontPage(identifier, parseRes.data.path, {
      device: parseRes.data.device,
      bypassCache: parseRes.data.bypassCache,
    });

    // Handle redirects
    if (result.redirectUrl) {
      if (req.query.format === 'html' || req.accepts('html')) {
        return res.redirect(result.statusCode, result.redirectUrl);
      }
      return res.status(result.statusCode).json({ success: true, ...result });
    }

    if (req.query.format === 'html') {
      res.setHeader('X-Cache-Status', result.isCached ? 'HIT' : 'MISS');
      res.setHeader('Cache-Control', `public, max-age=${result.revalidateSeconds || 60}, s-maxage=60, stale-while-revalidate=30`);
      return res.status(result.statusCode).type('html').send(result.html);
    }

    res.setHeader('X-Cache-Status', result.isCached ? 'HIT' : 'MISS');
    return res.status(result.statusCode).json({
      success: result.statusCode < 400,
      ...result,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/storefront/:identifier/html
 * Direct HTML preview rendering with ISR headers.
 */
storefrontRoutes.get('/:identifier/html', async (req: Request, res: Response) => {
  try {
    const identifier = String(req.params.identifier);
    const path = typeof req.query.path === 'string' ? req.query.path : '/';
    const device = (req.query.device as any) || 'desktop';
    const bypassCache = req.query.bypassCache === 'true' || req.query.bypassCache === '1';

    const result = await StorefrontRenderingService.renderStorefrontPage(identifier, path, {
      device,
      bypassCache,
    });

    if (result.redirectUrl) {
      return res.redirect(result.statusCode, result.redirectUrl);
    }

    res.setHeader('X-Cache-Status', result.isCached ? 'HIT' : 'MISS');
    res.setHeader('Cache-Control', `public, max-age=${result.revalidateSeconds || 60}, s-maxage=60, stale-while-revalidate=30`);
    return res.status(result.statusCode).type('html').send(result.html);
  } catch (err: any) {
    return res.status(500).type('html').send(`<h1>Storefront Error</h1><p>${err.message}</p>`);
  }
});

/**
 * POST /api/storefront/:identifier/revalidate
 * Invalidate ISR page cache on publish or programmatic update.
 */
storefrontRoutes.post('/:identifier/revalidate', async (req: Request, res: Response) => {
  try {
    const identifier = String(req.params.identifier);
    const store = StorefrontRenderingService.resolveStore(identifier);
    if (!store) {
      return res.status(404).json({ success: false, error: `Store "${identifier}" not found.` });
    }

    const parseRes = revalidateStorefrontRequestSchema.safeParse(req.body || {});
    const paths = parseRes.success ? parseRes.data.paths : undefined;

    const count = StorefrontRenderingService.revalidateStore(store.id, paths);

    return res.json({
      success: true,
      revalidated: true,
      storeId: store.id,
      storeSlug: store.slug,
      invalidatedEntriesCount: count,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/storefront/:identifier/catalog
 * Selectively cached catalog data for the storefront.
 */
storefrontRoutes.get('/:identifier/catalog', async (req: Request, res: Response) => {
  try {
    const identifier = String(req.params.identifier);
    const store = StorefrontRenderingService.resolveStore(identifier);
    if (!store) {
      return res.status(404).json({ success: false, error: `Store "${identifier}" not found.` });
    }

    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const limit = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 20;

    const products = StorefrontRenderingService.getProductsSelective(store.id, category, limit);
    const collections = StorefrontRenderingService.getCollectionsSelective(store.id);

    return res.json({
      success: true,
      storeId: store.id,
      products,
      collections,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

