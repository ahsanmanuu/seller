import { StoreBlueprint, ComponentNode, PageModel } from './blueprint';
import { sampleStoreBlueprint } from '../data/sample-blueprint';
import { cloneNodeWithUniqueIds } from './id-generator';
import { alignAliasedContentProps, healHeroHtmlOverrideProps, syncHtmlOverrideWithProps } from './html-prop-sync';
import { sanitizeCollectionPropsForStore } from '../security/tenant-placeholders';
import {
  formatBrowserTabTitle,
  isGenericFaviconPlaceholder,
  isLegacyArtisanStore,
  isPlaceholderArtisanBrand,
  isSampleArtisanLogoPlaceholder,
  sanitizeBrandCopy,
  formatStoreSlugAsName,
} from '../branding/store-branding';

const CORE_HOME_SECTION_IDS = new Set([
  'sec_home_announcement',
  'sec_home_header',
  'sec_home_hero',
  'sec_home_grid',
  'sec_home_story',
  'sec_home_testimonials',
  'sec_home_newsletter',
  'sec_home_footer',
]);

const DEFAULT_VISIBLE = {
  desktop: true,
  tablet: true,
  mobile: true,
  hidden: false,
};

function ensureSectionVisible(section: ComponentNode): ComponentNode {
  return {
    ...section,
    visibility: {
      desktop: section.visibility?.desktop ?? true,
      tablet: section.visibility?.tablet ?? true,
      mobile: section.visibility?.mobile ?? true,
      hidden: false,
    },
  };
}

function ensureMenuLinksHasFaq(menuLinks: unknown): Array<{ label: string; href: string; target?: string }> {
  const defaultLinks = [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    { label: 'Story', href: '/about' },
    { label: 'FAQ', href: '/faq' },
    { label: 'Contact', href: '/contact' },
  ];
  if (!Array.isArray(menuLinks) || menuLinks.length === 0) {
    return defaultLinks;
  }
  const hasFaq = menuLinks.some((link: any) => {
    const href = String(link?.href || '').toLowerCase();
    const label = String(link?.label || '').trim().toLowerCase();
    return href === '/faq' || href === 'faq.html' || href.endsWith('/faq') || label === 'faq';
  });
  if (hasFaq) return menuLinks as Array<{ label: string; href: string; target?: string }>;

  const next = [...(menuLinks as Array<{ label: string; href: string; target?: string }>)];
  const contactIdx = next.findIndex((l) => String(l?.href || '').toLowerCase().includes('contact') || String(l?.label || '').trim().toLowerCase() === 'contact');
  if (contactIdx >= 0) {
    next.splice(contactIdx, 0, { label: 'FAQ', href: '/faq' });
  } else {
    next.push({ label: 'FAQ', href: '/faq' });
  }
  return next;
}

function ensureHeaderHasFaq(section: ComponentNode): ComponentNode {
  const visible = ensureSectionVisible(section);
  if (visible.props?.menuLinksEdited === true && Array.isArray(visible.props?.menuLinks)) {
    return visible;
  }
  return {
    ...visible,
    props: {
      ...(visible.props || {}),
      menuLinks: ensureMenuLinksHasFaq(visible.props?.menuLinks),
    },
  };
}

function normalizeNestedChildren(
  children?: ComponentNode[],
  storeMeta?: StoreBlueprint['store']
): ComponentNode[] | undefined {
  if (!Array.isArray(children) || children.length === 0) return children;
  return children.map((child) => {
    const isRawHtml = child.type === 'custom-html' || child.type === 'bootstrap-element';
    let nextProps = isRawHtml
      ? { ...(child.props || {}) }
      : alignAliasedContentProps(child.props);
    if (child.type === 'collection-list') {
      nextProps = sanitizeCollectionPropsForStore(nextProps, storeMeta);
    }
    const nextChildren = normalizeNestedChildren(child.children, storeMeta);
    const nextSubsections = normalizeNestedChildren(child.subsections, storeMeta);
    return {
      ...child,
      props: nextProps,
      ...(nextChildren ? { children: nextChildren } : {}),
      ...(nextSubsections ? { subsections: nextSubsections } : {}),
    };
  });
}

/**
 * Normalizes a StoreBlueprint so both the Store Builder and Published Storefronts
 * always have:
 * 1. All 11 canonical pages from sampleStoreBlueprint.
 * 2. Visible header at the top (after optional announcement-bar) and visible footer at the very end of every page.
 * 3. Complete Home page sections (no accidental bulk-hidden core home sections like hero/header/grid/story).
 */
export function normalizeStoreBlueprint(blueprint: StoreBlueprint): StoreBlueprint {
  if (!blueprint || !Array.isArray(blueprint.pages)) return blueprint;

  const storeSlug = blueprint.store?.slug || (blueprint.store as any)?.id || '';
  const isArtisan = isLegacyArtisanStore(storeSlug);
  const rawStoreName = String(blueprint.store?.name || '').trim();
  const effectiveStoreName =
    rawStoreName && (!isArtisan ? !isPlaceholderArtisanBrand(rawStoreName, storeSlug) : true)
      ? rawStoreName
      : formatStoreSlugAsName(storeSlug);
  const effectiveCategory = blueprint.store?.category || '';

  const sampleHome = sampleStoreBlueprint.pages[0];
  const existingHome =
    blueprint.pages.find((p) => p.id === 'page_home' || p.path === '/') ||
    sampleHome;

  const masterHeader =
    existingHome?.sections?.find((s) => s.type === 'header') ||
    sampleHome.sections.find((s) => s.type === 'header');

  const masterFooter =
    existingHome?.sections?.find((s) => s.type === 'footer') ||
    sampleHome.sections.find((s) => s.type === 'footer');

  const rawMasterLogo = masterHeader?.props?.logoUrl;
  const rawStoreLogo = blueprint.store?.logoUrl;
  const cleanStoreLogo =
    !isSampleArtisanLogoPlaceholder(rawMasterLogo, storeSlug) && rawMasterLogo
      ? String(rawMasterLogo).trim()
      : !isSampleArtisanLogoPlaceholder(rawStoreLogo, storeSlug) && rawStoreLogo
        ? String(rawStoreLogo).trim()
        : '';

  const cleanFavicon = isGenericFaviconPlaceholder(blueprint.store?.faviconUrl)
    ? ''
    : String(blueprint.store?.faviconUrl || '').trim();

  const normalizedStoreMeta = blueprint.store
    ? {
        ...blueprint.store,
        description: sanitizeBrandCopy(blueprint.store.description, effectiveStoreName, storeSlug, effectiveCategory),
        logoUrl: cleanStoreLogo,
        faviconUrl: cleanFavicon,
      }
    : blueprint.store;

  // 1. Merge any missing canonical pages
  const existingPageIds = new Set(blueprint.pages.map((p) => p.id));
  const existingPagePaths = new Set(blueprint.pages.map((p) => p.path));
  const mergedPages: PageModel[] = [...blueprint.pages];

  for (const canonicalPage of sampleStoreBlueprint.pages) {
    if (!existingPageIds.has(canonicalPage.id) && !existingPagePaths.has(canonicalPage.path)) {
      const cloned: PageModel = JSON.parse(JSON.stringify(canonicalPage));
      if (!isArtisan && Array.isArray(cloned.sections)) {
        cloned.sections.forEach((sec: any) => {
          if (sec.type === 'header' && sec.props) {
            sec.props.logoText = effectiveStoreName;
            sec.props.logoUrl = cleanStoreLogo;
          }
          if (sec.type === 'footer' && sec.props) {
            sec.props.brandName = effectiveStoreName;
            sec.props.logoUrl = cleanStoreLogo;
          }
        });
      }
      mergedPages.push(cloned);
    }
  }

  // 2. Normalize every page's sections
  const normalizedPages = mergedPages.map((page) => {
    let sections: ComponentNode[] = [...(page.sections || [])];
    const isHome = page.id === 'page_home' || page.path === '/';

    if (isHome) {
      // Check if core home sections (header, hero, product-grid) are missing or accidentally bulk-hidden
      const existingTypes = new Set(sections.map((s) => s.type));
      const requiredHomeTypes = ['header', 'hero', 'product-grid', 'footer'];
      for (const reqType of requiredHomeTypes) {
        if (!existingTypes.has(reqType)) {
          const canonicalSec = sampleHome.sections.find((s) => s.type === reqType);
          if (canonicalSec) {
            sections.push(JSON.parse(JSON.stringify(canonicalSec)));
          }
        }
      }

      // Restore visibility if core home sections (header/hero/grid/story/announcement) were accidentally hidden
      const hiddenCoreCount = sections.filter(
        (s) => CORE_HOME_SECTION_IDS.has(s.id) && s.visibility?.hidden === true
      ).length;

      if (hiddenCoreCount > 0) {
        sections = sections.map((s) => {
          if (CORE_HOME_SECTION_IDS.has(s.id) && s.visibility?.hidden) {
            return ensureSectionVisible(s);
          }
          return s;
        });
      }
    }

    // Ensure header exists & is visible
    if (!sections.some((s) => s.type === 'header') && masterHeader) {
      sections.unshift(ensureSectionVisible(cloneNodeWithUniqueIds(masterHeader)));
    }

    // Ensure footer exists & is visible
    if (!sections.some((s) => s.type === 'footer') && masterFooter) {
      sections.push(ensureSectionVisible(cloneNodeWithUniqueIds(masterFooter)));
    }

    // Order chrome: announcement-bar(s) first, header(s) next, body sections, footer(s) ALWAYS last
    const announcements: ComponentNode[] = [];
    const headers: ComponentNode[] = [];
    const body: ComponentNode[] = [];
    const footers: ComponentNode[] = [];

    for (const sec of sections) {
      if (sec.type === 'announcement-bar') {
        announcements.push(sec);
      } else if (sec.type === 'header') {
        const syncedHeader = ensureHeaderHasFaq(sec);
        const hProps = { ...(syncedHeader.props || {}) };
        if (!isArtisan && isPlaceholderArtisanBrand(hProps.logoText, storeSlug)) {
          hProps.logoText = effectiveStoreName;
        }
        if (cleanStoreLogo && !hProps.logoUrl) {
          hProps.logoUrl = cleanStoreLogo;
        } else if (isSampleArtisanLogoPlaceholder(hProps.logoUrl, storeSlug)) {
          hProps.logoUrl = cleanStoreLogo;
        }
        headers.push({ ...syncedHeader, props: hProps });
      } else if (sec.type === 'footer') {
        const visFooter = ensureSectionVisible(sec);
        const fProps = { ...(visFooter.props || {}) };
        if (!isArtisan) {
          if (!fProps.brandName || isPlaceholderArtisanBrand(fProps.brandName, storeSlug)) {
            fProps.brandName = effectiveStoreName;
          }
          if (fProps.col1Heading && isPlaceholderArtisanBrand(fProps.col1Heading, storeSlug)) {
            fProps.col1Heading = effectiveStoreName;
          }
          if (fProps.contactEmail && /artisancrafts\.in/i.test(String(fProps.contactEmail))) {
            fProps.contactEmail = blueprint.store?.contactEmail || `support@${storeSlug || 'store'}.com`;
          }
          if (isPlaceholderArtisanBrand(fProps.copyrightText, storeSlug)) {
            fProps.copyrightText = sanitizeBrandCopy(fProps.copyrightText, effectiveStoreName, storeSlug);
          }
        }
        footers.push({ ...visFooter, props: fProps });
      } else if (sec.type === 'hero') {
        const { props: healedProps, healed } = healHeroHtmlOverrideProps(sec.props);
        const bannerMode = healedProps.bannerSizeMode || 'original';
        const nextStyles = { ...(sec.styles || {}) };
        if (bannerMode === 'original' && nextStyles.padding === '96px 32px') {
          delete nextStyles.padding;
        }
        const finalProps =
          !healed && (healedProps.htmlMarkup || healedProps.rawHtml || healedProps.html)
            ? syncHtmlOverrideWithProps(
              healedProps,
              {
                ...(healedProps.imageUrl ? { imageUrl: healedProps.imageUrl } : {}),
                ...(healedProps.headline ? { headline: healedProps.headline } : {}),
                ...(healedProps.subheadline ? { subheadline: healedProps.subheadline } : {}),
                ...(healedProps.primaryCtaText ? { primaryCtaText: healedProps.primaryCtaText } : {}),
                ...(healedProps.primaryCtaUrl ? { primaryCtaUrl: healedProps.primaryCtaUrl } : {}),
              },
              sec.type
            )
            : healedProps;

        body.push({
          ...sec,
          props: finalProps,
          styles: nextStyles,
        });
      } else {
        let alignedProps =
          sec.type === 'custom-html' || sec.type === 'bootstrap-element'
            ? { ...(sec.props || {}) }
            : alignAliasedContentProps(sec.props);
        if (sec.type === 'collection-list') {
          alignedProps = sanitizeCollectionPropsForStore(alignedProps, blueprint.store);
        }
        const normalizedChildren = normalizeNestedChildren(sec.children, blueprint.store);
        const normalizedSubsections = normalizeNestedChildren(sec.subsections, blueprint.store);
        body.push({
          ...sec,
          props: alignedProps,
          ...(normalizedChildren ? { children: normalizedChildren } : {}),
          ...(normalizedSubsections ? { subsections: normalizedSubsections } : {}),
        });
      }
    }

    const orderedSections = [...announcements, ...headers, ...body, ...footers];

    // If sectionOrder is present, keep it synchronized with orderedSections so PageRenderer doesn't scramble footer back up
    const nextSectionOrder =
      Array.isArray(page.sectionOrder) && page.sectionOrder.length > 0
        ? orderedSections.map((s) => s.id)
        : page.sectionOrder;

    const sanitizedTitle = !isArtisan && isPlaceholderArtisanBrand(page.title, storeSlug)
      ? formatBrowserTabTitle({
          pageTitle: page.title,
          seoTitle: page.seo?.title,
          storeName: effectiveStoreName,
          storeSlug,
          pageName: page.name,
          pagePath: page.path,
          category: effectiveCategory,
        })
      : page.title;

    const sanitizedSeoTitle = !isArtisan && page.seo?.title && isPlaceholderArtisanBrand(page.seo.title, storeSlug)
      ? formatBrowserTabTitle({
          pageTitle: page.title,
          seoTitle: page.seo.title,
          storeName: effectiveStoreName,
          storeSlug,
          pageName: page.name,
          pagePath: page.path,
          category: effectiveCategory,
        })
      : page.seo?.title;

    const sanitizedSeoDescription = !isArtisan && page.seo?.description && isPlaceholderArtisanBrand(page.seo.description, storeSlug)
      ? sanitizeBrandCopy(page.seo.description, effectiveStoreName, storeSlug, effectiveCategory)
      : page.seo?.description;

    return {
      ...page,
      title: sanitizedTitle,
      seo: {
        ...(page.seo || {}),
        ...(sanitizedSeoTitle !== undefined ? { title: sanitizedSeoTitle } : {}),
        ...(sanitizedSeoDescription !== undefined ? { description: sanitizedSeoDescription } : {}),
      },
      sections: orderedSections,
      ...(nextSectionOrder ? { sectionOrder: nextSectionOrder } : {}),
    };
  });

  return {
    ...blueprint,
    store: normalizedStoreMeta,
    pages: normalizedPages,
  };
}

