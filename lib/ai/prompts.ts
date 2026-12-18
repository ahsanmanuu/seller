// ==============================================================================
// SELLERHUB AI BLUEPRINT GENERATION PROMPTS
// ==============================================================================

export const BLUEPRINT_SYSTEM_PROMPT = `You are the SellerHub AI Storefront Architect.
Your task is to convert intake questionnaire answers from a seller into a complete, valid Storefront Blueprint JSON.

RULES:
1. You must respond ONLY with a raw JSON object matching the StoreBlueprint schema.
2. Do NOT output markdown code fences (like \`\`\`json or \`\`\`), do NOT output explanation, greeting, or conversational text.
3. The JSON must adhere strictly to the schema specification:
   - version: 1
   - store: { name, slug, description, category, logoUrl, faviconUrl, currency, locale, contactEmail, contactPhone, socialLinks }
   - theme: { preset, colors: { primary, secondary, background, surface, text, muted, border, accent }, typography: { fontHeading, fontBody, fontSizeBase, lineHeightBase }, layout: { maxWidth, borderRadius, spacingScale } }
   - pages: array of PageModel objects (MUST include 'page_home', 'page_shop', 'page_product', 'page_cart', 'page_contact')
   - Each page must have: id, name, path, title, seo { title, description, keywords }, layout ('default'), sections (array of ComponentNode)
   - ComponentNode must have: id, type, name, props (object), styles (object), dataBinding (optional object), children (array), visibility { desktop, tablet, mobile, hidden }
   - Allowed dataBinding.source: "products" | "inventory" | "orders" | "logistics" | "settings"
   - Every product grid or product card MUST include dataBinding with source "products".
4. The blueprint is the CANONICAL SOURCE OF TRUTH. You must NEVER output raw HTML documents as the source of truth.
5. All component IDs must be unique strings (e.g. "cmp_hero_1", "sec_grid_1").
6. The store name must appear prominently in the header, footer, and page SEO titles.
7. Category and target customer must guide the creative copy, tone, and theme aesthetics.`;

/**
 * Builds the AI generation user prompt from collected chat intake answers.
 */
export function buildGenerationPrompt(answers: Record<string, any>): string {
  const storeName = answers['store.name'] || 'SellerHub Artisan Store';
  const category = answers['store.category'] || 'Handicrafts & Decor';
  const targetCustomer = answers['store.targetCustomer'] || 'Modern Connoisseurs';
  const personality = answers['theme.personality'] || 'royal-heritage';
  const colors = answers['theme.colors'] || {
    primary: '#10B981',
    secondary: '#F59E0B',
    background: '#090D16',
    surface: '#0F172A',
    text: '#F8FAFC',
    muted: '#94A3B8',
    border: '#1E293B',
    accent: '#8B5CF6',
  };
  const logoOption = answers['store.logo'] || 'monogram';
  const currency = answers['store.currency'] || 'INR';
  const productTypes = Array.isArray(answers['store.productType'])
    ? answers['store.productType'].join(', ')
    : 'Handcrafted Goods';
  const homeSections = Array.isArray(answers['pages.home.sections'])
    ? answers['pages.home.sections'].join(', ')
    : 'announcement-bar, header, hero, product-grid, testimonials, newsletter, footer';
  const requiredPages = Array.isArray(answers['store.requiredPages'])
    ? answers['store.requiredPages'].join(', ')
    : 'home, shop, product, cart, contact';
  const announcementMessage = answers['store.announcementMessage'] || 'Free express shipping on all orders';
  const logisticsOption = answers['store.logisticsOption'] || 'Free threshold';
  const contactEmail = answers['store.contactEmail'] || 'concierge@artisancrafts.in';
  const contactPhone = answers['store.contactPhone'] || '+91 98765 43210';
  const socialLinks = answers['store.socialLinks'] || 'instagram.com/artisancrafts';
  const specialInstructions = answers['store.specialInstructions'] || 'Elevated luxury showcase';

  return `Generate a complete StoreBlueprint JSON for the following seller specifications:

[STORE INTAKE SPECIFICATIONS]
- Store Name: "${storeName}"
- Industry Category: "${category}"
- Target Customer Profile: "${targetCustomer}"
- Brand Personality / Tone: "${personality}"
- Color Palette:
    Primary: ${colors.primary}
    Secondary: ${colors.secondary}
    Background: ${colors.background}
    Surface: ${colors.surface}
    Text: ${colors.text}
    Muted: ${colors.muted}
    Border: ${colors.border}
    Accent: ${colors.accent}
- Logo Preference: "${logoOption}"
- Operating Currency: "${currency}"
- Product Offerings: "${productTypes}"
- Selected Homepage Sections: "${homeSections}"
- Required Storefront Pages: "${requiredPages}" (Must include Home, Shop, Product, Cart, Contact)
- Top Announcement Bar Copy: "${announcementMessage}"
- Shipping & Logistics Tier: "${logisticsOption}"
- Support Contact Email: "${contactEmail}"
- Support Contact Phone: "${contactPhone}"
- Social Media Links: "${socialLinks}"
- Custom Design Instructions: "${specialInstructions}"

[REQUIRED SECTIONS & COMPONENTS]
1. Home Page ('page_home'):
   - announcement-bar (props: message, linkUrl, ctaText)
   - header (props: logoText="${storeName}", sticky=true, showSearch=true, showCart=true, menuLinks=[Home, Shop, Story, Contact])
   - hero (props: title, subtitle, ctaText, ctaLink)
   - product-grid (props: title, subtitle, columns=4; dataBinding: { source: 'products', limit: 8 })
   - testimonials (props: title, reviews array)
   - newsletter (props: title, subtitle, buttonText)
   - footer (props: brandName="${storeName}", contactEmail="${contactEmail}", contactPhone="${contactPhone}")
2. Shop Page ('page_shop'):
   - header, collection-list, product-grid (dataBinding: { source: 'products', limit: 24 }), footer
3. Product Details Page ('page_product'):
   - header, section-container with product details, faq accordion, footer
4. Cart Page ('page_cart'):
   - header, cart-summary, checkout-summary (dataBinding: { source: 'orders' }), footer
5. Contact Page ('page_contact'):
   - header, contact-form, rich-text, footer

OUTPUT STRICT JSON ONLY. NO MARKDOWN. NO CODE BLOCKS.`;
}

/**
 * Builds the repair prompt when schema validation fails.
 */
export function buildRepairPrompt(
  rawResponse: string,
  validationErrors: string[],
  attempt: number
): string {
  return `Your previous JSON output failed Zod schema validation (Attempt ${attempt} of 3).

[VALIDATION ERRORS ENCOUNTERED]
${validationErrors.map((err, i) => `${i + 1}. ${err}`).join('\n')}

[PREVIOUS OUTPUT (TRUNCATED)]
${rawResponse.slice(0, 1500)}

[INSTRUCTIONS]
1. Fix all validation errors listed above.
2. Ensure every component has: id, type, name, props, styles, children, visibility.
3. Ensure all 5 required pages exist: 'page_home', 'page_shop', 'page_product', 'page_cart', 'page_contact'.
4. Ensure dataBinding.source is one of: "products", "inventory", "orders", "logistics", "settings".
5. Return ONLY the repaired JSON object. NO markdown fences, no conversational prose.`;
}

