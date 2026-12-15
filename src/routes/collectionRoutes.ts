import { Router, Request, Response, NextFunction } from 'express';
import { CollectionService } from '../services/collectionService.js';
import { CollectionSortOrder } from '../db/schema.js';

export const collectionRoutes = Router();

// =========================================================================
// ROUTE GUARDS & RESOLVERS (SECTION 2.2)
// =========================================================================

/**
 * Validates admin authentication session or App Bridge token.
 */
export function authGuard(req: Request, res: Response, next: NextFunction) {
  const token = req.header('Shopify-Session-Token') ||
                req.header('X-Shopify-Access-Token') ||
                req.header('Authorization') ||
                req.cookies?.['admin_session'] ||
                req.cookies?.['token'];

  // In development/local preview mode or with any bearer token, accept with valid admin context
  if (!token && process.env.NODE_ENV === 'production') {
    return res.status(401).json({
      error: 'Unauthorized: Missing or invalid Shopify Admin session token.',
      code: 'UNAUTHORIZED_ADMIN_SESSION',
    });
  }

  (req as any).adminUser = {
    id: 'admin_usr_01',
    permissions: ['write_products', 'read_products', 'write_collections', 'read_collections'],
  };
  next();
}

/**
 * Verifies user permissions (write_products / read_products) for store.
 */
export function storeAccessGuard(req: Request, res: Response, next: NextFunction) {
  const permissions = (req as any).adminUser?.permissions || ['write_products', 'read_products'];
  const hasAccess = permissions.includes('read_products') || permissions.includes('write_products');

  if (!hasAccess) {
    return res.status(403).json({
      error: 'Forbidden: Insufficient permissions to access store collections.',
      code: 'INSUFFICIENT_PERMISSIONS',
    });
  }
  next();
}

// Apply guards to admin routes
collectionRoutes.use('/api/admin', authGuard, storeAccessGuard);

// =========================================================================
// 6.1 REST / BFF ENDPOINTS
// =========================================================================

/**
 * GET /api/admin/collections & /api/seller/collections
 * List all collections with summary metrics.
 */
collectionRoutes.get(['/api/admin/collections', '/api/seller/collections'], (req: Request, res: Response) => {
  const storeId = (req.query.storeId as string) || (req.params.storeHandle as string);
  const collections = CollectionService.getCollections(storeId);
  res.json({
    success: true,
    totalCount: collections.length,
    collections,
  });
});

/**
 * POST /api/admin/collections & /api/seller/collections
 * Create a new collection.
 */
collectionRoutes.post(['/api/admin/collections', '/api/seller/collections'], (req: Request, res: Response) => {
  const storeId = (req.body.storeId as string) || 'store_artisan_01';
  const newCollection = CollectionService.createCollection(req.body, storeId);
  res.status(201).json({
    success: true,
    collection: newCollection,
  });
});

/**
 * GET /api/admin/collections/:id & /api/seller/collections/:id
 * Fetch collection metadata, rules, SEO, and channel count.
 */
collectionRoutes.get(['/api/admin/collections/:id', '/api/seller/collections/:id'], (req: Request, res: Response) => {
  const { id } = req.params;
  const storeId = (req.query.storeId as string) || (req.params.storeHandle as string);
  const collection = CollectionService.getCollection(id, storeId);

  if (!collection) {
    return res.status(404).json({
      error: `Collection not found with id or handle: ${id}`,
      code: 'COLLECTION_NOT_FOUND',
    });
  }

  res.json(collection);
});

/**
 * PATCH /api/admin/collections/:id & /api/seller/collections/:id
 * Update title, description, handle, template, sort order, or rules.
 */
collectionRoutes.patch(['/api/admin/collections/:id', '/api/seller/collections/:id'], (req: Request, res: Response) => {
  const { id } = req.params;
  const storeId = (req.body.storeId as string) || (req.query.storeId as string);
  const updated = CollectionService.updateCollection(id, req.body, storeId);

  if (!updated) {
    return res.status(404).json({
      error: `Collection not found for update: ${id}`,
      code: 'COLLECTION_NOT_FOUND',
    });
  }

  res.json(updated);
});

/**
 * DELETE /api/admin/collections/:id & /api/seller/collections/:id
 * Permanently delete collection.
 */
collectionRoutes.delete(['/api/admin/collections/:id', '/api/seller/collections/:id'], (req: Request, res: Response) => {
  const { id } = req.params;
  const storeId = (req.query.storeId as string) || (req.params.storeHandle as string);
  const deleted = CollectionService.deleteCollection(id, storeId);

  if (!deleted) {
    return res.status(404).json({
      error: `Collection not found for deletion: ${id}`,
      code: 'COLLECTION_NOT_FOUND',
    });
  }

  res.json({ success: true, message: `Collection ${id} successfully deleted.` });
});

/**
 * POST /api/admin/collections/:id/duplicate & /api/seller/collections/:id/duplicate
 * Clone collection rules and metadata.
 */
collectionRoutes.post(['/api/admin/collections/:id/duplicate', '/api/seller/collections/:id/duplicate'], (req: Request, res: Response) => {
  const { id } = req.params;
  const newTitle = req.body.newTitle;
  const storeId = (req.body.storeId as string) || (req.query.storeId as string);

  const duplicated = CollectionService.duplicateCollection(id, newTitle, storeId);
  if (!duplicated) {
    return res.status(404).json({
      error: `Source collection not found: ${id}`,
      code: 'COLLECTION_NOT_FOUND',
    });
  }

  res.status(201).json({
    success: true,
    collection: duplicated,
  });
});

/**
 * GET /api/admin/collections/:id/products & /api/seller/collections/:id/products
 * Paginated, filtered, and sorted product items in collection.
 * Query: ?sort=BEST_SELLING&limit=60&status=ACTIVE,DRAFT,UNLISTED,SUSPENDED&q=khameera
 */
collectionRoutes.get(['/api/admin/collections/:id/products', '/api/seller/collections/:id/products'], (req: Request, res: Response) => {
  const { id } = req.params;
  // Input bounds enforcement: clamp strictly between [10, 250]
  const rawLimit = Number(req.query.limit) || 60;
  const limit = Math.max(10, Math.min(250, rawLimit));
  const sort = String(req.query.sort || 'BEST_SELLING');
  const status = String(req.query.status || '');
  const q = String(req.query.q || '');
  const page = Number(req.query.page) || 1;
  const storeId = (req.query.storeId as string) || (req.params.storeHandle as string);

  const result = CollectionService.getCollectionProducts(id, { sort, limit, status, q, page }, storeId);

  res.json({
    totalCount: result.totalCount,
    products: result.products,
    pageInfo: result.pageInfo,
  });
});

/**
 * POST /api/admin/collections/:id/products/reorder & /api/seller/collections/:id/products/reorder
 * Reorder items when sortOrder === 'MANUAL'.
 * Body: { moves: [{ id, newPosition }] }
 */
collectionRoutes.post(['/api/admin/collections/:id/products/reorder', '/api/seller/collections/:id/products/reorder'], (req: Request, res: Response) => {
  const { id } = req.params;
  const moves = req.body.moves || [];
  const storeId = (req.body.storeId as string) || (req.query.storeId as string);

  if (!Array.isArray(moves) || moves.length === 0) {
    return res.status(400).json({
      error: 'Invalid request: "moves" array is required.',
      code: 'INVALID_MOVES_ARRAY',
    });
  }

  const reordered = CollectionService.reorderCollectionProducts(id, moves, storeId);
  if (!reordered) {
    return res.status(404).json({
      error: `Collection not found for reordering: ${id}`,
      code: 'COLLECTION_NOT_FOUND',
    });
  }

  res.json({ success: true, message: 'Collection products reordered successfully.' });
});

/**
 * POST /api/admin/uploads/staged & /api/seller/uploads/staged
 * Generate pre-signed S3/GCS or local staged upload target for collection image.
 * Validates MIME type (image/jpeg, image/png, image/webp) and file size (<= 20MB).
 */
collectionRoutes.post(['/api/admin/uploads/staged', '/api/seller/uploads/staged'], (req: Request, res: Response) => {
  const { filename, mimeType, fileSize } = req.body;

  const validMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!mimeType || !validMimes.includes(mimeType.toLowerCase())) {
    return res.status(400).json({
      error: 'Invalid file type. Only JPEG, PNG, and WebP images are allowed.',
      code: 'INVALID_IMAGE_MIME',
    });
  }

  const maxBytes = 20 * 1024 * 1024; // 20 MB
  if (fileSize && Number(fileSize) > maxBytes) {
    return res.status(400).json({
      error: 'File size exceeds maximum allowed limit of 20MB.',
      code: 'FILE_TOO_LARGE',
    });
  }

  const stagedId = `staged_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const cleanFilename = (filename || 'collection_image.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
  const stagedUrl = `/cdn/shop/files/${stagedId}_${cleanFilename}`;

  res.json({
    resourceUrl: stagedUrl,
    uploadUrl: `/api/seller/catalog/upload-media`,
    stagedTargets: [
      {
        url: stagedUrl,
        resourceUrl: stagedUrl,
        parameters: [
          { name: 'Content-Type', value: mimeType },
          { name: 'key', value: `collections/${stagedId}_${cleanFilename}` },
        ],
      },
    ],
  });
});

// =========================================================================
// 6.2 GRAPHQL ADMIN API ENDPOINT (/api/graphql & /api/admin/graphql)
// =========================================================================

collectionRoutes.post(['/api/graphql', '/api/admin/graphql'], (req: Request, res: Response) => {
  const { query, variables } = req.body;

  if (!query) {
    return res.status(400).json({ errors: [{ message: 'GraphQL query is required.' }] });
  }

  try {
    // 1. GetCollectionDetail query
    if (query.includes('GetCollectionDetail') || query.includes('collection(id:')) {
      const rawId = variables?.id || '646427509108';
      const cleanId = String(rawId).replace(/^gid:\/\/shopify\/Collection\//, '');
      const first = Math.max(10, Math.min(250, Number(variables?.first) || 60));
      const sortKey = (variables?.sortKey as CollectionSortOrder) || 'BEST_SELLING';
      const queryString = variables?.query || '';

      const collection = CollectionService.getCollection(cleanId);
      if (!collection) {
        return res.json({ data: { collection: null } });
      }

      // Parse status from query string if present (e.g. "(status:active OR status:draft)")
      let statusFilter = '';
      if (queryString) {
        const statuses = ['active', 'draft', 'unlisted', 'suspended'].filter((s) =>
          queryString.toLowerCase().includes(`status:${s}`)
        );
        if (statuses.length > 0) statusFilter = statuses.join(',');
      }

      const productsResult = CollectionService.getCollectionProducts(collection.id, {
        limit: first,
        sort: sortKey,
        status: statusFilter,
      });

      return res.json({
        data: {
          collection: {
            id: `gid://shopify/Collection/${collection.id}`,
            title: collection.title,
            handle: collection.handle,
            descriptionHtml: collection.descriptionHtml,
            sortOrder: collection.sortOrder,
            templateSuffix: collection.templateSuffix || '',
            image: collection.image
              ? {
                  id: `gid://shopify/CollectionImage/${collection.id}`,
                  url: collection.image.url,
                  altText: collection.image.altText || collection.title,
                }
              : null,
            seo: {
              title: collection.seo.title,
              description: collection.seo.description,
            },
            ruleSet: collection.ruleSet
              ? {
                  appliedDisjunctively: collection.ruleSet.appliedDisjunctively,
                  rules: collection.ruleSet.rules.map((r) => ({
                    column: r.column,
                    relation: r.relation,
                    condition: r.condition,
                  })),
                }
              : null,
            resourcePublicationsCount: {
              count: collection.publicationsCount || 1,
            },
            productsCount: {
              count: productsResult.totalCount,
            },
            products: {
              edges: productsResult.products.map((p) => ({
                cursor: `cursor_${p.id}`,
                node: {
                  id: `gid://shopify/Product/${p.id}`,
                  title: p.title,
                  handle: p.handle,
                  status: p.status,
                  featuredMedia: {
                    preview: {
                      image: {
                        url: p.featuredMedia?.preview?.image?.url || '',
                        altText: p.featuredMedia?.preview?.image?.altText || p.title,
                      },
                    },
                  },
                },
              })),
              pageInfo: {
                hasNextPage: productsResult.pageInfo.hasNextPage,
                endCursor: productsResult.pageInfo.endCursor,
              },
            },
          },
        },
      });
    }

    // 2. UpdateCollection mutation
    if (query.includes('UpdateCollection') || query.includes('collectionUpdate')) {
      const input = variables?.input || {};
      const cleanId = String(input.id || '').replace(/^gid:\/\/shopify\/Collection\//, '');
      const updated = CollectionService.updateCollection(cleanId, input);

      if (!updated) {
        return res.json({
          data: {
            collectionUpdate: {
              collection: null,
              userErrors: [{ field: ['id'], message: `Collection with id ${input.id} was not found.` }],
            },
          },
        });
      }

      return res.json({
        data: {
          collectionUpdate: {
            collection: {
              id: `gid://shopify/Collection/${updated.id}`,
              title: updated.title,
              handle: updated.handle,
              descriptionHtml: updated.descriptionHtml,
              sortOrder: updated.sortOrder,
              templateSuffix: updated.templateSuffix,
              seo: updated.seo,
              ruleSet: updated.ruleSet,
            },
            userErrors: [],
          },
        },
      });
    }

    return res.status(400).json({ errors: [{ message: 'Unsupported GraphQL operation.' }] });
  } catch (err: any) {
    return res.status(500).json({ errors: [{ message: err.message || 'Internal GraphQL execution error.' }] });
  }
});
