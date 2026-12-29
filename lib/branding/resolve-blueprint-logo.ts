import { isSampleArtisanLogoPlaceholder } from './store-branding';

/**
 * Single source of truth for extracting a store's brand logo URL from a Blueprint
 * (checks header logo -> footer logo -> blueprint.store.logoUrl -> fallback settings/store logo).
 * Filters out legacy ArtisanCrafts placeholders for non-ArtisanCrafts tenants.
 */
export function resolveBlueprintBrandLogo(
  blueprint: any,
  storeId: string,
  fallbacks?: {
    settingsLogoUrl?: string | null;
    storeLogoUrl?: string | null;
    allowEmptyExplicit?: boolean;
  }
): string {
  const safeId = String(storeId || '').trim();
  const sections: any[] = Array.isArray(blueprint?.pages)
    ? blueprint.pages.flatMap((p: any) => (Array.isArray(p?.sections) ? p.sections : []))
    : [];

  const clean = (raw: unknown): string => {
    const val = typeof raw === 'string' ? raw.trim() : '';
    if (!val) return '';
    return isSampleArtisanLogoPlaceholder(val, safeId) ? '' : val;
  };

  const headerSection = sections.find((s) => s?.type === 'header');
  const footerSection = sections.find((s) => s?.type === 'footer');

  const headerLogo = clean(headerSection?.props?.logoUrl);
  if (headerLogo) return headerLogo;

  const footerLogo = clean(footerSection?.props?.logoUrl);
  if (footerLogo) return footerLogo;

  const bpStoreLogo = clean(blueprint?.store?.logoUrl);
  if (bpStoreLogo) return bpStoreLogo;

  const settingsLogo = clean(fallbacks?.settingsLogoUrl);
  if (settingsLogo) return settingsLogo;

  const storeLogo = clean(fallbacks?.storeLogoUrl);
  if (storeLogo) return storeLogo;

  return '';
}
