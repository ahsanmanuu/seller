/**
 * Aligns aliased content prop keys (`headline` <-> `title`, `subheadline` <-> `subtitle`, etc.)
 * so no stale legacy key shadows newly edited values in renderers or exporters.
 */
export function alignAliasedContentProps(
  existingProps: Record<string, any> | undefined,
  incomingProps: Record<string, any> = {}
): Record<string, any> {
  const merged: Record<string, any> = { ...(existingProps || {}), ...incomingProps };

  if ('headline' in incomingProps && !('title' in incomingProps)) {
    merged.title = incomingProps.headline;
  } else if ('title' in incomingProps && !('headline' in incomingProps)) {
    merged.headline = incomingProps.title;
  }

  if ('subheadline' in incomingProps && !('subtitle' in incomingProps)) {
    merged.subtitle = incomingProps.subheadline;
  } else if ('subtitle' in incomingProps && !('subheadline' in incomingProps)) {
    merged.subheadline = incomingProps.subtitle;
  } else if ('description' in incomingProps && !('subtitle' in incomingProps) && !('subheadline' in incomingProps)) {
    merged.subtitle = incomingProps.description;
    merged.subheadline = incomingProps.description;
  }

  if ('primaryCtaText' in incomingProps && !('ctaText' in incomingProps)) {
    merged.ctaText = incomingProps.primaryCtaText;
  } else if ('ctaText' in incomingProps && !('primaryCtaText' in incomingProps)) {
    merged.primaryCtaText = incomingProps.ctaText;
  }

  if ('primaryCtaUrl' in incomingProps && !('ctaLink' in incomingProps)) {
    merged.ctaLink = incomingProps.primaryCtaUrl;
    merged.ctaUrl = incomingProps.primaryCtaUrl;
  } else if ('ctaLink' in incomingProps && !('primaryCtaUrl' in incomingProps)) {
    merged.primaryCtaUrl = incomingProps.ctaLink;
    merged.ctaUrl = incomingProps.ctaLink;
  } else if ('ctaUrl' in incomingProps && !('ctaLink' in incomingProps) && !('primaryCtaUrl' in incomingProps)) {
    merged.ctaLink = incomingProps.ctaUrl;
    merged.primaryCtaUrl = incomingProps.ctaUrl;
  }

  // Footer col1Heading <-> brandName & col1Subheading <-> tagline alignment
  if ('col1Heading' in incomingProps && !('brandName' in incomingProps)) {
    merged.brandName = incomingProps.col1Heading;
  } else if ('brandName' in incomingProps && !('col1Heading' in incomingProps)) {
    merged.col1Heading = incomingProps.brandName;
  }

  if ('col1Subheading' in incomingProps && !('tagline' in incomingProps)) {
    merged.tagline = incomingProps.col1Subheading;
    merged.brandTagline = incomingProps.col1Subheading;
  } else if ('tagline' in incomingProps && !('col1Subheading' in incomingProps)) {
    merged.col1Subheading = incomingProps.tagline;
    merged.brandTagline = incomingProps.tagline;
  } else if ('brandTagline' in incomingProps && !('tagline' in incomingProps) && !('col1Subheading' in incomingProps)) {
    merged.tagline = incomingProps.brandTagline;
    merged.col1Subheading = incomingProps.brandTagline;
  }

  // Footer/nav menuLinks <-> links alignment
  if ('menuLinks' in incomingProps && !('links' in incomingProps)) {
    merged.links = incomingProps.menuLinks;
  } else if ('links' in incomingProps && !('menuLinks' in incomingProps)) {
    merged.menuLinks = incomingProps.links;
  }

  // Collection / Grid cardAlignment <-> cardPosition alignment
  if ('cardAlignment' in incomingProps && !('cardPosition' in incomingProps)) {
    merged.cardPosition = incomingProps.cardAlignment;
  } else if ('cardPosition' in incomingProps && !('cardAlignment' in incomingProps)) {
    merged.cardAlignment = incomingProps.cardPosition;
  }

  if ('imageUrl' in incomingProps) {
    merged.backgroundUrl = incomingProps.imageUrl;
    merged.bannerUrl = incomingProps.imageUrl;
  } else if ('backgroundUrl' in incomingProps && !('imageUrl' in incomingProps)) {
    merged.imageUrl = incomingProps.backgroundUrl;
    merged.bannerUrl = incomingProps.backgroundUrl;
  } else if ('bannerUrl' in incomingProps && !('imageUrl' in incomingProps)) {
    merged.imageUrl = incomingProps.bannerUrl;
    merged.backgroundUrl = incomingProps.bannerUrl;
  }

  // Fallback fill when loading legacy records where only one alias was saved
  if (!merged.headline && merged.title) merged.headline = merged.title;
  if (!merged.title && merged.headline) merged.title = merged.headline;
  if (!merged.subheadline && (merged.subtitle || merged.description)) {
    merged.subheadline = merged.subtitle || merged.description;
  }
  if (!merged.subtitle && (merged.subheadline || merged.description)) {
    merged.subtitle = merged.subheadline || merged.description;
  }
  if (!merged.col1Subheading && (merged.tagline || merged.brandTagline)) {
    merged.col1Subheading = merged.tagline || merged.brandTagline;
  }
  if (!merged.tagline && (merged.col1Subheading || merged.brandTagline)) {
    merged.tagline = merged.col1Subheading || merged.brandTagline;
  }
  if (!merged.cardAlignment && merged.cardPosition) merged.cardAlignment = merged.cardPosition;
  if (!merged.cardPosition && merged.cardAlignment) merged.cardPosition = merged.cardAlignment;
  if (!merged.imageUrl && (merged.backgroundUrl || merged.bannerUrl)) {
    merged.imageUrl = merged.backgroundUrl || merged.bannerUrl;
  }
  if (!merged.backgroundUrl && (merged.imageUrl || merged.bannerUrl)) {
    merged.backgroundUrl = merged.imageUrl || merged.bannerUrl;
  }
  if (!merged.ctaText && merged.primaryCtaText) merged.ctaText = merged.primaryCtaText;
  if (!merged.primaryCtaText && merged.ctaText) merged.primaryCtaText = merged.ctaText;
  if (!merged.ctaLink && (merged.primaryCtaUrl || merged.ctaUrl)) merged.ctaLink = merged.primaryCtaUrl || merged.ctaUrl;
  if (!merged.primaryCtaUrl && (merged.ctaLink || merged.ctaUrl)) merged.primaryCtaUrl = merged.ctaLink || merged.ctaUrl;

  return merged;
}

/**
 * Detects stale auto-generated hero HTML snapshots (left by earlier HtmlCodeTab exports)
 * that freeze empty <h1>/<p> tags or cropped bg-cover layouts over dynamic Hero props.
 */
export function isStaleAutoGeneratedHeroHtml(props: Record<string, any> | undefined): boolean {
  if (!props) return false;
  const rawHtml = props.htmlMarkup || props.rawHtml || props.html;
  if (typeof rawHtml !== 'string' || !rawHtml.trim()) return Boolean(props.hasHtmlOverride && !rawHtml);
  const isAutoHeroTemplate = /class=["'][^"']*hero-banner\s+sovereign-hero/i.test(rawHtml);
  if (!isAutoHeroTemplate) return false;

  const hasEmptyHeading = /<h1\b[^>]*>\s*<\/h1>/i.test(rawHtml);
  const hasEmptySub = /<p\b[^>]*>\s*<\/p>/i.test(rawHtml);
  const hasLegacyCroppedBg = /class=["'][^"']*absolute inset-0 bg-cover/i.test(rawHtml);
  return hasEmptyHeading || hasEmptySub || hasLegacyCroppedBg;
}

/**
 * Heals a stale auto-generated hero HTML override so native heroDefinition controls
 * (headline, subtitle, full-width banner, multi-banner carousel, overlays, positioning) take over cleanly.
 */
export function healHeroHtmlOverrideProps(props: Record<string, any> | undefined): {
  props: Record<string, any>;
  healed: boolean;
} {
  const aligned = alignAliasedContentProps(props);
  if (!aligned.hasHtmlOverride && !aligned.htmlMarkup && !aligned.rawHtml && !aligned.html) {
    return { props: aligned, healed: false };
  }

  if (isStaleAutoGeneratedHeroHtml(aligned)) {
    const cleaned: Record<string, any> = { ...aligned };
    cleaned.hasHtmlOverride = false;
    delete cleaned.htmlMarkup;
    delete cleaned.rawHtml;
    delete cleaned.html;
    delete cleaned.content;
    if (cleaned.bannerSizeMode === 'cover') {
      cleaned.bannerSizeMode = 'original';
    }
    return { props: cleaned, healed: true };
  }

  return { props: aligned, healed: false };
}

/**
 * Keeps custom HTML overrides (`htmlMarkup`, `rawHtml`, `html`) synchronized
 * when content props (banner images, headings, subtitles, CTAs) are updated
 * from ContentTab, Store Library, Curated Presets, or Canvas Text & Headings.
 */
export function syncHtmlOverrideWithProps(
  existingProps: Record<string, any> | undefined,
  incomingProps: Record<string, any>,
  nodeType?: string
): Record<string, any> {
  const merged = alignAliasedContentProps(existingProps, incomingProps);

  const isExplicitHtmlEdit =
    ('htmlMarkup' in incomingProps && incomingProps.htmlMarkup !== existingProps?.htmlMarkup) ||
    ('rawHtml' in incomingProps && incomingProps.rawHtml !== existingProps?.rawHtml) ||
    ('html' in incomingProps && incomingProps.html !== existingProps?.html) ||
    ('hasHtmlOverride' in incomingProps && incomingProps.hasHtmlOverride !== existingProps?.hasHtmlOverride);

  if (isExplicitHtmlEdit || nodeType === 'custom-html' || nodeType === 'bootstrap-element') {
    return merged;
  }

  const hasChanged = (key: string) =>
    key in incomingProps &&
    (!existingProps || JSON.stringify(incomingProps[key]) !== JSON.stringify(existingProps[key]));

  if (nodeType === 'hero') {
    const isHeroLayoutSettingChange =
      hasChanged('bannerSizeMode') ||
      hasChanged('bannerOpacity') ||
      hasChanged('overlayOpacity') ||
      hasChanged('textBackdrop') ||
      hasChanged('textPosition') ||
      hasChanged('bannerImages') ||
      hasChanged('bannerAutoRotate');

    if (isHeroLayoutSettingChange || isStaleAutoGeneratedHeroHtml(merged)) {
      const cleaned: Record<string, any> = { ...merged, hasHtmlOverride: false };
      delete cleaned.htmlMarkup;
      delete cleaned.rawHtml;
      delete cleaned.html;
      if (cleaned.hasHtmlOverride !== undefined) delete cleaned.content;
      return cleaned;
    }
  }

  // Clear stale HTML overrides on announcement-bar and structured components only when a ContentTab prop actually changed
  const STRUCTURED_OVERRIDE_CLEAR_KEYS: Record<string, string[]> = {
    'announcement-bar': [
      'displayMode',
      'scrollMode',
      'scrollSpeed',
      'pauseOnHover',
      'direction',
      'message',
      'icon',
      'iconPosition',
      'iconSize',
      'iconColor',
      'imageUrl',
      'imageAlt',
      'imagePosition',
      'imageWidth',
      'imageHeight',
      'imageFit',
      'imageShape',
      'pinMediaStatic',
      'iconPosition',
      'badgeText',
      'showBadge',
      'ctaText',
      'showCta',
      'ctaStyle',
      'linkUrl',
      'contentAlignment',
      'barPlacement',
      'barHeight',
      'maxWidth',
      'separatorStyle',
      'rotatorInterval',
      'showArrows',
      'backgroundImageUrl',
      'backgroundGradient',
      'borderBottomColor',
      'closable',
      'dismissPersistence',
      'textSize',
      'fontSize',
      'items',
    ],
    header: [
      'menuLinks',
      'showSearch',
      'showWishlist',
      'showCart',
      'showLogin',
      'showUserAccount',
      'sticky',
      'logoText',
      'logoUrl',
      'logoHeight',
      'searchPlaceholder',
      'searchTransparent',
      'searchIcon',
      'signInIcon',
      'signInLabel',
      'cartIcon',
      'cartLabel',
      'wishlistIcon',
      'wishlistLabel',
      'iconShape',
      'iconStyle',
      'menuAnimation',
      'navLayout',
      'logoPosition',
      'actionsPosition',
      'actionsOrder',
      'sectionAlign',
      'headerCtaText',
      'headerCtaUrl',
    ],
    footer: [
      'brandName',
      'storeName',
      'brandTagline',
      'tagline',
      'copyrightText',
      'copyrightYear',
      'links',
      'menuLinks',
      'columns',
      'showNewsletter',
      'showPaymentBadges',
      'newsletterLayout',
      'footerLayout',
      'showLegalLinks',
      'showSocialLinks',
      'socialLinks',
      'instagramUrl',
      'twitterUrl',
      'youtubeUrl',
      'whatsappNumber',
      'col1Hidden',
      'col1Heading',
      'col1Subheading',
      'col2Hidden',
      'col2Heading',
      'col2Subheading',
      'col3Hidden',
      'col3Heading',
      'col3Subheading',
      'col4Hidden',
      'col4Heading',
      'col4Subheading',
      'sectionAlign',
    ],
    'product-grid': [
      'columns',
      'columnsMobile',
      'limit',
      'showFilters',
      'showFilter',
      'showSort',
      'showCategories',
      'categoryFilter',
      'maxItems',
      'sortBy',
      'cardStyle',
      'imageShape',
      'badgePlacement',
      'cardPosition',
      'cardAlignment',
      'cardTextAlign',
      'sectionAlign',
      'titleLines',
      'wishlistButtonPosition',
      'ctaPosition',
      'ctaText',
      'buttonShape',
      'buttonStyle',
      'showWishlistButton',
      'showAddToCart',
      'showCategoryLabel',
      'showAssuredTag',
      'showMaterialIcon',
      'showCodBadge',
      'showDeliveryTime',
      'showReturnBadge',
      'showWarrantyBadge',
      'showQuickView',
      'showDiscountBadge',
      'hoverImageSwap',
      'showPriceFilter',
      'showVariantSwatches',
      'enableScrollReveal',
      'imageFit',
    ],
    'product-detail': [
      'title',
      'badgeText',
      'showTrustRibbon',
      'showPincodeChecker',
      'defaultActiveTab',
      'dynamicTabsOnly',
      'compactSpecsLimit',
      'showSpecifications',
      'specsTabLabel',
      'showManufacturingTab',
      'manufacturingTabLabel',
      'showWarrantyTab',
      'warrantyTabLabel',
      'showCallChatTab',
      'callChatTabLabel',
      'showDescriptionTab',
      'descriptionTabLabel',
      'showTabIcons',
      'showTabCounts',
      'showCareInstructions',
      'showHsnGstInMfg',
      'showDocumentsTab',
      'documentsTabLabel',
      'showCallOption',
      'showChatOption',
      'supportPhoneOverride',
      'supportWhatsappOverride',
      'supportEmailOverride',
      'supportHoursOverride',
      'showProvenance',
    ],
    'product-card': [
      'productId',
      'slotIndex',
      'stockStatus',
      'imageHoverEffect',
      'name',
      'price',
      'comparePrice',
      'imageUrl',
      'cardStyle',
      'imageShape',
      'badgePlacement',
      'cardPosition',
      'cardAlignment',
      'cardTextAlign',
      'titleLines',
      'wishlistButtonPosition',
      'ctaPosition',
      'ctaText',
      'buttonShape',
      'buttonStyle',
      'showWishlistButton',
      'showAddToCart',
      'showCategoryLabel',
      'showAssuredTag',
      'showMaterialIcon',
      'showCodBadge',
      'showDeliveryTime',
      'showReturnBadge',
      'showWarrantyBadge',
      'showQuickView',
      'showDiscountBadge',
      'hoverImageSwap',
      'showPriceFilter',
      'showVariantSwatches',
      'enableScrollReveal',
      'imageFit',
    ],
    'collection-list': [
      'title',
      'subtitle',
      'layout',
      'cardShape',
      'cardSize',
      'columns',
      'showCount',
      'showDescription',
      'useLiveCollections',
      'collections',
      'cardPosition',
      'cardAlignment',
      'cardTextAlign',
      'sectionAlign',
    ],
    'image-with-text': ['title', 'subtitle', 'imageUrl', 'imagePosition', 'ctaText', 'ctaLink', 'ctaUrl'],
    'video-cards': ['title', 'subtitle', 'cards', 'columns', 'cardRadius'],
    'section-container': ['title', 'subtitle', 'headingTag', 'maxWidth'],
    'grid-container': ['title', 'subtitle', 'headingTag', 'columns', 'gap'],
    'column-container': ['title', 'subtitle', 'headingTag', 'direction', 'gap'],
    carousel: ['slides', 'autoPlay', 'autoPlayInterval', 'showArrows', 'showDots', 'showIndicators', 'aspectRatio', 'transitionEffect', 'arrowsShape', 'dotsStyle'],
    testimonials: ['title', 'reviews', 'items', 'testimonials', 'layout', 'columns'],
    faq: ['title', 'items', 'faqs', 'questions'],
    newsletter: ['title', 'subtitle', 'buttonText', 'placeholder', 'successMessage'],
    'countdown-timer': ['targetDate', 'endDate', 'expiredText'],
    'stats-counter': ['stats', 'items'],
    'trust-badges': ['badges', 'items'],
  };

  const clearKeys = nodeType ? STRUCTURED_OVERRIDE_CLEAR_KEYS[nodeType] : undefined;
  if (clearKeys && clearKeys.some((k) => hasChanged(k))) {
    const cleaned: Record<string, any> = { ...merged, hasHtmlOverride: false };
    delete cleaned.htmlMarkup;
    delete cleaned.rawHtml;
    delete cleaned.html;
    return cleaned;
  }

  const rawHtml = merged.htmlMarkup || merged.rawHtml || merged.html;
  if (typeof rawHtml !== 'string' || !rawHtml.trim()) {
    return merged;
  }

  let nextHtml = rawHtml;

  // 1. Sync banner / image URL updates
  const hasImageUpdate =
    'imageUrl' in incomingProps ||
    'backgroundUrl' in incomingProps ||
    'bannerUrl' in incomingProps ||
    'src' in incomingProps;

  if (hasImageUpdate) {
    const nextUrl = String(
      incomingProps.imageUrl ??
      incomingProps.backgroundUrl ??
      incomingProps.bannerUrl ??
      incomingProps.src ??
      ''
    ).trim();

    if (/background-image\s*:\s*url\([^)]*\)/i.test(nextHtml)) {
      nextHtml = nextUrl
        ? nextHtml.replace(
          /background-image\s*:\s*url\((['"]?)([^)'"]*)\1\)/gi,
          `background-image:url('${nextUrl}')`
        )
        : nextHtml.replace(/background-image\s*:\s*url\([^)]*\)\s*;?/gi, '');
    } else if (/<img\b[^>]*\bsrc\s*=\s*(['"])[^'"]*\1/i.test(nextHtml)) {
      nextHtml = nextUrl
        ? nextHtml.replace(
          /(<img\b[^>]*\bsrc\s*=\s*)(['"])[^'"]*\2/i,
          `$1$2${nextUrl}$2`
        )
        : nextHtml;
    } else if (nextUrl && nodeType === 'hero' && /<section\b[^>]*>/i.test(nextHtml)) {
      const opacity = merged.bannerOpacity !== undefined ? Number(merged.bannerOpacity) / 100 : 1;
      nextHtml = nextHtml.replace(
        /(<section\b[^>]*>)/i,
        `$1<img src="${nextUrl}" alt="" class="hero-banner-img w-full h-auto block pointer-events-none select-none" style="width:100%;height:auto;opacity:${opacity};" />`
      );
    }
  }

  // 2. Sync H1 / H2 heading updates
  const escapeHtmlText = (val: string) =>
    val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escapeHtmlAttr = (val: string) =>
    val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  if ('title' in incomingProps || 'headline' in incomingProps) {
    const nextTitle = escapeHtmlText(String(incomingProps.title ?? incomingProps.headline ?? ''));
    const headingTag = nodeType === 'image-with-text' ? 'h2' : 'h1';
    const headingRegex = new RegExp(`(<${headingTag}\\b[^>]*>)([\\s\\S]*?)(<\\/${headingTag}>)`, 'i');
    if (headingRegex.test(nextHtml)) {
      nextHtml = nextHtml.replace(headingRegex, (_m, open, _old, close) => `${open}${nextTitle}${close}`);
    }
  }

  // 3. Sync subtitle / subheadline / description updates
  if ('subtitle' in incomingProps || 'subheadline' in incomingProps || 'description' in incomingProps) {
    const nextSub = escapeHtmlText(
      String(incomingProps.subtitle ?? incomingProps.subheadline ?? incomingProps.description ?? '')
    );
    const pRegex = /(<p\b[^>]*>)([\s\S]*?)(<\/p>)/i;
    if (pRegex.test(nextHtml)) {
      nextHtml = nextHtml.replace(pRegex, (_m, open, _old, close) => `${open}${nextSub}${close}`);
    }
  }

  // 4. Sync CTA button label & link updates
  if ('ctaText' in incomingProps || 'primaryCtaText' in incomingProps) {
    const nextCta = escapeHtmlText(String(incomingProps.ctaText ?? incomingProps.primaryCtaText ?? ''));
    const aRegex = /(<a\b[^>]*>)([\s\S]*?)(<\/a>)/i;
    if (aRegex.test(nextHtml)) {
      nextHtml = nextHtml.replace(aRegex, (_m, open, _old, close) => `${open}${nextCta}${close}`);
    }
  }
  if ('ctaLink' in incomingProps || 'primaryCtaUrl' in incomingProps) {
    const nextHref = escapeHtmlAttr(String(incomingProps.ctaLink ?? incomingProps.primaryCtaUrl ?? '#'));
    const hrefRegex = /(<a\b[^>]*\bhref\s*=\s*)(['"])[^'"]*\2/i;
    if (hrefRegex.test(nextHtml)) {
      nextHtml = nextHtml.replace(hrefRegex, (_m, prefix, quote) => `${prefix}${quote}${nextHref}${quote}`);
    }
  }

  if (merged.htmlMarkup !== undefined) merged.htmlMarkup = nextHtml;
  if (merged.rawHtml !== undefined) merged.rawHtml = nextHtml;
  if (merged.html !== undefined) merged.html = nextHtml;
  if (merged.content !== undefined && typeof merged.content === 'string') merged.content = nextHtml;

  return merged;
}
