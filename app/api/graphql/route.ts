import { NextRequest, NextResponse } from 'next/server';
import { CollectionService } from '@/src/services/collectionService';
import { CollectionSortOrder } from '@/src/db/schema';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { query, variables } = await req.json();
    if (!query) {
      return NextResponse.json({ errors: [{ message: 'GraphQL query is required.' }] }, { status: 400 });
    }

    // 1. GetCollectionDetail query
    if (query.includes('GetCollectionDetail') || query.includes('collection(id:')) {
      const rawId = variables?.id || '646427509108';
      const cleanId = String(rawId).replace(/^gid:\/\/shopify\/Collection\//, '');
      const first = Math.max(10, Math.min(250, Number(variables?.first) || 60));
      const sortKey = (variables?.sortKey as CollectionSortOrder) || 'BEST_SELLING';
      const queryString = variables?.query || '';

      const collection = CollectionService.getCollection(cleanId);
      if (!collection) {
        return NextResponse.json({ data: { collection: null } });
      }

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

      return NextResponse.json({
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
        return NextResponse.json({
          data: {
            collectionUpdate: {
              collection: null,
              userErrors: [{ field: ['id'], message: `Collection with id ${input.id} was not found.` }],
            },
          },
        });
      }

      return NextResponse.json({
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

    return NextResponse.json({ errors: [{ message: 'Unsupported GraphQL operation.' }] }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ errors: [{ message: err.message || 'Internal GraphQL error' }] }, { status: 500 });
  }
}
