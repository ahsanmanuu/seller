import fs from 'fs';
import path from 'path';
import { publishStorefront } from '../lib/generator/publish';
import savedEnvelope from '../lib/data/fallback/saved-blueprint.json';

async function main() {
  const blueprint = JSON.parse(JSON.stringify(savedEnvelope.blueprint));
  blueprint.store.slug = 'artisancrafts';
  blueprint.store.name = 'ArtisanCrafts by Priya';
  blueprint.store.logoUrl = 'https://mypbvymvbtbzqwjlytcn.supabase.co/storage/v1/object/public/store-assets/artisancrafts/logos/logos_1794038020613_lady_tailor.png';

  // Fix home hero styles, CTA, and announcement marquee
  const home = blueprint.pages.find((p: any) => p.id === 'page_home' || p.path === '/');
  if (home) {
    const announcement = home.sections.find((s: any) => s.type === 'announcement-bar');
    if (announcement) {
      announcement.props.scrollMode = 'marquee';
      announcement.props.scrollSpeed = 24;
      announcement.props.pauseOnHover = true;
      announcement.props.badgeText = 'EXCLUSIVE GI';
    }

    const hero = home.sections.find((s: any) => s.id === 'sec_home_hero' || s.type === 'hero');
    if (hero) {
      if (hero.styles) {
        delete hero.styles.backgroundColor;
        hero.styles.color = '#F8FAFC';
      }
      hero.props.ctaLink = 'shop.html';
      hero.props.primaryCtaUrl = 'shop.html';
    }

    // Fix story section CTA link
    const storySec = home.sections.find((s: any) => s.id === 'sec_home_story' || s.type === 'image-with-text');
    if (storySec) {
      storySec.props.ctaLink = 'about.html';
    }

    // Enable sorting and filtering on home product grid
    const homeGrid = home.sections.find((s: any) => s.type === 'product-grid');
    if (homeGrid) {
      homeGrid.props.showSort = true;
      homeGrid.props.showFilter = true;
      homeGrid.props.cardStyle = 'artisanal';
    }

    // Ensure header links to about.html instead of story.html and showUserAccount is true
    const headerSec = home.sections.find((s: any) => s.type === 'header');
    if (headerSec && headerSec.props) {
      headerSec.props.showUserAccount = true;
      if (Array.isArray(headerSec.props.menuLinks)) {
        headerSec.props.menuLinks = headerSec.props.menuLinks.map((l: any) => {
          if (l.href === '/story' || l.href === 'story.html') {
            return { ...l, href: '/about' };
          }
          return l;
        });
      }
    }
  }

  // Enhance shop page with collection pills, sorting and filtering
  const shop = blueprint.pages.find((p: any) => p.id === 'page_shop');
  if (shop) {
    const colList = shop.sections.find((s: any) => s.type === 'collection-list');
    if (colList) {
      colList.props.layout = 'pills';
      colList.props.cardShape = 'rounded-2xl';
      colList.props.showCount = true;
    }
    const shopGrid = shop.sections.find((s: any) => s.type === 'product-grid');
    if (shopGrid) {
      shopGrid.props.showSort = true;
      shopGrid.props.showFilter = true;
      shopGrid.props.cardStyle = 'artisanal';
      shopGrid.props.imageShape = 'portrait';
    }
  }

  // Ensure contact info card uses CSS variable surface for contrast
  const contact = blueprint.pages.find((p: any) => p.id === 'page_contact' || p.path === '/contact');
  if (contact) {
    const info = contact.sections.find((s: any) => s.id === 'sec_contact_info');
    if (info) {
      info.styles = {
        padding: '24px',
        backgroundColor: 'var(--color-surface, #0F172A)',
        borderRadius: '12px',
        border: '1px solid var(--color-border, #1E293B)',
      };
    }
  }

  // Ensure all headers have showUserAccount: true
  blueprint.pages.forEach((p: any) => {
    p.sections.forEach((s: any) => {
      if (s.type === 'header' && s.props) {
        s.props.showUserAccount = true;
      }
    });
  });

  console.log('[Republish] Running publishStorefront for artisancrafts...');
  const res = await publishStorefront({
    blueprint,
    storeId: 'artisancrafts',
    customPort: 4100,
  });

  console.log('[Republish] Success:', res.success);
  if (!res.success) {
    console.error('[Republish] Error:', res.error, res.validationErrors);
  } else {
    console.log('[Republish] Pages generated:', res.pagesGenerated);
  }
}

main().catch(console.error);
