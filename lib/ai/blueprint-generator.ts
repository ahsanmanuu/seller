import { StoreBlueprint, StoreBlueprintSchema } from '../schemas/blueprint';
import { sampleStoreBlueprint } from '../data/sample-blueprint';
import { generateUniqueId } from '../schemas/id-generator';

/**
 * Synthesizes a valid, fully custom StoreBlueprint from the 16 collected intake answers.
 */
export function synthesizeBlueprintFromAnswers(answers: Record<string, any>): StoreBlueprint {
  const storeName = (answers['store.name'] || 'My Online Store').trim();
  const slug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-store';
  const category = answers['store.category'] || 'Curated Collections';
  const targetCustomer = answers['store.targetCustomer'] || 'Modern Shoppers';
  const personality = answers['theme.personality'] || 'royal-heritage';
  const colors = answers['theme.colors'] || sampleStoreBlueprint.theme.colors;
  const logoOption = answers['store.logo'] || 'monogram';
  const currency = answers['store.currency'] || 'INR';
  const selectedSections = Array.isArray(answers['pages.home.sections']) && answers['pages.home.sections'].length > 0
    ? answers['pages.home.sections']
    : ['announcement-bar', 'hero', 'product-grid', 'image-with-text', 'testimonials', 'newsletter'];
  const requiredPages = Array.isArray(answers['store.requiredPages']) && answers['store.requiredPages'].length > 0
    ? answers['store.requiredPages']
    : ['home', 'shop', 'product', 'cart', 'contact'];
  const announcementMessage = answers['store.announcementMessage'] ||
    `✨ Welcome to ${storeName} | Free Express Shipping on Curated Collections`;
  const contactEmail = answers['store.contactEmail'] || `support@${slug}.com`;
  const contactPhone = answers['store.contactPhone'] || '+91 98765 43210';
  const socialLinksRaw = answers['store.socialLinks'] || '';
  const specialInstructions = answers['store.specialInstructions'] || '';

  // Determine typography pairing based on brand personality
  let fontHeading = "'Cinzel', serif";
  let fontBody = "'Plus Jakarta Sans', sans-serif";
  let borderRadius = '12px';

  if (personality === 'minimal-modern') {
    fontHeading = "'Inter', sans-serif";
    fontBody = "'Inter', sans-serif";
    borderRadius = '4px';
  } else if (personality === 'vibrant-festive') {
    fontHeading = "'Playfair Display', serif";
    fontBody = "'Outfit', sans-serif";
    borderRadius = '16px';
  } else if (personality === 'earthy-organic') {
    fontHeading = "'Cormorant Garamond', serif";
    fontBody = "'Plus Jakarta Sans', sans-serif";
    borderRadius = '8px';
  }

  // Determine logo URL
  let logoUrl = 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=200';
  if (logoOption === 'monogram' || logoOption === 'text_only') {
    logoUrl = '';
  } else if (typeof logoOption === 'string' && logoOption.startsWith('http')) {
    logoUrl = logoOption;
  }

  // Parse social links
  const socialLinks: Record<string, string> = {
    instagram: socialLinksRaw.includes('instagram') ? `https://${socialLinksRaw.replace(/^https?:\/\//, '')}` : `https://instagram.com/${slug}`,
    twitter: `https://x.com/${slug}`,
    facebook: `https://facebook.com/${slug}`,
  };

  // Build Pages from sampleStoreBlueprint, filtering sections and pages according to answers
  const filteredPages = sampleStoreBlueprint.pages
    .filter((p) => {
      if (p.id === 'page_home' && requiredPages.includes('home')) return true;
      if (p.id === 'page_shop' && requiredPages.includes('shop')) return true;
      if (p.id === 'page_product' && requiredPages.includes('product')) return true;
      if (p.id === 'page_cart' && requiredPages.includes('cart')) return true;
      if (p.id === 'page_contact' && requiredPages.includes('contact')) return true;
      return false;
    })
    .map((page) => {
      // Deep clone page
      const pageClone = JSON.parse(JSON.stringify(page));
      pageClone.title = `${page.name} | ${storeName}`;
      pageClone.seo.title = `${storeName} - ${page.name}`;
      pageClone.seo.description = `Shop authentic ${category} at ${storeName}. Designed for ${targetCustomer}.`;

      if (pageClone.id === 'page_home') {
        // Filter sections on home page according to selectedSections
        pageClone.sections = pageClone.sections.filter((sec: any) => {
          if (sec.type === 'header' || sec.type === 'footer') return true;
          return selectedSections.includes(sec.type);
        });
      }

      // Sync store branding & colors across ALL pages (home, shop, product, cart, contact)
      for (const sec of pageClone.sections || []) {
        if (sec.type === 'announcement-bar') {
          sec.props.message = announcementMessage;
          sec.styles.backgroundColor = colors.primary;
          sec.styles.color = colors.background;
        }
        if (sec.type === 'header') {
          sec.props.logoText = storeName;
          sec.styles.backgroundColor = colors.surface;
        }
        if (sec.type === 'hero' && pageClone.id === 'page_home') {
          sec.props.title = `Curated ${category} by ${storeName}`;
          sec.props.subtitle = `Discover authentic ${category} curated by ${storeName} for ${targetCustomer}.`;
          sec.styles.backgroundColor = colors.background;
        }
        if (sec.type === 'footer') {
          sec.props.brandName = storeName;
          sec.props.col1Heading = storeName;
          sec.props.contactEmail = contactEmail;
          sec.props.contactPhone = contactPhone;
          sec.props.copyrightText = `© ${new Date().getFullYear()} ${storeName}. All rights reserved.`;
          sec.styles.backgroundColor = colors.surface;
        }
      }

      return pageClone;
    });

  const blueprint: StoreBlueprint = {
    version: 1,
    store: {
      name: storeName,
      slug,
      description: `SellerHub marketplace for authentic ${category}. Tailored for ${targetCustomer}. ${specialInstructions}`,
      category,
      logoUrl,
      faviconUrl: '/favicon.ico',
      currency,
      locale: 'en-IN',
      contactEmail,
      contactPhone,
      socialLinks,
    },
    theme: {
      preset: personality,
      colors: {
        primary: colors.primary,
        secondary: colors.secondary,
        background: colors.background,
        surface: colors.surface,
        text: colors.text,
        muted: colors.muted,
        border: colors.border,
        accent: colors.accent,
      },
      typography: {
        fontHeading,
        fontBody,
        fontSizeBase: '16px',
        lineHeightBase: '1.6',
      },
      layout: {
        maxWidth: '1280px',
        borderRadius,
        spacingScale: 'comfortable',
      },
    },
    pages: filteredPages.length > 0 ? filteredPages : sampleStoreBlueprint.pages,
    dataSources: sampleStoreBlueprint.dataSources,
  };

  // Validate output against blueprint Zod schema
  return StoreBlueprintSchema.parse(blueprint);
}
