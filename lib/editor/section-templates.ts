import { ComponentNode } from '@/lib/schemas/blueprint';
import { SectionCategory } from '@/lib/schemas/nesting-rules';
import { generateUniqueId } from '@/lib/schemas/id-generator';

export interface SectionTemplate {
  id: string;
  type: string;
  name: string;
  category: SectionCategory;
  description: string;
  icon: string;
  defaultProps: Record<string, any>;
  defaultStyles?: Record<string, any>;
  children?: ComponentNode[];
}

export const SECTION_TEMPLATES: SectionTemplate[] = [
  // ==========================================
  // MARKETING
  // ==========================================
  {
    id: 'tmpl_hero',
    type: 'hero',
    name: 'Hero Showcase Banner',
    category: 'Marketing',
    description: 'High-impact full-width banner with headline, call-to-action buttons, and artisan imagery.',
    icon: 'auto_awesome',
    defaultProps: {
      title: 'Artisan Treasures Handcrafted With Soul',
      subtitle: 'Ethically sourced regional craftsmanship direct from master heritage weavers and sculptors.',
      ctaText: 'Explore Collection',
      ctaLink: '/shop',
      secondaryCtaText: 'Our Heritage',
      secondaryCtaLink: '/story',
      imageUrl: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1600&q=80',
      alignment: 'center',
    },
    defaultStyles: {
      padding: '80px 24px',
      color: '#FFFFFF',
    },
  },
  {
    id: 'tmpl_carousel',
    type: 'carousel',
    name: 'Promo & Story Carousel',
    category: 'Marketing',
    description: 'Interactive slide deck showcasing festive deals, new seasonal arrivals, and featured artisans.',
    icon: 'view_carousel',
    defaultProps: {
      autoplay: true,
      autoPlay: true,
      interval: 5000,
      autoPlayInterval: 5000,
      slides: [
        {
          id: 'slide-1',
          title: 'Royal Brass & Bell Metal',
          subtitle: 'Hand-cast heirloom centerpieces forged by generational metalsmiths.',
          description: 'Hand-cast heirloom centerpieces forged by generational metalsmiths.',
          imageUrl: 'https://images.unsplash.com/photo-1606293926075-69a00dbfde81?auto=format&fit=crop&w=1200&q=80',
          ctaText: 'Shop Brass',
          ctaLink: '/shop?cat=brass',
        },
        {
          id: 'slide-2',
          title: 'Authentic Banarasi Weaves',
          subtitle: 'Zari woven pure mulberry silks from ancient Varanasi master looms.',
          description: 'Zari woven pure mulberry silks from ancient Varanasi master looms.',
          imageUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
          ctaText: 'View Silks',
          ctaLink: '/shop?cat=textiles',
        },
      ],
    },
  },
  {
    id: 'tmpl_announcement',
    type: 'announcement-bar',
    name: 'Top Announcement Bar',
    category: 'Marketing',
    description: 'Prominent header banner displaying multiple notices, promo codes, icons, images, and HTML blocks.',
    icon: 'campaign',
    defaultProps: {
      message: '✨ Complimentary Pan-India Delivery on orders above ₹1,999 | Code: HERITAGE10',
      icon: 'campaign',
      badgeText: 'Live Offer',
      showBadge: true,
      ctaText: 'Claim Offer',
      showCta: true,
      linkUrl: '/shop',
      displayMode: 'marquee',
      scrollMode: true,
      barPlacement: 'static',
      contentAlignment: 'center',
      separatorStyle: 'sparkle',
      closable: true,
      items: [
        {
          id: 'ann_item_1',
          kind: 'icon',
          enabled: true,
          slot: 'left',
          icon: 'local_shipping',
          text: 'Free Pan-India Express Shipping on orders above ₹1,999',
          badgeText: 'Free Delivery',
          ctaText: 'Shop Now',
          linkUrl: '/shop',
        },
        {
          id: 'ann_item_2',
          kind: 'promo',
          enabled: true,
          slot: 'center',
          icon: 'redeem',
          text: 'Flat 10% Off First Order',
          promoCode: 'WELCOME10',
          ctaText: 'Apply Offer',
          linkUrl: '/shop',
        },
      ],
    },
    defaultStyles: {
      backgroundColor: '#064E3B',
      color: '#A7F3D0',
      fontSize: '12px',
      padding: '8px 16px',
    },
  },
  {
    id: 'tmpl_announcement_static_multi',
    type: 'announcement-bar',
    name: 'Static Multi-Block Announcement & HTML Bar',
    category: 'Marketing',
    description: 'Static 3-slot bar combining HTML widgets, icons, images, promo badges, and links.',
    icon: 'view_column',
    defaultProps: {
      displayMode: 'split',
      scrollMode: false,
      barPlacement: 'static',
      contentAlignment: 'between',
      separatorStyle: 'pipe',
      closable: true,
      items: [
        {
          id: 'ann_split_left',
          kind: 'icon',
          enabled: true,
          slot: 'left',
          icon: 'verified',
          text: '100% Authentic & Insured',
          iconColor: '#10B981',
        },
        {
          id: 'ann_split_center',
          kind: 'html',
          enabled: true,
          slot: 'center',
          htmlMarkup: '<span class="inline-flex items-center gap-1.5 font-bold"><span class="px-2 py-0.5 rounded bg-black/20 text-[10px] uppercase">FLASH</span><span>Limited Time Storewide Offers Live</span></span>',
        },
        {
          id: 'ann_split_right',
          kind: 'promo',
          enabled: true,
          slot: 'right',
          text: 'Use Code:',
          promoCode: 'SAVE15',
          ctaText: 'Shop Sale',
          linkUrl: '/shop',
          ctaStyle: 'pill',
        },
      ],
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      color: '#F8FAFC',
      fontSize: '12px',
      padding: '10px 16px',
    },
  },
  {
    id: 'tmpl_newsletter',
    type: 'newsletter',
    name: 'Newsletter Signup',
    category: 'Marketing',
    description: 'Lead generation banner offering discounts and story dispatches in exchange for email.',
    icon: 'mark_email_unread',
    defaultProps: {
      title: 'Join The Heritage Circle',
      subtitle: 'Subscribe for artisan dispatches, private studio previews, and ₹500 off your initial order.',
      buttonText: 'Subscribe',
      placeholder: 'Enter your email address',
      disclaimer: 'We respect your inbox. Unsubscribe anytime.',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '56px 24px',
    },
  },

  // ==========================================
  // PRODUCTS
  // ==========================================
  {
    id: 'tmpl_product_grid',
    type: 'product-grid',
    name: 'Product Catalog Grid',
    category: 'Products',
    description: 'Dynamic grid of products bound to database catalog with badges, pricing, and cart buttons.',
    icon: 'grid_view',
    defaultProps: {
      title: 'Curated Heritage Artifacts',
      subtitle: 'Individually numbered masterworks crafted in limited seasonal runs.',
      columns: 3,
      limit: 6,
      categoryFilter: 'all',
      featuredOnly: false,
    },
  },
  {
    id: 'tmpl_collection_list',
    type: 'collection-list',
    name: 'Curated Collections',
    category: 'Products',
    description: 'Editorial showcase grouping artifacts by craft, material, region, and design aesthetic.',
    icon: 'collections_bookmark',
    defaultProps: {
      title: 'Explore Collections',
      subtitle: 'Centuries of tradition categorized by ancient craft disciplines.',
      layout: 'grid',
      cardShape: 'rounded-2xl',
      cardAlignment: 'left',
      sectionAlign: 'left',
      collections: [
        {
          id: 'col_brass',
          title: 'Cast Brass & Bronze',
          count: 18,
          imageUrl: 'https://images.unsplash.com/photo-1606293926075-69a00dbfde81?auto=format&fit=crop&w=600&q=80',
          linkUrl: '/shop?cat=brass',
        },
        {
          id: 'col_silk',
          title: 'Heritage Weaves & Silks',
          count: 24,
          imageUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80',
          linkUrl: '/shop?cat=textiles',
        },
        {
          id: 'col_terracotta',
          title: 'Terracotta & Pottery',
          count: 14,
          imageUrl: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=600&q=80',
          linkUrl: '/shop?cat=terracotta',
        },
      ],
    },
  },
  {
    id: 'tmpl_category_tiles',
    type: 'category-tile',
    name: 'Category Explorer Tiles',
    category: 'Products',
    description: 'Visual category navigator with iconography and rapid filtering links.',
    icon: 'category',
    defaultProps: {
      title: 'Sacred Pooja & Bell Metal',
      itemCount: '28 Items',
      icon: 'flare',
      linkUrl: '/shop?cat=pooja',
    },
  },
  {
    id: 'tmpl_product_card',
    type: 'product-card',
    name: 'Featured Spotlight Product',
    category: 'Products',
    description: 'Individual spotlight product card with high-resolution gallery, price tag, and quick-buy.',
    icon: 'package_2',
    defaultProps: {
      name: 'Hand-Cast Brass Mayur Urli (12 Inch)',
      price: 3499,
      comparePrice: 4299,
      imageUrl: 'https://images.unsplash.com/photo-1606293926075-69a00dbfde81?auto=format&fit=crop&w=800&q=80',
      badge: 'Heritage Classic',
      productId: 'prod_urli_01',
    },
  },

  // ==========================================
  // CONTENT
  // ==========================================
  {
    id: 'tmpl_image_with_text',
    type: 'image-with-text',
    name: 'Artisan Story Feature',
    category: 'Content',
    description: 'Editorial 50/50 split layout spotlighting the master creator behind the artifacts.',
    icon: 'menu_book',
    defaultProps: {
      title: 'Forged by Master Somnath of Moradabad',
      description: 'Every brass urli undergoes 14 days of lost-wax casting, manual chiseling, and natural tamarind polishing. Our artisans preserve ancient guild standards without industrial shortcuts.',
      imageUrl: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80',
      imagePosition: 'left',
      ctaText: 'Meet The Artisans',
      ctaLink: '/about',
    },
  },
  {
    id: 'tmpl_rich_text',
    type: 'rich-text',
    name: 'Rich Text / Prose Block',
    category: 'Content',
    description: 'Formatted narrative section with typography hierarchy, blockquotes, and heritage prose.',
    icon: 'history_edu',
    defaultProps: {
      heading: 'The SellerHub Philosophy',
      subheading: 'Why Handcrafted Matters In An Era Of Mass Replication',
      content: '<p class="mb-4">True luxury is not defined by robotic uniformity, but by the subtle fingerprint of the human artisan. When you place a hand-cast bronze idol in your home, you welcome a lineage stretching back over eight centuries.</p><p>We cut out extractive middlemen, ensuring 82% of retail value flows directly to artisan cooperatives.</p>',
      alignment: 'center',
    },
  },
  {
    id: 'tmpl_icon_box',
    type: 'icon-box',
    name: 'Icon & Graphic Callout Block',
    category: 'Content',
    description: 'Customizable Material icon or badge image with formatted heading, subtitle, sizing, and link.',
    icon: 'verified',
    defaultProps: {
      icon: 'verified',
      title: '100% Authentic & Insured',
      subtitle: 'Quality verified before every dispatch with live order tracking.',
      iconPlacement: 'left',
      iconShape: 'circle',
      sectionAlign: 'left',
    },
    defaultStyles: {
      padding: '16px 20px',
      iconSize: '28px',
      iconColor: '#10B981',
      iconBgColor: 'rgba(16, 185, 129, 0.12)',
    },
  },
  {
    id: 'tmpl_custom_html',
    type: 'custom-html',
    name: 'Custom HTML Embed',
    category: 'Content',
    description: 'Embed custom HTML widgets, video players, Google Maps, trust seals, or external scripts.',
    icon: 'code',
    defaultProps: {
      rawHtml: '<div style="padding: 24px; text-align: center; border: 1px dashed #334155; border-radius: 12px; background: rgba(15, 23, 42, 0.4);"><h4 style="color: #10b981; font-weight: 700; margin-bottom: 8px;">✨ Artisan Authenticity Seal</h4><p style="color: #94a3b8; font-size: 13px;">Every parcel includes a signed certificate of origin and GI-tagged geographic indicator documentation.</p></div>',
      html: '<div style="padding: 24px; text-align: center; border: 1px dashed #334155; border-radius: 12px; background: rgba(15, 23, 42, 0.4);"><h4 style="color: #10b981; font-weight: 700; margin-bottom: 8px;">✨ Artisan Authenticity Seal</h4><p style="color: #94a3b8; font-size: 13px;">Every parcel includes a signed certificate of origin and GI-tagged geographic indicator documentation.</p></div>',
    },
  },
  {
    id: 'tmpl_bootstrap_element',
    type: 'bootstrap-element',
    name: 'Bootstrap 6 Component',
    category: 'Content',
    description: 'Semantic Bootstrap component with customizable HTML, utility classes, scoped CSS, and JS logic.',
    icon: 'code_blocks',
    defaultProps: {
      title: 'Bootstrap Component',
      htmlMarkup: `<div class="card shadow-sm border-0 rounded-4 overflow-hidden p-4 bg-body-tertiary">
  <div class="d-flex align-items-center gap-3 mb-3">
    <span class="badge bg-primary-subtle text-primary border border-primary-subtle rounded-pill px-3 py-2 fw-semibold">Bootstrap 6</span>
    <span class="text-body-secondary small">Customizable in Inspector</span>
  </div>
  <h4 class="fw-bold text-body-emphasis mb-2">Modern Responsive Bootstrap Component</h4>
  <p class="text-body-secondary small mb-4">Edit this element's HTML markup, utility classes, and custom JS in the right code panel.</p>
  <div>
    <button type="button" class="btn btn-primary px-4 py-2 fw-semibold rounded-pill">Action Button →</button>
  </div>
</div>`,
      bootstrapClasses: '',
      customCss: '',
      customJs: '',
    },
  },
  {
    id: 'tmpl_image',
    type: 'image',
    name: 'Standalone Visual Banner',
    category: 'Content',
    description: 'Full-bleed photographic banner or brand graphic with custom aspect ratio.',
    icon: 'image',
    defaultProps: {
      src: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1400&q=80',
      alt: 'Artisan Workshop Scene',
      caption: 'Clay sculpting in Kumartuli, Kolkata',
      aspectRatio: '16/9',
      fit: 'cover',
    },
  },

  // ==========================================
  // TRUST
  // ==========================================
  {
    id: 'tmpl_testimonials',
    type: 'testimonials',
    name: 'Customer Testimonials',
    category: 'Trust',
    description: 'Customer reviews, verified user quotes, and star ratings building buyer confidence.',
    icon: 'grade',
    defaultProps: {
      title: 'Revered By Collectors Across 32 Nations',
      subtitle: 'Read genuine reviews from connoisseurs who cherish living Indian heritage.',
      reviews: [
        {
          id: 'test-1',
          author: 'Dr. Radhika Iyer',
          location: 'Architectural Historian, Mumbai',
          rating: 5,
          text: 'The bronze Mayur Urli is an extraordinary piece. You can immediately feel the heavy brass weight and the intricacy of the feather chiseling.',
        },
        {
          id: 'test-2',
          author: 'Julian Vance-Moreau',
          location: 'Interior Curator, London',
          rating: 5,
          text: 'Packaging was museum-grade. The banarasi wall hanging arrived in pristine condition within 4 days. Exemplary sovereign craftsmanship.',
        },
      ],
    },
  },
  {
    id: 'tmpl_policy_block',
    type: 'policy-block',
    name: 'Trust Badges & Policies',
    category: 'Trust',
    description: 'Guarantees for insured transit, tamper-proof packaging, and certified origin.',
    icon: 'verified_user',
    defaultProps: {
      title: 'The SellerHub Guarantee',
      policies: [
        { icon: 'local_shipping', title: 'Insured Transit', desc: 'Zero transit risk with guaranteed replacement' },
        { icon: 'verified', title: '100% Authentic GI Tag', desc: 'Certified origin from verified master clusters' },
        { icon: 'published_with_changes', title: '7-Day Easy Exchange', desc: 'Hassle-free reverse pickups across India' },
        { icon: 'lock', title: '256-Bit SSL Checkout', desc: 'Secure encrypted UPI, Cards, NetBanking' },
      ],
    },
  },
  {
    id: 'tmpl_badge',
    type: 'badge',
    name: 'Trust Badge / Pill',
    category: 'Trust',
    description: 'Compact badge highlighting artisan credentials or product awards.',
    icon: 'workspace_premium',
    defaultProps: {
      text: 'Verified National Awardee Craft',
      variant: 'success',
      icon: 'verified_user',
    },
  },

  // ==========================================
  // SUPPORT
  // ==========================================
  {
    id: 'tmpl_contact_form',
    type: 'contact-form',
    name: 'Inquiry & Support Form',
    category: 'Support',
    description: 'Direct contact form for custom bespoke commissions, bulk corporate gifts, and order support.',
    icon: 'chat',
    defaultProps: {
      title: 'Get In Touch With Our Curators',
      subtitle: 'Need bespoke sizing, corporate gift hampers, or live video consultation? Message our team.',
      recipientEmail: 'curator@heritagecrafts.in',
      showPhone: true,
      showMap: true,
    },
  },
  {
    id: 'tmpl_faq',
    type: 'faq',
    name: 'FAQ Accordion',
    category: 'Support',
    description: 'Expandable frequently asked questions covering shipping SLAs, maintenance, and returns.',
    icon: 'quiz',
    defaultProps: {
      title: 'Frequently Answered Questions',
      subtitle: 'Everything you need to know about artifact maintenance and insured logistics.',
      items: [
        {
          question: 'How do I care for and polish solid brass artifacts?',
          answer: 'Use a gentle paste of tamarind pulp and salt or traditional brasso with a soft microfiber cloth. Rinse with warm water and dry immediately to avoid water spotting.',
        },
        {
          question: 'Are transit shipments insured against accidental damage?',
          answer: 'Yes, 100% of our orders are shipped in shock-absorbing dual-wall corrugated crating and insured against accidental transit transit damage.',
        },
        {
          question: 'What is the estimated delivery timeframe?',
          answer: 'Metro locations receive deliveries within 2 to 4 business days. Regional and international orders are delivered within 5 to 8 business days.',
        },
      ],
    },
  },
  {
    id: 'tmpl_store_map',
    type: 'store-map',
    name: 'Flagship Atelier & Map',
    category: 'Support',
    description: 'Interactive map and flagship studio address card with operating hours and directions.',
    icon: 'location_on',
    defaultProps: {
      title: 'Visit Our Heritage Atelier & Foundry',
      subtitle: 'Witness master metalsmiths and textile artists in person at our flagship guildhouse in the Pink City.',
      atelierName: 'Jaipur Flagship Atelier & Guildhouse',
      address: '42 Hawa Mahal Road, Badi Chaupar, Jaipur, Rajasthan 302002',
      phone: '+91 98765 43210',
      email: 'concierge@artisancrafts.in',
      hours: 'Monday – Saturday: 10:00 AM – 8:00 PM IST',
      directionsUrl: 'https://maps.google.com/?q=Hawa+Mahal+Jaipur',
      coordinates: '26.9239° N, 75.8267° E',
    },
    defaultStyles: {
      padding: '48px 24px',
    },
  },

  // ==========================================
  // COMMERCE
  // ==========================================
  {
    id: 'tmpl_cart_summary',
    type: 'cart-summary',
    name: 'Cart Overview & Checkout',
    category: 'Commerce',
    description: 'Shopping cart drawer or page section with order items, pricing calculation, and checkout trigger.',
    icon: 'shopping_cart',
    defaultProps: {
      title: 'Your Heritage Collection',
      emptyCartMessage: 'Your cart is waiting for masterworks.',
      checkoutButtonText: 'Proceed to Secure Checkout',
    },
  },
  {
    id: 'tmpl_checkout_summary',
    type: 'checkout-summary',
    name: 'Order Breakdown Summary',
    category: 'Commerce',
    description: 'Complete breakdown of subtotal, tax calculation, shipping rate, and courier SLA.',
    icon: 'credit_card',
    defaultProps: {
      title: 'Order Summary',
      includeTax: true,
      includeShipping: true,
    },
  },
  {
    id: 'tmpl_button',
    type: 'button',
    name: 'Call To Action Button',
    category: 'Commerce',
    description: 'Versatile action button for links, forms, or immediate checkout triggers.',
    icon: 'touch_app',
    defaultProps: {
      label: 'Acquire Artifact',
      linkUrl: '/cart',
      variant: 'primary',
      size: 'large',
    },
    defaultStyles: {
      backgroundColor: '#10B981',
      color: '#022C22',
      borderRadius: '8px',
      padding: '12px 24px',
    },
  },

  // ==========================================
  // LAYOUT
  // ==========================================
  {
    id: 'tmpl_section_container',
    type: 'section-container',
    name: 'Section Container',
    category: 'Layout',
    description: 'Structural container wrapper with customizable max-width, background, and inner padding.',
    icon: 'aspect_ratio',
    defaultProps: {
      maxWidth: '1280px',
    },
    defaultStyles: {
      padding: '64px 24px',
      display: 'block',
    },
    children: [],
  },
  {
    id: 'tmpl_grid_container',
    type: 'grid-container',
    name: 'Responsive Grid Container',
    category: 'Layout',
    description: '2, 3, or 4-column responsive grid container to group product cards, badges, and story tiles.',
    icon: 'grid_on',
    defaultProps: {
      columns: 3,
      gap: '24px',
    },
    defaultStyles: {
      display: 'grid',
      gap: '24px',
    },
    children: [],
  },
  {
    id: 'tmpl_column_container',
    type: 'column-container',
    name: 'Flex Stack Container',
    category: 'Layout',
    description: 'Vertical or horizontal flexible container to stack buttons, badges, and textual descriptions.',
    icon: 'view_agenda',
    defaultProps: {
      direction: 'column',
      gap: '16px',
    },
    defaultStyles: {
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
    },
    children: [],
  },
  // ==========================================
  // BENCHMARK E-COMMERCE & VIDEO SUITE
  // (Cashify, DeoDap, Flipkart, NewJaisa, Saudewala, XtraCover, Reboot, Multybyte)
  // ==========================================
  {
    id: 'tmpl_video_cards',
    type: 'video-cards',
    name: 'Shoppable Video Reels Grid',
    category: 'Marketing',
    description: 'Vertical 9:16 reels grid with auto-play, sound toggle, and shoppable product cards.',
    icon: 'smart_display',
    defaultProps: {
      title: 'Shoppable Video Showcase & Live Reels',
      subtitle: 'Watch authentic product demos, unboxing reviews, and craftsmanship reels in action.',
      badgeText: '🔥 Trending Video Stories',
      columns: 4,
      aspectRatio: '9:16',
      autoPlay: false,
      muted: true,
      loop: true,
      textAlign: 'left',
      cardRadius: '16px',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '64px 24px',
    },
    children: [],
  },
  {
    id: 'tmpl_flash_sale',
    type: 'flash-sale-countdown-bar',
    name: 'Lightning Flash Sale & Stock Meter',
    category: 'Marketing',
    description: 'Urgency countdown timer, stock exhaustion meter, and instant claim deal button.',
    icon: 'bolt',
    defaultProps: {
      title: '⚡ Lightning Flash Sale — Limited Warehouse Allocation',
      subtitle: 'Exclusive price reduction for next 12 hours or until allocation exhausts.',
      badgeText: '🔥 Deal of the Hour',
      claimedPercentage: 84,
      unitsRemaining: 7,
      dealPrice: 199900,
      originalPrice: 449900,
      ctaText: 'Claim Deal Now',
      ctaLink: 'shop.html',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '48px 24px',
    },
    children: [],
  },
  {
    id: 'tmpl_spec_comparison',
    type: 'spec-comparison-matrix',
    name: 'Certified Refurbished vs Retail Matrix',
    category: 'Products',
    description: 'Side-by-side spec, warranty, cost savings, and CO2 ecological comparison table.',
    icon: 'compare_arrows',
    defaultProps: {
      title: 'Certified Refurbished vs. Brand New Retail',
      subtitle: 'Uncompromised performance, factory-certified reliability, and massive financial & ecological savings.',
      badgeText: '⚖️ Value Transparency',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '64px 24px',
    },
    children: [],
  },
  {
    id: 'tmpl_refurbished_grading',
    type: 'refurbished-grading-checklist',
    name: '32-Point Quality Diagnostic Matrix',
    category: 'Trust',
    description: 'Interactive A++/A/B grade selector and 32-point hardware inspection verification.',
    icon: 'verified_user',
    defaultProps: {
      title: '32-Point Quality Diagnostic & Grading Assurance',
      subtitle: 'Every device undergoes comprehensive multi-tier hardware diagnostics, acoustic calibration, and battery health benchmarking.',
      badgeText: '🛡️ Certified Quality Matrix',
      activeGrade: 'A++',
      warrantyDuration: '12 Months Comprehensive Warranty',
      batteryHealth: '≥85% Original Health Guaranteed',
      replacementWindow: '7 Days Replacement Guarantee',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '64px 24px',
    },
    children: [],
  },
  {
    id: 'tmpl_verified_reviews',
    type: 'verified-photo-reviews',
    name: 'Verified Buyer Unboxings & Photo Reviews',
    category: 'Trust',
    description: 'Customer unboxing photo gallery with verified buyer badges and helpful voting.',
    icon: 'photo_camera',
    defaultProps: {
      title: 'Real Verified Buyer Unboxings & Photo Reviews',
      subtitle: 'See authentic condition photos and unboxing feedback from over 12,000+ verified customers nationwide.',
      badgeText: '⭐ 4.9/5 Rating (1,420+ Reviews)',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '64px 24px',
    },
    children: [],
  },
  {
    id: 'tmpl_qc_certificate',
    type: 'qc-certificate-badge',
    name: 'Digital QC Certificate & Serial Verification',
    category: 'Trust',
    description: 'Holographic certificate plaque with technician stamp and SHA-256 verification hash.',
    icon: 'military_tech',
    defaultProps: {
      title: 'Digital Certificate of Inspection & Authenticity',
      subtitle: 'Each sovereign refurbished unit is assigned an individual serialized quality ledger pass signed off by certified master engineers.',
      badgeText: '🏅 ISO 9001:2015 Quality Seal',
      certificateNumber: 'QC-2026-IND-94821',
      technicianName: 'Hardware Diagnostic Engineer #42',
      testedPoints: 32,
      securityHash: 'SHA256: 8f9c104e...3b219a',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '64px 24px',
    },
    children: [],
  },
  {
    id: 'tmpl_pincode_checker',
    type: 'pincode-checker',
    name: 'Hyperlocal Pincode Delivery & COD Checker',
    category: 'Support',
    description: '6-digit Indian PIN code validation with real-time transit estimates and COD check.',
    icon: 'pin_drop',
    defaultProps: {
      title: 'Check Express Delivery & COD at Your Pincode',
      subtitle: 'Enter your 6-digit postal code to check real-time courier dispatch speeds, cash on delivery eligibility, and local hub pickups.',
      badgeText: '📍 Hyperlocal Logistics',
      defaultPincode: '110001',
      courierPartners: 'BlueDart Air • Delhivery Express • DTDC Air',
      freeDeliveryThreshold: 'Orders above ₹499',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '48px 24px',
    },
    children: [],
  },
  {
    id: 'tmpl_exchange_valuation',
    type: 'exchange-valuation-calculator',
    name: 'Instant Device Trade-in & Buyback Calculator',
    category: 'Commerce',
    description: 'Instant buyback and trade-in estimator for smartphones and laptops with exchange bonus.',
    icon: 'published_with_changes',
    defaultProps: {
      title: 'Instant Device Trade-in & Buyback Calculator',
      subtitle: 'Calculate exact trade-in credit for your existing smartphone or laptop and apply directly against your new order.',
      badgeText: '⚡ Instant Buyback Bonus',
      baseBonus: 200000,
      ctaText: 'Claim Exchange Coupon',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '64px 24px',
    },
    children: [],
  },
  {
    id: 'tmpl_bulk_wholesale',
    type: 'bulk-wholesale-tiered-pricing',
    name: 'B2B Wholesale Tiered Pricing Table',
    category: 'Commerce',
    description: 'Volume discount tiers, GST invoice banner, and instant tiered margin savings.',
    icon: 'inventory_2',
    defaultProps: {
      title: 'Wholesale & B2B Volume Pricing Tiers',
      subtitle: 'Unlock scalable factory pricing with volume discounts, GST tax invoices, and instant bulk savings.',
      badgeText: '📦 B2B Direct Sourcing',
      productName: 'Enterprise Certified Precision Device',
      baseRetailPrice: 149900,
      gstNotice: 'Input Tax Credit (ITC) Available • GST Invoicing on Checkout',
      ctaText: 'Add Volume Tier to Cart',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '64px 24px',
    },
    children: [],
  },
  {
    id: 'tmpl_bank_offers',
    type: 'bank-offers-emi-calculator',
    name: 'Bank Discounts & No-Cost EMI Calculator',
    category: 'Commerce',
    description: 'Bank partner instant discount coupons and zero-interest monthly EMI breakdown.',
    icon: 'credit_card',
    defaultProps: {
      title: 'Instant Bank Discounts & No-Cost EMI Options',
      subtitle: 'Save up to ₹2,500 instantly on partner credit cards or split into zero-interest monthly instalments with zero down payment.',
      badgeText: '💳 Bank Partnerships',
      productPrice: 2999000,
      ctaText: 'Check Card Eligibility',
    },
    defaultStyles: {
      backgroundColor: '#0F172A',
      padding: '64px 24px',
    },
    children: [],
  },
];

/**
 * Returns section templates filtered by category and optional search term.
 */
export function getSectionTemplates(
  category?: SectionCategory | 'All',
  searchQuery?: string
): SectionTemplate[] {
  return SECTION_TEMPLATES.filter((template) => {
    const matchesCategory =
      !category || category === 'All' || template.category === category;

    const matchesSearch =
      !searchQuery ||
      searchQuery.trim() === '' ||
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.type.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesCategory && matchesSearch;
  });
}

/**
 * Instantiates a concrete ComponentNode from a SectionTemplate with fresh unique IDs.
 */
export function createComponentFromTemplate(template: SectionTemplate): ComponentNode {
  const newId = generateUniqueId(template.type);

  // Recursively clone any starter children
  const children = (template.children || []).map((child) => ({
    ...JSON.parse(JSON.stringify(child)),
    id: generateUniqueId(child.type),
  }));

  return {
    id: newId,
    type: template.type,
    name: template.name,
    props: JSON.parse(JSON.stringify(template.defaultProps || {})),
    styles: JSON.parse(JSON.stringify(template.defaultStyles || {})),
    children,
    visibility: {
      desktop: true,
      tablet: true,
      mobile: true,
      hidden: false,
    },
    locked: false,
  };
}
