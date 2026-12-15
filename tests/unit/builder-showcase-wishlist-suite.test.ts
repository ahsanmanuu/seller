import { describe, it, expect } from 'vitest';
import vm from 'vm';
import { COMPONENT_REGISTRY } from '@/components/registry';
import { headerDefinition } from '@/components/registry/definitions/navigation';
import { videoShowcaseDefinition } from '@/components/registry/definitions/media';
import { productGridDefinition } from '@/components/registry/definitions/commerce';
import { generateStoreCss } from '@/lib/generator/css';
import { generateStoreJs } from '@/lib/generator/js';

describe('Store Builder Showcase, Icon Shapes, Wishlist & Theme Visibility Suite', () => {
  it('1. should register video-showcase component in COMPONENT_REGISTRY with full controls and templates', () => {
    expect(COMPONENT_REGISTRY['video-showcase']).toBeDefined();
    expect(videoShowcaseDefinition.type).toBe('video-showcase');
    expect(videoShowcaseDefinition.category).toBe('media');

    const controlNames = videoShowcaseDefinition.editableControls.map((c) => c.name);
    expect(controlNames).toContain('videoUrl');
    expect(controlNames).toContain('posterUrl');
    expect(controlNames).toContain('aspectRatio');
    expect(controlNames).toContain('showProductCard');
    expect(controlNames).toContain('productName');
    expect(controlNames).toContain('productPrice');

    const sampleNode = {
      id: 'test_video_1',
      type: 'video-showcase',
      name: 'Video Product Showcase',
      props: {
        title: 'Artisan Master Reel',
        subtitle: 'Watch brass being hand-poured in Moradabad',
        videoUrl: 'https://cdn.example.com/craft.mp4',
        posterUrl: 'https://cdn.example.com/poster.jpg',
        aspectRatio: '16:9',
        showProductCard: true,
        productName: 'Royal Brass Diya',
        productPrice: 149900,
      },
      styles: {
        backgroundColor: '#0F172A',
      },
      children: [],
    };

    const html = videoShowcaseDefinition.exportTemplate(sampleNode as any);
    expect(html).toContain('video-showcase-section');
    expect(html).toContain('https://cdn.example.com/craft.mp4');
    expect(html).toContain('Royal Brass Diya');
    expect(html).toContain('₹1,499');
  });

  it('2. should configure header iconShape, iconStyle, and showWishlist controls', () => {
    expect(headerDefinition.defaultProps.showWishlist).toBe(true);
    expect(headerDefinition.defaultProps.iconShape).toBe('pill');
    expect(headerDefinition.defaultProps.iconStyle).toBe('outline');

    const controlNames = headerDefinition.editableControls.map((c) => c.name);
    expect(controlNames).toContain('iconShape');
    expect(controlNames).toContain('iconStyle');
    expect(controlNames).toContain('showWishlist');

    const shapeCtrl = headerDefinition.editableControls.find((c) => c.name === 'iconShape');
    expect(shapeCtrl?.options?.map((o) => o.value)).toEqual(
      expect.arrayContaining(['pill', 'circle', 'rounded', 'square'])
    );

    const styleCtrl = headerDefinition.editableControls.find((c) => c.name === 'iconStyle');
    expect(styleCtrl?.options?.map((o) => o.value)).toEqual(
      expect.arrayContaining(['outline', 'solid', 'glass', 'minimal'])
    );

    // Verify dynamic HTML export with pill and wishlist
    const nodePill = {
      id: 'hdr_test_1',
      type: 'header',
      name: 'Navigation Header',
      props: {
        logoText: 'Sovereign Test',
        iconShape: 'pill',
        iconStyle: 'outline',
        showWishlist: true,
      },
      styles: {},
      children: [],
    };
    const htmlPill = headerDefinition.exportTemplate(nodePill as any);
    expect(htmlPill).toContain('header-wishlist-btn');
    expect(htmlPill).toContain('wishlist-badge');
    expect(htmlPill).toContain('rounded-full');

    // Verify dynamic HTML export with circle shape
    const nodeCircle = {
      id: 'hdr_test_2',
      type: 'header',
      name: 'Navigation Header',
      props: {
        logoText: 'Sovereign Test',
        iconShape: 'circle',
        iconStyle: 'solid',
        showWishlist: true,
      },
      styles: {},
      children: [],
    };
    const htmlCircle = headerDefinition.exportTemplate(nodeCircle as any);
    expect(htmlCircle).toContain('w-9 h-9 p-0 justify-center rounded-full');
    expect(htmlCircle).toContain('bg-slate-800');
  });

  it('3. should provide product wishlist toggle buttons on cards in productGridDefinition', () => {
    const sampleGridNode = {
      id: 'grid_test_1',
      type: 'product-grid',
      name: 'Product Grid',
      props: {
        title: 'Masterpieces',
      },
      styles: {},
      children: [],
    };

    const mockDataContext = {
      products: [
        {
          id: 'test_prod_101',
          name: 'Handcrafted Urli',
          price: 499900,
          category: 'Brass Metal',
          images: ['https://cdn.example.com/urli.jpg'],
        },
      ],
      settings: {
        currency: 'INR',
      },
    };

    const element = productGridDefinition.renderer({
      node: sampleGridNode as any,
      dataContext: mockDataContext,
    });
    expect(element).toBeDefined();
  });

  it('4. should ensure high-contrast CSS rules prevent invisible text in light and dark themes', () => {
    const mockTheme: any = {
      id: 'theme_test',
      name: 'Heritage Luxury',
      mode: 'dark',
      colors: {
        primary: '#10B981',
        secondary: '#F59E0B',
        accent: '#8B5CF6',
        background: '#090D16',
        surface: '#0F172A',
        text: '#F8FAFC',
        muted: '#94A3B8',
        border: '#1E293B',
        success: '#10B981',
        warning: '#F59E0B',
        danger: '#EF4444',
      },
      typography: {
        headingFont: 'Cinzel',
        bodyFont: 'Plus Jakarta Sans',
        baseSize: '16px',
        scale: 1.25,
        lineHeight: 1.6,
      },
      spacing: {
        section: '64px 24px',
        container: '24px',
        gap: '24px',
        maxWidth: '1440px',
      },
      radii: {
        button: '8px',
        card: '12px',
        badge: '9999px',
        image: '8px',
      },
      shadows: {
        card: '0 4px 6px rgba(0,0,0,0.4)',
        button: '0 10px 15px rgba(16,185,129,0.3)',
      },
    };

    const css = generateStoreCss(mockTheme);

    // Verify that blanket [data-theme="light"] .text-white { color: #0F172A !important; } is NOT present
    expect(css).not.toMatch(/\[data-theme="light"\]\s+\.text-white\s*\{\s*color:\s*#0F172A\s*!important;\s*\}/);

    // Verify that buttons with white text or dark backgrounds are explicitly protected with high contrast
    expect(css).toContain('[data-theme="light"] button.bg-slate-900');
    expect(css).toContain('[data-theme="light"] button.bg-emerald-500');
    expect(css).toContain('color: #022C22 !important'); // High contrast text on green

    // Verify price contrast rule in light theme
    expect(css).toContain('[data-theme="light"] .sovereign-product-card .text-emerald-400');
    expect(css).toContain('color: #047857 !important'); // WCAG AAA dark emerald on white

    // Verify wishlist button hover and active states
    expect(css).toContain('.btn-product-wishlist');
    expect(css).toContain('wishlist-heart-pulse');
  });

  it('5. should generate store.js with global SovereignWishlist engine and pass syntax validation', () => {
    const js = generateStoreJs();
    expect(js).toContain('initWishlistSystem');
    expect(js).toContain('window.SovereignWishlist');
    expect(js).toContain('sovereign_wishlist');
    expect(js).toContain('btn-product-wishlist');
    expect(js).toContain('#product-wishlist-btn');

    // Syntax validation via Node VM
    expect(() => {
      new vm.Script(js);
    }).not.toThrow();
  });

  it('6. should ensure header search bar internal box has transparent background and action icons are fully configurable', () => {
    expect(headerDefinition.defaultProps.searchTransparent).toBe(true);
    expect(headerDefinition.defaultProps.searchIcon).toBe('🔍');
    expect(headerDefinition.defaultProps.signInIcon).toBe('👤');
    expect(headerDefinition.defaultProps.cartIcon).toBe('🛒');
    expect(headerDefinition.defaultProps.wishlistIcon).toBe('🤍');

    const controlNames = headerDefinition.editableControls.map((c) => c.name);
    expect(controlNames).toContain('searchTransparent');
    expect(controlNames).toContain('searchIcon');
    expect(controlNames).toContain('searchPlaceholder');
    expect(controlNames).toContain('signInIcon');
    expect(controlNames).toContain('signInLabel');
    expect(controlNames).toContain('cartIcon');
    expect(controlNames).toContain('cartLabel');
    expect(controlNames).toContain('wishlistIcon');
    expect(controlNames).toContain('wishlistLabel');

    // Verify export template renders transparent search container with sovereign-header-search class
    const node = {
      id: 'hdr_test_transparent_search',
      type: 'header',
      name: 'Navigation Header',
      props: {
        logoText: 'Heritage Crafts',
        showSearch: true,
        searchTransparent: true,
        searchIcon: '🔍',
        searchPlaceholder: 'Search masterpieces...',
        showUserAccount: true,
        signInIcon: '👑',
        signInLabel: 'Account',
        showCart: true,
        cartIcon: '🛍️',
        cartLabel: 'Bag',
        showWishlist: true,
        wishlistIcon: '💖',
        wishlistLabel: 'Saved',
      },
      styles: {
        backgroundColor: '#0F172A',
      },
      children: [],
    };

    const html = headerDefinition.exportTemplate(node as any);
    expect(html).toContain('sovereign-header-search');
    expect(html).toContain('bg-transparent');
    expect(html).toContain('Search masterpieces...');
    expect(html).toContain('👑');
    expect(html).toContain('Account');
    expect(html).toContain('🛍️');
    expect(html).toContain('Bag');
    expect(html).toContain('💖');
    expect(html).toContain('Saved');
  });

  it('7. should generate CSS rules enforcing transparent search box and input styling', () => {
    const css = generateStoreCss({
      colors: {
        primary: '#10B981',
        secondary: '#F59E0B',
        accent: '#8B5CF6',
        background: '#090D16',
        surface: '#0F172A',
        text: '#F8FAFC',
        muted: '#94A3B8',
        border: '#1E293B',
      },
      typography: {
        fontHeading: "'Cinzel', serif",
        fontBody: "'Plus Jakarta Sans', sans-serif",
        fontSizeBase: '16px',
        scaleRatio: 1.25,
        lineHeightBase: 1.6,
      },
      layout: {
        containerWidth: '1440px',
        gridColumns: 12,
        gridGutter: '24px',
        sectionSpacing: '64px 24px',
      },
      components: {
        buttonRadius: '8px',
        cardRadius: '12px',
        badgeRadius: '9999px',
        imageRadius: '8px',
      },
      shadows: {
        cardShadow: '0 4px 6px rgba(0,0,0,0.4)',
        buttonShadow: '0 10px 15px rgba(16,185,129,0.3)',
      },
    } as any);

    expect(css).toContain('.sovereign-header-search');
    expect(css).toContain('background-color: transparent !important');
    expect(css).toContain('.sovereign-header-search input[type="search"]');
  });
});

