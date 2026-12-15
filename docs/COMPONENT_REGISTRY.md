# Sovereign Storefront Component Registry Specification

This document provides the definitive specification for all **25 core components** in the Sovereign Storefront Builder. Each component adheres to strict typing, standard anatomy, two-way editing controls (Style, Format, Color, Placement, Size, Shape), data binding slots, and dual-mode rendering (React preview & static semantic HTML/CSS export).

---

## 1. Core Component Taxonomy & Schema Standards

Every component node in the Storefront Blueprint conforms to the following runtime and schema contract:
```typescript
interface ComponentNode {
  id: string;
  type: ComponentType;
  name?: string;
  props: Record<string, any>;
  styles: ComponentStyles;
  dataBinding?: DataBindingSlotConfig;
  visibility?: VisibilityRules;
  children?: ComponentNode[];
}

interface ComponentStyles {
  // Format / Typography
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string | number;
  lineHeight?: string;
  letterSpacing?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';

  // Color
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  accentColor?: string;
  opacity?: number;

  // Placement & Layout
  display?: 'block' | 'flex' | 'grid' | 'inline-block' | 'none';
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around';
  alignItems?: 'flex-start' | 'center' | 'flex-end' | 'stretch';
  gap?: string;
  padding?: string;
  margin?: string;
  position?: 'static' | 'relative' | 'absolute' | 'sticky';
  top?: string;
  bottom?: string;
  zIndex?: number;

  // Size
  width?: string;
  minWidth?: string;
  maxWidth?: string;
  height?: string;
  minHeight?: string;
  maxHeight?: string;

  // Shape
  borderRadius?: string;
  borderWidth?: string;
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none';
  boxShadow?: string;
  overflow?: 'visible' | 'hidden' | 'scroll' | 'auto';
  aspectRatio?: string;

  // Custom / Advanced CSS
  customCss?: string;
}
```

---

## 2. Detailed Specifications for All 25 Components

---

### 1. `announcement-bar`
* **Description**: Top-level promotional or informational ticker strip.
* **Default Props**: `{ message: "✨ Festive Season Sale: Flat 15% OFF with code FESTIVE15 | Free Express Shipping across India", linkUrl: "/collections/festive", closable: false, icon: "sparkles", ctaText: "Shop Now" }`
* **Editable Props**: `message` (string/i18n), `linkUrl` (string), `closable` (boolean), `icon` (string/SVG key), `ctaText` (string), `autoCycle` (boolean), `cycleIntervalMs` (number).
* **Editable Styles**:
  * *Style*: Banner style (`solid`, `glassmorphic`, `gradient`).
  * *Format*: Text align (`center`), font size (`13px`), weight (`500`), letter spacing (`0.5px`).
  * *Color*: Background (`#10B981` or `#1E293B`), text color (`#FFFFFF`), link color (`#FEF08A`).
  * *Placement*: Sticky top or relative flow; padding (`8px 16px`).
  * *Size*: Width (`100%`), height auto (`min-height: 38px`).
  * *Shape*: Border radius (`0px` or `rounded-b`), bottom border width (`1px`).
* **Data Binding Slots**: `settings.announcementMessage`, `campaigns.activeBanner`.
* **Allowed Parents**: `page`, `header`.
* **Allowed Children**: None (leaf node).
* **Default Anatomy**: `<div class="announcement-bar"><span class="icon"></span><p class="text"></p><a class="cta"></a><button class="close"></button></div>`.
* **Renderer Requirements**: Handles dismiss state in local session storage; smooth horizontal ticker scroll on small mobile.
* **HTML Export Requirements**: Pure semantic `<aside role="banner" class="sovereign-announcement-bar">` with CSS sticky positioning and zero external JS dependency for base rendering.

---

### 2. `header`
* **Description**: Primary navigation header featuring brand logo, menu links, search bar, currency selector, and cart trigger.
* **Default Props**: `{ logoText: "ArtisanCrafts", logoImageUrl: "", menuLinks: [{ label: "Home", href: "/" }, { label: "Catalog", href: "/catalog" }, { label: "Story", href: "/story" }], showSearch: true, showCart: true, showAccount: true, sticky: true }`
* **Editable Props**: `logoText`, `logoImageUrl`, `menuLinks` (array of label/href), `showSearch`, `showCart`, `showAccount`, `sticky`, `searchPlaceholder`.
* **Editable Styles**:
  * *Style*: Glassmorphic blur (`backdrop-blur-md`), flat solid, or borderless minimal.
  * *Format*: Menu link font weight (`600`), uppercase or title case, font size (`14px`).
  * *Color*: Background (`rgba(15, 23, 42, 0.95)`), nav link color (`#E2E8F0`), active link (`#10B981`), cart badge color (`#EF4444`).
  * *Placement*: Fixed/Sticky top `z-50`; horizontal flex distribution (`space-between`); padding (`16px 24px`).
  * *Size*: Full width (`100%`), height (`64px` - `80px`).
  * *Shape*: Bottom border (`1px solid #334155`), border-radius (`0px` or floating `16px` pill).
* **Data Binding Slots**: `store.name`, `store.logo_url`, `cart.itemCount`, `navigation.primaryMenu`.
* **Allowed Parents**: `page`.
* **Allowed Children**: `announcement-bar`, `button`, `custom-html`.
* **Default Anatomy**: `<header><div class="logo"></div><nav class="nav-links"></nav><div class="actions"><search /><cart-button /></div></header>`.
* **Renderer Requirements**: Mobile hamburger drawer slide-out with keyboard trap; live reactive cart badge counter.
* **HTML Export Requirements**: `<header class="sovereign-header">` with mobile toggle vanilla JS micro-script and accessible ARIA attributes.

---

### 3. `footer`
* **Description**: Global storefront footer containing multi-column links, brand info, copyright, social icons, newsletter, and trust badges.
* **Default Props**: `{ brandTagline: "Handcrafted Heritage & Sovereign Elegance", copyrightYear: 2026, columns: [{ title: "Shop", links: [{ label: "All Products", href: "/catalog" }] }], socialLinks: { instagram: "#", x: "#" }, showPaymentBadges: true }`
* **Editable Props**: `brandTagline`, `copyrightYear`, `columns` (array of {title, links}), `socialLinks`, `showPaymentBadges`, `showNewsletter`.
* **Editable Styles**:
  * *Style*: Multi-column dark surface or accented contrast.
  * *Format*: Heading font size (`14px`, uppercase, tracking wide); link font size (`13px`, regular).
  * *Color*: Background (`#090D16`), text (`#94A3B8`), link hover (`#10B981`), border divider (`#1E293B`).
  * *Placement*: Column grid layout (`grid-cols-1 md:grid-cols-4`); padding (`64px 24px 32px`).
  * *Size*: Width (`100%`), auto height.
  * *Shape*: Top border (`1px solid #1E293B`), rounded corners (`0px`).
* **Data Binding Slots**: `store.name`, `store.contactEmail`, `store.contactPhone`, `store.socialLinks`.
* **Allowed Parents**: `page`.
* **Allowed Children**: `newsletter`, `rich-text`, `badge`, `custom-html`.
* **Default Anatomy**: `<footer><div class="footer-columns">...</div><div class="footer-bottom"><span class="copyright"></span><div class="socials"></div></div></footer>`.
* **Renderer Requirements**: Responsive column stacking on mobile; instant link routing.
* **HTML Export Requirements**: Pure semantic `<footer>` with inline SVG icons for UPI, RuPay, Visa, Mastercard, and social networks.

---

### 4. `hero`
* **Description**: High-impact above-the-fold banner section with headline, subheadline, background media, and primary/secondary CTAs.
* **Default Props**: `{ headline: "Timeless Indian Artistry for Modern Spaces", subheadline: "Direct from master brass & textile artisans across Rajasthan.", primaryCtaText: "Explore Collection", primaryCtaUrl: "/catalog", secondaryCtaText: "Our Story", secondaryCtaUrl: "/story", backgroundType: "image", backgroundUrl: "https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1200", overlayOpacity: 0.45, alignment: "left" }`
* **Editable Props**: `headline`, `subheadline`, `primaryCtaText`, `primaryCtaUrl`, `secondaryCtaText`, `secondaryCtaUrl`, `backgroundType` (`image` | `color` | `video`), `backgroundUrl`, `overlayOpacity`, `alignment`.
* **Editable Styles**:
  * *Style*: Text alignment (`left` | `center`), overlay blend mode (`darken`, `multiply`).
  * *Format*: Headline font size (`36px` to `64px`), weight (`700` - `800`), subheadline size (`18px`).
  * *Color*: Text (`#FFFFFF`), overlay color (`#090D16`), primary button background (`#10B981`), text (`#090D16`).
  * *Placement*: Flex column with vertical center placement; padding (`96px 32px`).
  * *Size*: Width (`100%`), minHeight (`480px` - `680px` or `80vh`).
  * *Shape*: Section border radius (`0px` or `24px` card style).
* **Data Binding Slots**: `campaign.activeHero`, `store.tagline`.
* **Allowed Parents**: `page`, `section-container`.
* **Allowed Children**: `badge`, `button`, `rich-text`.
* **Default Anatomy**: `<section class="hero"><div class="hero-bg"></div><div class="hero-overlay"></div><div class="hero-content"><h1></h1><p></p><div class="ctas"></div></div></section>`.
* **Renderer Requirements**: Responsive background image with srcset and CSS aspect-ratio protection against layout shifts (CLS < 0.05).
* **HTML Export Requirements**: Optimized static HTML `<section class="sovereign-hero">` with inline CSS variables for overlay opacity.

---

### 5. `carousel`
* **Description**: Interactive sliding container for multi-banner hero promotions, featured collections, or product spotlights.
* **Default Props**: `{ slides: [{ title: "Royal Festive Brass Collection", subtitle: "Handcrafted Diya & Urli sets", imageUrl: "", ctaUrl: "/catalog" }], autoPlay: true, autoPlayIntervalMs: 5000, showArrows: true, showDots: true, loop: true }`
* **Editable Props**: `slides` (list of slide objects), `autoPlay`, `autoPlayIntervalMs`, `showArrows`, `showDots`, `loop`, `transitionEffect` (`slide` | `fade`).
* **Editable Styles**:
  * *Style*: Indicator dot active style (`pill` or `dot`), arrow button backdrop (`glassmorphic`).
  * *Format*: Slide title font typography.
  * *Color*: Arrow background (`rgba(15,23,42,0.7)`), arrow hover (`#10B981`), dot active (`#10B981`).
  * *Placement*: Relative slider container; absolute positioned controls; dots at bottom center (`bottom: 24px`).
  * *Size*: Width (`100%`), height (`420px` - `600px`).
  * *Shape*: Arrow button border radius (`9999px` full circle), slide image radius.
* **Data Binding Slots**: `store.promotions`, `collections.featured`.
* **Allowed Parents**: `page`, `section-container`.
* **Allowed Children**: `hero`, `image-with-text`, `product-card`.
* **Default Anatomy**: `<div class="carousel"><div class="track"><div class="slide">...</div></div><button class="prev"></button><button class="next"></button><div class="dots"></div></div>`.
* **Renderer Requirements**: Touch swipe gestures, keyboard arrow control, pause on hover.
* **HTML Export Requirements**: Lightweight pure JS/CSS slider with CSS scroll-snap fallback if JS is disabled.

---

### 6. `image`
* **Description**: High-performance responsive image container with lazy loading, aspect ratio locking, and caption support.
* **Default Props**: `{ src: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?q=80&w=800", alt: "Artisan Handcrafted Vase", caption: "Handmade ceramic craftsmanship", linkUrl: "", loading: "lazy", objectFit: "cover" }`
* **Editable Props**: `src`, `alt`, `caption`, `linkUrl`, `loading` (`lazy` | `eager`), `objectFit` (`cover` | `contain` | `fill`).
* **Editable Styles**:
  * *Style*: Shadow depth, border stroke.
  * *Format*: Caption text font size (`12px`, italic, muted).
  * *Color*: Border color (`#334155`), caption color (`#64748B`).
  * *Placement*: Margin auto, alignment (`center`).
  * *Size*: Width (`100%`), maxWidth (`100%`), height (`auto`), aspect ratio (`1/1`, `4/3`, `16/9`).
  * *Shape*: Border radius (`8px` - `16px`), overflow (`hidden`).
* **Data Binding Slots**: `product.featured_image`, `store.banner_image`.
* **Allowed Parents**: `page`, `section-container`, `grid-container`, `column-container`, `image-with-text`.
* **Allowed Children**: None.
* **Default Anatomy**: `<figure><img src="" alt="" loading="lazy" /><figcaption></figcaption></figure>`.
* **Renderer Requirements**: Automatic blur-up or fallback placeholder on network failure.
* **HTML Export Requirements**: Standard `<picture>` or `<img>` tag with `width`, `height`, and `decoding="async"`.

---

### 7. `image-with-text`
* **Description**: Editorial split-panel module featuring high-res imagery alongside rich textual storytelling and CTA.
* **Default Props**: `{ headline: "Every Piece Carries a Century of Heritage", description: "Our brassware is handcrafted by 4th-generation Thathera metal artisans using ancient lost-wax casting techniques.", imageUrl: "https://images.unsplash.com/photo-1544717305-2782549b5136?q=80&w=800", imagePosition: "left", ctaText: "Meet the Artisans", ctaUrl: "/story" }`
* **Editable Props**: `headline`, `description`, `imageUrl`, `imagePosition` (`left` | `right`), `ctaText`, `ctaUrl`, `showBadge`, `badgeText`.
* **Editable Styles**:
  * *Style*: Card container or seamless canvas flow.
  * *Format*: Headline font size (`32px`), paragraph font size (`16px`, line-height `1.6`).
  * *Color*: Container background, text color (`#F8FAFC`), accent badge (`#10B981`).
  * *Placement*: 2-column flex/grid with 50/50 split; reverse order on `imagePosition: right`; mobile column stack.
  * *Size*: Width (`100%`), padding (`64px 24px`).
  * *Shape*: Image border radius (`16px`), button border radius (`8px`).
* **Data Binding Slots**: `store.storyData`, `campaign.editorialFeature`.
* **Allowed Parents**: `page`, `section-container`.
* **Allowed Children**: `button`, `badge`, `rich-text`.
* **Default Anatomy**: `<div class="image-with-text"><div class="media-col"><img /></div><div class="text-col"><h2></h2><p></p><a></a></div></div>`.
* **Renderer Requirements**: Responsive flex wrap; staggered scroll animation hook.
* **HTML Export Requirements**: Semantic `<article class="sovereign-image-with-text">` with grid classes.

---

### 8. `product-grid`
* **Description**: Catalog showcase rendering a dynamic or static array of products in a multi-column responsive grid.
* **Default Props**: `{ title: "Handcrafted Best Sellers", subtitle: "Curated treasures crafted with precision", dataSource: "collection", collectionId: "all", limit: 8, columnsDesktop: 4, columnsTablet: 2, columnsMobile: 1, showPagination: false }`
* **Editable Props**: `title`, `subtitle`, `dataSource` (`collection` | `manual` | `new-arrivals`), `collectionId`, `limit` (4, 8, 12, 16), `columnsDesktop` (2, 3, 4), `columnsMobile` (1, 2), `showFilterBar` (boolean).
* **Editable Styles**:
  * *Style*: Grid gap (`24px`), section background.
  * *Format*: Section title font size (`28px`), subtitle (`15px`).
  * *Color*: Title color (`#F8FAFC`), subtitle (`#94A3B8`).
  * *Placement*: CSS Grid (`repeat(auto-fill, minmax(240px, 1fr))`); container padding (`48px 24px`).
  * *Size*: Max width (`1280px`), margin (`0 auto`).
  * *Shape*: Container border radius (`0px`).
* **Data Binding Slots**: `data_source: "products"`, `filter: { category, collectionId }`.
* **Allowed Parents**: `page`, `section-container`.
* **Allowed Children**: `product-card`, `button`.
* **Default Anatomy**: `<section class="product-grid"><header><h2></h2><p></p></header><div class="grid-body">{cards}</div></section>`.
* **Renderer Requirements**: Resolves live products from Data Adapter; handles loading skeleton state and empty state.
* **HTML Export Requirements**: Server-rendered grid of `product-card` HTML nodes with no client-side fetch required for initial load.

---

### 9. `product-card`
* **Description**: Individual product item cell showing thumbnail, badge, title, artisan name, price, strike-through MRP, and direct Add-to-Cart trigger.
* **Default Props**: `{ productId: "p_diya_01", title: "Royal Moradabad Brass Diya", price: 1499, comparePrice: 2299, currency: "INR", imageUrl: "https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=500", artisanTag: "Jaipur, RJ", rating: 4.9, reviewCount: 42, inStock: true }`
* **Editable Props**: `productId`, `title`, `price`, `comparePrice`, `currency`, `imageUrl`, `artisanTag`, `badgeText`, `showQuickAdd` (boolean), `showRating` (boolean).
* **Editable Styles**:
  * *Style*: Card background (`#0F172A`), hover elevation (`transform: translateY(-4px)`, `box-shadow`).
  * *Format*: Title font (`15px`, 600), price font (`16px`, 700), strike price (`13px`, line-through).
  * *Color*: Title (`#F1F5F9`), price (`#10B981`), compare price (`#64748B`), card border (`#1E293B`).
  * *Placement*: Flex column, button pinned to bottom; padding (`16px`).
  * *Size*: Width (`100%`), aspect ratio image (`1/1`).
  * *Shape*: Border radius (`12px`), border (`1px solid #1E293B`).
* **Data Binding Slots**: `product.id`, `product.title`, `product.price`, `product.compare_at_price`, `product.images[0]`.
* **Allowed Parents**: `product-grid`, `carousel`, `column-container`.
* **Allowed Children**: `badge`, `button`.
* **Default Anatomy**: `<article class="product-card"><div class="media"><img /><badge /></div><div class="meta"><h3></h3><p class="price"></p><button class="quick-add">Add to Cart</button></div></article>`.
* **Renderer Requirements**: Live dispatch to shopping cart store on "Add to Cart"; stock badge verification against inventory.
* **HTML Export Requirements**: SEO schema markup (`itemscope itemtype="https://schema.org/Product"`) and pre-baked price formatted in store currency.

---

### 10. `collection-list`
* **Description**: Showcase of curated product groupings (e.g., Festive Specials, Handloom Weaves, Brass Artifacts).
* **Default Props**: `{ title: "Shop by Collection", collections: [{ id: "c1", title: "Brass Decor", productCount: 24, imageUrl: "" }, { id: "c2", title: "Silk Scarves", productCount: 18, imageUrl: "" }] }`
* **Editable Props**: `title`, `collections` (array of {id, title, productCount, imageUrl, linkUrl}), `layout` (`grid` | `horizontal-scroll`).
* **Editable Styles**:
  * *Style*: Card overlay or title beneath thumbnail.
  * *Format*: Collection title font size (`18px`, bold).
  * *Color*: Text overlay (`#FFFFFF`), overlay backdrop gradient (`to top, rgba(0,0,0,0.8), transparent`).
  * *Placement*: Grid layout (2 to 4 columns); gap (`20px`).
  * *Size*: Card height (`260px` - `340px`).
  * *Shape*: Card border radius (`16px`), image overflow (`hidden`).
* **Data Binding Slots**: `collections.list`.
* **Allowed Parents**: `page`, `section-container`.
* **Allowed Children**: `category-tile`.
* **Default Anatomy**: `<section class="collection-list"><h2></h2><div class="grid">{tiles}</div></section>`.
* **Renderer Requirements**: Responsive touch scroll if horizontal mode; direct link to category routes.
* **HTML Export Requirements**: Clean semantic list `<ul class="sovereign-collections">` with accessible links.

---

### 11. `category-tile`
* **Description**: Compact visual tile representing a specific category or collection with badge count.
* **Default Props**: `{ title: "Handloom Sarees", count: 48, imageUrl: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=400", href: "/collections/sarees" }`
* **Editable Props**: `title`, `count`, `imageUrl`, `href`, `icon`.
* **Editable Styles**:
  * *Style*: Floating badge or centered text label.
  * *Format*: Category title (`16px`, 600), count (`12px`, muted).
  * *Color*: Background (`#1E293B`), text (`#FFFFFF`), count badge (`#10B981`).
  * *Placement*: Flex column or image overlay.
  * *Size*: Width (`100%`), height (`180px` - `240px`).
  * *Shape*: Border radius (`12px`), border (`1px solid #334155`).
* **Data Binding Slots**: `category.title`, `category.productCount`, `category.thumbnail`.
* **Allowed Parents**: `collection-list`, `grid-container`.
* **Allowed Children**: None.
* **Default Anatomy**: `<a class="category-tile" href=""><img /><div class="overlay"><h4></h4><span>items</span></div></a>`.
* **Renderer Requirements**: Hover zoom effect (`transform scale-105 transition-all`).
* **HTML Export Requirements**: Accessible anchor tag with embedded image and title.

---

### 12. `badge`
* **Description**: Compact micro-signal chip for labeling status, artisan origin, discounts, or tags.
* **Default Props**: `{ text: "GI Verified", variant: "success", icon: "check-circle", size: "sm" }`
* **Editable Props**: `text`, `variant` (`success` | `warning` | `info` | `sale` | `neutral`), `icon`, `size` (`xs` | `sm` | `md`).
* **Editable Styles**:
  * *Style*: Outline, pill, or solid fill.
  * *Format*: Font size (`11px` - `13px`), uppercase (`true`), font weight (`600`).
  * *Color*: Text color, background color, border color.
  * *Placement*: Inline flex with centered icon and text; padding (`4px 8px`).
  * *Size*: Auto width, height (`22px` - `28px`).
  * *Shape*: Border radius (`9999px` full pill or `4px` square).
* **Data Binding Slots**: `product.badge`, `product.discountPercent`.
* **Allowed Parents**: `product-card`, `hero`, `header`, `column-container`.
* **Allowed Children**: None.
* **Default Anatomy**: `<span class="sovereign-badge"><svg class="icon" /><span>text</span></span>`.
* **Renderer Requirements**: Instant dynamic class binding for tone.
* **HTML Export Requirements**: Inline `<span>` with scoped Tailwind / CSS utility classes.

---

### 13. `button`
* **Description**: Primary, secondary, or tertiary interactive button / link CTA.
* **Default Props**: `{ label: "Explore Products", href: "/catalog", variant: "primary", size: "md", target: "_self", icon: "arrow-right", iconPosition: "right" }`
* **Editable Props**: `label`, `href`, `variant` (`primary` | `secondary` | `outline` | `ghost`), `size` (`sm` | `md` | `lg`), `target`, `icon`, `iconPosition` (`left` | `right`).
* **Editable Styles**:
  * *Style*: Hover scale, button shadow glow (`shadow-emerald-500/20`).
  * *Format*: Font size (`14px` - `16px`), weight (`600`), tracking (`0.5px`).
  * *Color*: Background (`#10B981`), text (`#090D16`), border (`#10B981`), hover background (`#059669`).
  * *Placement*: Flex inline center; padding (`12px 24px`).
  * *Size*: Width (`auto` or `full`), minHeight (`42px`).
  * *Shape*: Border radius (`8px` default, customizable `0px` to `9999px`).
* **Data Binding Slots**: Custom action trigger or static URL.
* **Allowed Parents**: `hero`, `image-with-text`, `footer`, `header`, `column-container`, `section-container`.
* **Allowed Children**: None.
* **Default Anatomy**: `<a class="sovereign-btn" href=""><span>label</span><svg class="icon" /></a>`.
* **Renderer Requirements**: Keyboard focus indicators (WCAG AA compliant).
* **HTML Export Requirements**: Semantic `<a>` or `<button>` with pre-calculated hover styles.

---

### 14. `rich-text`
* **Description**: Formatted HTML typography block for editorials, brand declarations, policy notes, and testimonials.
* **Default Props**: `{ content: "<h2>Preserving Indian Craftsmanship</h2><p>Every purchase directly sustains traditional weaver and metal-casting communities across Rajasthan, Gujarat, and Varanasi.</p>" }`
* **Editable Props**: `content` (WYSIWYG HTML), `alignment` (`left` | `center` | `right`).
* **Editable Styles**:
  * *Style*: Prose typography spacing, drop cap option.
  * *Format*: Heading font, body font, line height (`1.75`), letter spacing.
  * *Color*: Heading color (`#F8FAFC`), body color (`#94A3B8`), link color (`#10B981`).
  * *Placement*: Centered margin or aligned container; padding (`32px 0`).
  * *Size*: Max width (`760px` or `100%`).
  * *Shape*: None.
* **Data Binding Slots**: `store.aboutHtml`, `policy.content`.
* **Allowed Parents**: `page`, `section-container`, `column-container`.
* **Allowed Children**: None.
* **Default Anatomy**: `<div class="rich-text-content prose prose-invert">...</div>`.
* **Renderer Requirements**: Sanitization of input HTML using DOMPurify.
* **HTML Export Requirements**: Sanitized HTML content placed directly within a semantic `<div>`.

---

### 15. `testimonials`
* **Description**: Customer social proof slider or grid displaying buyer quotes, avatar, rating stars, and verified purchase flags.
* **Default Props**: `{ title: "What Connoisseurs Say", items: [{ quote: "The Moradabad brass urli has transformed our Diwali entryway. Exceptional weight and finish.", author: "Sunita Sharma", location: "New Delhi", rating: 5, verified: true }] }`
* **Editable Props**: `title`, `items` (array of {quote, author, location, rating, avatarUrl, verified}), `layout` (`carousel` | `grid`), `showStars` (boolean).
* **Editable Styles**:
  * *Style*: Card surface with subtle border.
  * *Format*: Quote font italic (`15px`), author font bold (`14px`).
  * *Color*: Card background (`#0F172A`), star color (`#F59E0B`), text (`#E2E8F0`).
  * *Placement*: Grid gap (`24px`); padding (`64px 24px`).
  * *Size*: Max width (`1200px`), item width (`100%`).
  * *Shape*: Card border radius (`16px`), avatar border radius (`9999px`).
* **Data Binding Slots**: `reviews.featured`.
* **Allowed Parents**: `page`, `section-container`.
* **Allowed Children**: None.
* **Default Anatomy**: `<section class="testimonials"><h2></h2><div class="testi-grid"><div class="testi-card"><div class="stars"></div><p></p><h4></h4></div></div></section>`.
* **Renderer Requirements**: Star SVG render (1-5); review carousel navigation.
* **HTML Export Requirements**: Semantic `<section>` with JSON-LD aggregate review structure for rich snippets.

---

### 16. `newsletter`
* **Description**: Email/WhatsApp subscriber capture form offering festive discounts or VIP previews.
* **Default Props**: `{ headline: "Join the Connoisseurs Circle", subheadline: "Receive invitations to private seasonal drops and 10% off your first order.", placeholder: "Enter your email address", buttonText: "Subscribe", disclaimer: "We respect your privacy. Unsubscribe anytime.", captureChannel: "email" }`
* **Editable Props**: `headline`, `subheadline`, `placeholder`, `buttonText`, `disclaimer`, `captureChannel` (`email` | `whatsapp` | `both`), `successMessage`.
* **Editable Styles**:
  * *Style*: Form container style (boxed card vs full bleed).
  * *Format*: Headline font size (`28px`), input font size (`14px`).
  * *Color*: Box background (`#1E293B`), input background (`#090D16`), input border (`#334155`), button background (`#10B981`).
  * *Placement*: Center aligned flex column; input and button row on desktop, column on mobile.
  * *Size*: Max width (`640px`), padding (`48px 32px`).
  * *Shape*: Container border radius (`16px`), input/button border radius (`8px`).
* **Data Binding Slots**: `store.newsletterSubscribersEndpoint`.
* **Allowed Parents**: `page`, `section-container`, `footer`.
* **Allowed Children**: None.
* **Default Anatomy**: `<section class="newsletter"><h3></h3><p></p><form><input type="email" /><button type="submit"></button></form><small></small></section>`.
* **Renderer Requirements**: Form submission handler with local feedback state (success / error).
* **HTML Export Requirements**: Form tag with `method="POST"` configured to serverless subscriber endpoint.

---

### 17. `contact-form`
* **Description**: Customer inquiry form with input fields for name, email, phone, subject, and message.
* **Default Props**: `{ title: "Connect with Our Concierge", subtitle: "Custom bespoke orders, interior consultations, or corporate gifting queries.", showPhone: true, submitLabel: "Send Message" }`
* **Editable Props**: `title`, `subtitle`, `showPhone`, `showSubject`, `submitLabel`, `recipientEmail`.
* **Editable Styles**:
  * *Style*: Field floating labels or top labels; dark input styling.
  * *Format*: Label typography (`13px`, 500), input text (`14px`).
  * *Color*: Input background (`#0F172A`), focus ring (`#10B981`), text color (`#F8FAFC`).
  * *Placement*: Grid with 2 columns for name/email and full width for message.
  * *Size*: Max width (`720px`), padding (`48px 24px`).
  * *Shape*: Input border radius (`8px`), border (`1px solid #334155`).
* **Data Binding Slots**: `store.contactEmail`.
* **Allowed Parents**: `page`, `section-container`.
* **Allowed Children**: None.
* **Default Anatomy**: `<form class="contact-form"><h2></h2><div class="field-group"><input /><input /></div><textarea></textarea><button></button></form>`.
* **Renderer Requirements**: Client-side field validation, regex email check, toast notification on submit.
* **HTML Export Requirements**: Static HTML form with client-side vanilla JavaScript validator.

---

### 18. `faq`
* **Description**: Accordion list of frequently asked questions covering shipping, authenticity, returns, and artisan provenance.
* **Default Props**: `{ title: "Frequently Asked Questions", items: [{ question: "Are your brass items solid brass or plated?", answer: "All items are 100% solid virgin brass cast by hand, weighing between 1.2kg and 4.5kg with a protective antique lacquer finish." }, { question: "How long does shipping take across India?", answer: "Orders are dispatched within 24-48 hours via BlueDart or Delhivery Express, arriving in 3-5 business days." }] }`
* **Editable Props**: `title`, `subtitle`, `items` (array of {question, answer}), `allowMultipleOpen` (boolean).
* **Editable Styles**:
  * *Style*: Divided list or individual rounded cards.
  * *Format*: Question font size (`16px`, 600), answer font size (`14px`, 400).
  * *Color*: Question text (`#F1F5F9`), answer text (`#94A3B8`), active icon color (`#10B981`), item border (`#1E293B`).
  * *Placement*: Vertical stack; accordion toggle right icon; padding (`48px 24px`).
  * *Size*: Max width (`840px`), margin (`0 auto`).
  * *Shape*: Card border radius (`8px`), bottom divider (`1px`).
* **Data Binding Slots**: `store.faqs`.
* **Allowed Parents**: `page`, `section-container`.
* **Allowed Children**: None.
* **Default Anatomy**: `<div class="faq-accordion"><h2></h2><div class="faq-item"><button class="faq-question"><span></span><svg /></button><div class="faq-answer"><p></p></div></div></div>`.
* **Renderer Requirements**: Smooth height animation on toggle; ARIA `aria-expanded` attributes.
* **HTML Export Requirements**: Semantic `<details><summary>` HTML5 tags or micro-JS toggle script.

---

### 19. `cart-summary`
* **Description**: Cart drawer or dedicated cart page table listing line items, quantities, subtotal, and checkout trigger.
* **Default Props**: `{ title: "Your Shopping Bag", emptyMessage: "Your bag is empty. Explore our handcrafted arrivals.", showCouponInput: true, checkoutButtonText: "Proceed to Sovereign Checkout" }`
* **Editable Props**: `title`, `emptyMessage`, `showCouponInput`, `checkoutButtonText`, `showShippingCalculator`.
* **Editable Styles**:
  * *Style*: Drawer slide-over or full table layout.
  * *Format*: Item title (`15px`), price font (`15px`, bold), total summary font (`18px`, 700).
  * *Color*: Background (`#0F172A`), item divider (`#1E293B`), checkout button (`#10B981`).
  * *Placement*: Flex column with sticky checkout summary at bottom.
  * *Size*: Drawer width (`420px`), or full container width.
  * *Shape*: Border radius (`16px` on desktop).
* **Data Binding Slots**: `cart.items`, `cart.subtotal`, `cart.currency`.
* **Allowed Parents**: `page`, `header`.
* **Allowed Children**: `button`, `custom-html`.
* **Default Anatomy**: `<div class="cart-summary"><h2></h2><ul class="line-items"></ul><div class="totals"><div class="subtotal"></div><button class="checkout-btn"></button></div></div>`.
* **Renderer Requirements**: Reactive updates when quantities change; communicates with LocalStorage cart state.
* **HTML Export Requirements**: Pre-rendered empty or placeholder state with client-side hydrate script.

---

### 20. `checkout-summary`
* **Description**: Checkout page summary card calculating items subtotal, GST tax breakdown, shipping rates, and final payable amount.
* **Default Props**: `{ showTaxBreakdown: true, showShippingBadge: true, guaranteeBadgeText: "100% Genuine Artisan Craft Guaranteed" }`
* **Editable Props**: `showTaxBreakdown`, `showShippingBadge`, `guaranteeBadgeText`, `accentBadgeIcon`.
* **Editable Styles**:
  * *Style*: Clean card with breakdown table.
  * *Format*: Line item font (`14px`), total font (`20px`, 700).
  * *Color*: Background (`#1E293B`), total highlight (`#10B981`), border (`#334155`).
  * *Placement*: Sticky sidebar or right checkout column; padding (`24px`).
  * *Size*: Width (`100%`), maxWidth (`480px`).
  * *Shape*: Border radius (`12px`), border (`1px solid #334155`).
* **Data Binding Slots**: `checkout.breakdown`, `logistics.selectedRate`, `tax.calculatedGst`.
* **Allowed Parents**: `page`, `column-container`.
* **Allowed Children**: `badge`, `button`.
* **Default Anatomy**: `<div class="checkout-summary"><div class="lines"></div><hr /><div class="final-row"><span>Total Payable</span><span class="total"></span></div></div>`.
* **Renderer Requirements**: Real-time recalculation as delivery pincode is selected in logistics step.
* **HTML Export Requirements**: Server-rendered template with token placeholders for checkout calculations.

---

### 21. `policy-block`
* **Description**: Structured legal, shipping, refund, and GI tag certification policy block.
* **Default Props**: `{ policyType: "shipping", title: "Shipping & Fulfillment SLA", content: "Orders are dispatched within 24 hours. Express air delivery takes 2-4 days across tier 1 and tier 2 cities in India." }`
* **Editable Props**: `policyType` (`shipping` | `refund` | `privacy` | `terms` | `custom`), `title`, `content`.
* **Editable Styles**:
  * *Style*: Document layout with callout box.
  * *Format*: Heading font size (`22px`), body line height (`1.7`).
  * *Color*: Background (`#0F172A`), text (`#CBD5E1`), callout border (`#3B82F6`).
  * *Placement*: Container padding (`40px 24px`); max-width (`800px`).
  * *Size*: Width (`100%`).
  * *Shape*: Border radius (`8px`), border (`1px solid #1E293B`).
* **Data Binding Slots**: `settings.shippingPolicy`, `settings.refundPolicy`.
* **Allowed Parents**: `page`, `section-container`.
* **Allowed Children**: `rich-text`.
* **Default Anatomy**: `<div class="policy-block"><h2></h2><div class="policy-body"></div></div>`.
* **Renderer Requirements**: Plain text / Markdown markdown rendering.
* **HTML Export Requirements**: Static semantic `<section>` with rich text formatting.

---

### 22. `custom-html`
* **Description**: Sandboxed raw HTML, SVG, or embed block for custom widgets, third-party badges, or bespoke scripts.
* **Default Props**: `{ htmlContent: "<div class=\"p-4 text-center text-sm text-slate-400 border border-dashed border-slate-700 rounded-lg\">Custom Embed Area</div>", sanitize: true }`
* **Editable Props**: `htmlContent` (code editor string), `sanitize` (boolean).
* **Editable Styles**:
  * *Style*: Outer wrapper styling.
  * *Format*: Inherited.
  * *Color*: Inherited.
  * *Placement*: Margin, padding.
  * *Size*: Width (`100%`), height (`auto`).
  * *Shape*: Border radius, overflow (`hidden`).
* **Data Binding Slots**: None (custom variables supported via templating `{{store.name}}`).
* **Allowed Parents**: `page`, `section-container`, `column-container`.
* **Allowed Children**: None (leaf).
* **Default Anatomy**: `<div class="custom-html-wrapper"><!-- User HTML --></div>`.
* **Renderer Requirements**: DOMPurify sanitization in safe mode; script tags disabled in interactive visual editor.
* **HTML Export Requirements**: Exported as raw markup wrapped in designated container.

---

### 23. `section-container`
* **Description**: Full-width or boxed vertical structural section that houses other component blocks.
* **Default Props**: `{ containerWidth: "boxed", backgroundType: "color", id: "section-1" }`
* **Editable Props**: `containerWidth` (`boxed` | `full` | `narrow`), `backgroundType` (`color` | `gradient` | `image`), `backgroundImageUrl`, `id` (anchor ID).
* **Editable Styles**:
  * *Style*: Background gradient, backdrop filter.
  * *Format*: Inherited typography styles.
  * *Color*: Background color (`#090D16`), border top/bottom color.
  * *Placement*: Vertical padding (`48px` to `120px`), horizontal padding (`24px`).
  * *Size*: Width (`100%`), max-width (`1280px` when boxed).
  * *Shape*: Border radius (`0px` or `32px` island section).
* **Data Binding Slots**: None.
* **Allowed Parents**: `page`.
* **Allowed Children**: Any component except `page` and another `section-container`.
* **Default Anatomy**: `<section class="sovereign-section"><div class="section-inner">{children}</div></section>`.
* **Renderer Requirements**: Renders responsive wrapper; handles CSS anchor links (`#id`).
* **HTML Export Requirements**: Semantic `<section>` tag with inner container.

---

### 24. `grid-container`
* **Description**: Multi-column responsive layout engine based on CSS Grid.
* **Default Props**: `{ columnsDesktop: 3, columnsTablet: 2, columnsMobile: 1, gap: "24px" }`
* **Editable Props**: `columnsDesktop` (1 to 6), `columnsTablet` (1 to 4), `columnsMobile` (1 to 2), `gap` (`8px` to `48px`).
* **Editable Styles**:
  * *Style*: Grid item alignment (`stretch` | `center`).
  * *Format*: Inherited.
  * *Color*: Background color, border.
  * *Placement*: CSS grid layout with auto-fit options.
  * *Size*: Width (`100%`).
  * *Shape*: Border radius, padding (`16px`).
* **Data Binding Slots**: None.
* **Allowed Parents**: `section-container`, `page`.
* **Allowed Children**: `column-container`, `product-card`, `category-tile`, `image`, `rich-text`.
* **Default Anatomy**: `<div class="sovereign-grid" style="display: grid;">{children}</div>`.
* **Renderer Requirements**: Dynamic CSS class generation for responsive breakpoints (`md:grid-cols-3`).
* **HTML Export Requirements**: Exported with standard responsive utility classes.

---

### 25. `column-container`
* **Description**: Flexible vertical or horizontal flexbox container for nesting and stacking micro-components.
* **Default Props**: `{ direction: "column", align: "stretch", justify: "flex-start", gap: "16px" }`
* **Editable Props**: `direction` (`column` | `row`), `align` (`start` | `center` | `end` | `stretch`), `justify` (`start` | `center` | `end` | `space-between`), `gap`.
* **Editable Styles**:
  * *Style*: Flexbox wrap options.
  * *Format*: Inherited.
  * *Color*: Background, border.
  * *Placement*: Padding, margin, flex child order.
  * *Size*: Width (`100%` or `auto`), flex-grow (`1`).
  * *Shape*: Border radius, overflow.
* **Data Binding Slots**: None.
* **Allowed Parents**: `grid-container`, `section-container`, `image-with-text`.
* **Allowed Children**: `button`, `badge`, `image`, `rich-text`, `custom-html`.
* **Default Anatomy**: `<div class="sovereign-column flex">{children}</div>`.
* **Renderer Requirements**: Handles flex alignment cleanly on mobile viewports.
* **HTML Export Requirements**: Semantic `<div>` with flex utility styles.

---

## 3. Component Editing Dimensions Matrix

Every component inspector in the visual studio exposes 6 distinct dimensions:

| Dimension | Editable Capabilities | Applies To |
|:---|:---|:---|
| **1. Style** | Surface style (solid, gradient, glassmorphic, bordered), box shadow depth, opacity, blend mode | All 25 components |
| **2. Format** | Font family, font size, weight, line height, letter spacing, text alignment, uppercase / lowercase | Text & Header components |
| **3. Color** | Background, text, accent, border, hover state colors, overlay gradient stops | All 25 components |
| **4. Placement** | Padding, margin, display mode (flex/grid), alignment, justify, z-index, sticky top | Containers, Hero, Headers |
| **5. Size** | Width (full, boxed, auto), height, min-height, max-width, aspect ratio | Images, Buttons, Grids, Cards |
| **6. Shape** | Border radius (square, rounded, pill, circle), border width, border style (solid, dashed) | Buttons, Cards, Images, Badges |

---

## 4. Dual-Mode Rendering Pipeline

```
┌────────────────────────────────────────────────────────┐
│                   Component Blueprint                  │
│             (JSON Node + Props + Styles)               │
└──────────────────────────┬─────────────────────────────┘
                           │
             ┌─────────────┴─────────────┐
             ▼                           ▼
┌─────────────────────────┐ ┌─────────────────────────────┐
│ Visual Editor Canvas    │ │ Production Publish Engine   │
│ (React Live Preview)    │ │ (Static HTML/CSS Compiler)  │
├─────────────────────────┤ ├─────────────────────────────┤
│ • Interactive hover box │ │ • 100% Semantic HTML5       │
│ • Selected border ring  │ │ • Purged scoped CSS / vars  │
│ • Live store data mock  │ │ • Micro vanilla JS (<12KB)  │
│ • Hot-reload mutations  │ │ • Zero React client runtime │
└─────────────────────────┘ └─────────────────────────────┘
```

This ensures lightning-fast editing feedback for the seller, paired with ultra-lightweight, zero-bloat static websites for buyers.

