import { isTenantMatch } from './tenant';

export const ARTISAN_TEMPLATE_COLLECTION_IDS = new Set([
  'col_brass',
  'col_silk',
  'col_terracotta',
]);

export const ARTISAN_TEMPLATE_COLLECTION_TITLES = new Set([
  'brass & bell metal',
  'banarasi handloom',
  'banarasi handloom silk',
  'royal kundan jewelry',
  'blue pottery & ceramics',
  'jaipur blue pottery',
  'tribal woodcarving',
  'kashmir walnut woodcraft',
  'pashmina & fine wool',
  'bankura terracotta crafts',
  'dhokra tribal metallurgy',
  'cast brass & bronze',
  'heritage weaves & silks',
  'terracotta & pottery',
]);

const ARTISAN_TEMPLATE_SUBTITLES = new Set([
  'centuries of tradition categorized by ancient craft disciplines.',
]);

export function isArtisanStoreIdentity(storeMeta?: { slug?: string | null; id?: string | null } | string | null): boolean {
  if (!storeMeta) return true;
  if (typeof storeMeta === 'string') {
    return isTenantMatch('artisancrafts', storeMeta);
  }
  const slugOrId = String(storeMeta.slug || storeMeta.id || '').trim();
  if (!slugOrId) return true;
  return isTenantMatch('artisancrafts', slugOrId);
}

export function isArtisanTemplateCollection(col: any): boolean {
  if (!col || typeof col !== 'object') return false;
  const id = String(col.id || '').trim().toLowerCase();
  const title = String(col.title || '').trim().toLowerCase();
  if (id && ARTISAN_TEMPLATE_COLLECTION_IDS.has(id)) return true;
  if (title && ARTISAN_TEMPLATE_COLLECTION_TITLES.has(title)) return true;
  return false;
}

export function sanitizeCollectionPropsForStore(
  props: Record<string, any> | undefined,
  storeMeta?: { slug?: string | null; id?: string | null; name?: string | null } | string | null
): Record<string, any> {
  const safeProps = { ...(props || {}) };
  if (isArtisanStoreIdentity(storeMeta)) {
    return safeProps;
  }

  const storeName =
    typeof storeMeta === 'object' && storeMeta?.name ? String(storeMeta.name).trim() : '';

  if (Array.isArray(safeProps.collections)) {
    const filtered = safeProps.collections.filter((col: any) => !isArtisanTemplateCollection(col));
    if (filtered.length !== safeProps.collections.length) {
      safeProps.collections = filtered;
      if (filtered.length === 0) {
        safeProps.useLiveCollections = true;
      }
    }
  }

  const rawTitle = String(safeProps.title || '').trim();
  if (rawTitle === 'Curated Guild Collections') {
    safeProps.title = 'Featured Collections';
  }
  const rawHeadline = String(safeProps.headline || '').trim();
  if (rawHeadline === 'Curated Guild Collections') {
    safeProps.headline = 'Featured Collections';
  }

  const rawSub = String(safeProps.subtitle || '').trim().toLowerCase();
  if (rawSub && ARTISAN_TEMPLATE_SUBTITLES.has(rawSub)) {
    safeProps.subtitle = storeName
      ? `Explore curated categories and collections from ${storeName}.`
      : 'Explore curated categories and collections from this store.';
  }
  const rawSubHead = String(safeProps.subheadline || '').trim().toLowerCase();
  if (rawSubHead && ARTISAN_TEMPLATE_SUBTITLES.has(rawSubHead)) {
    safeProps.subheadline = safeProps.subtitle;
  }

  return safeProps;
}
