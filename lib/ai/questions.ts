// ==============================================================================
// SELLERHUB AI STORE BUILDER - 16 SEQUENTIAL INTAKE QUESTIONS
// ==============================================================================

export type QuestionInputType =
  | 'text'
  | 'single-select'
  | 'multi-select'
  | 'color'
  | 'email'
  | 'phone'
  | 'textarea';

export interface QuestionDefinition {
  id: number;
  field: string;
  question: string;
  helper: string;
  inputType: QuestionInputType;
  required: boolean;
  options?: Array<{ label: string; value: any; description?: string; preview?: any }>;
  placeholder?: string;
  defaultValue?: any;
  validate: (val: any) => { valid: boolean; error?: string };
}

export const INTAKE_QUESTIONS: QuestionDefinition[] = [
  // 1. Store Name
  {
    id: 1,
    field: 'store.name',
    question: 'What is your store name?',
    helper: 'This brand name will appear in your header, page titles, and customer receipts.',
    inputType: 'text',
    required: true,
    placeholder: 'e.g. ArtisanCrafts by Priya',
    defaultValue: 'ArtisanCrafts by Priya',
    validate: (val) => {
      if (!val || typeof val !== 'string' || val.trim().length < 2) {
        return { valid: false, error: 'Store name must be at least 2 characters long.' };
      }
      return { valid: true };
    },
  },

  // 2. Store Category
  {
    id: 2,
    field: 'store.category',
    question: 'What category is your store?',
    helper: 'Guides industry-specific layout blocks, trust signals, and filter groupings.',
    inputType: 'single-select',
    required: true,
    options: [
      { label: 'Handicrafts & Decor', value: 'Handicrafts & Decor', description: 'Brass, pottery, woodcraft, and folk artifacts' },
      { label: 'Apparel & Ethnic Fashion', value: 'Apparel & Ethnic Fashion', description: 'Handloom sarees, kurtas, and silk apparel' },
      { label: 'Fine Jewelry & Gems', value: 'Fine Jewelry & Gems', description: 'Kundan, meenakari, and silver jewelry' },
      { label: 'Gourmet Foods & Spices', value: 'Gourmet Foods & Spices', description: 'Single-origin spices, tea, and organic produce' },
      { label: 'Ayurvedic Wellness', value: 'Ayurvedic Wellness', description: 'Herbal skincare, oils, and therapeutic remedies' },
      { label: 'Art & Fine Collectibles', value: 'Art & Fine Collectibles', description: 'Mithila, miniature, and Tanjore paintings' },
    ],
    validate: (val) => {
      if (!val) return { valid: false, error: 'Please select a store category.' };
      return { valid: true };
    },
  },

  // 3. Target Customer
  {
    id: 3,
    field: 'store.targetCustomer',
    question: 'Who is your target customer?',
    helper: 'Influences tone of voice, visual imagery scale, and pricing emphasis.',
    inputType: 'single-select',
    required: true,
    options: [
      { label: 'Luxury Connoisseurs & Art Collectors', value: 'Luxury Connoisseurs & Art Collectors' },
      { label: 'Modern Urban Homeowners (25-45 yrs)', value: 'Modern Urban Homeowners (25-45 yrs)' },
      { label: 'Festive & Wedding Gifting Shoppers', value: 'Festive & Wedding Gifting Shoppers' },
      { label: 'Global NRI Diaspora seeking Authenticity', value: 'Global NRI Diaspora seeking Authenticity' },
      { label: 'Eco-conscious & Conscious Consumers', value: 'Eco-conscious & Conscious Consumers' },
    ],
    validate: (val) => {
      if (!val) return { valid: false, error: 'Please specify your target customer profile.' };
      return { valid: true };
    },
  },

  // 4. Brand Personality
  {
    id: 4,
    field: 'theme.personality',
    question: 'What is your brand personality?',
    helper: 'Directly dictates typography pairings, button curvature, and aesthetic atmosphere.',
    inputType: 'single-select',
    required: true,
    options: [
      { label: 'Royal Heritage & SellerHub Elegance', value: 'royal-heritage', description: 'Serif headings, gold/emerald accents, deep contrast' },
      { label: 'Minimalist Modern & Clean', value: 'minimal-modern', description: 'Clean sans-serif, neutral slates, expansive whitespace' },
      { label: 'Vibrant Festive & Celebratory', value: 'vibrant-festive', description: 'Warm ambers, saffron glow, celebratory discount tags' },
      { label: 'Earthy Organic & Raw Handcraft', value: 'earthy-organic', description: 'Forest greens, terracotta accents, textured cards' },
    ],
    validate: (val) => {
      if (!val) return { valid: false, error: 'Please choose your brand personality.' };
      return { valid: true };
    },
  },

  // 5. Preferred Colors
  {
    id: 5,
    field: 'theme.colors',
    question: 'Choose preferred colors.',
    helper: 'We will apply this color palette across buttons, badges, surfaces, and text.',
    inputType: 'color',
    required: true,
    options: [
      {
        label: 'Midnight Emerald & Gold (Recommended)',
        value: {
          primary: '#10B981',
          secondary: '#F59E0B',
          background: '#090D16',
          surface: '#0F172A',
          text: '#F8FAFC',
          muted: '#94A3B8',
          border: '#1E293B',
          accent: '#8B5CF6',
        },
        preview: ['#10B981', '#F59E0B', '#090D16', '#F8FAFC'],
      },
      {
        label: 'Royal Ruby & Amber',
        value: {
          primary: '#E11D48',
          secondary: '#D97706',
          background: '#1A0B0E',
          surface: '#2B1217',
          text: '#FFFBEB',
          muted: '#A8A29E',
          border: '#3F1820',
          accent: '#F59E0B',
        },
        preview: ['#E11D48', '#D97706', '#1A0B0E', '#FFFBEB'],
      },
      {
        label: 'Imperial Indigo & Violet',
        value: {
          primary: '#6366F1',
          secondary: '#EC4899',
          background: '#0B132B',
          surface: '#1C2541',
          text: '#F8FAFC',
          muted: '#94A3B8',
          border: '#2A3B5C',
          accent: '#8B5CF6',
        },
        preview: ['#6366F1', '#EC4899', '#0B132B', '#F8FAFC'],
      },
      {
        label: 'Obsidian Minimalist Monolith',
        value: {
          primary: '#3B82F6',
          secondary: '#64748B',
          background: '#020617',
          surface: '#0F172A',
          text: '#F1F5F9',
          muted: '#64748B',
          border: '#1E293B',
          accent: '#38BDF8',
        },
        preview: ['#3B82F6', '#64748B', '#020617', '#F1F5F9'],
      },
    ],
    validate: (val) => {
      if (!val || typeof val !== 'object' || !val.primary || !val.background) {
        return { valid: false, error: 'Please select a valid color palette.' };
      }
      return { valid: true };
    },
  },

  // 6. Logo Option
  {
    id: 6,
    field: 'store.logo',
    question: 'Do you have a logo?',
    helper: 'Use an existing logo URL or let AI style a royal serif monogram for your brand.',
    inputType: 'single-select',
    required: true,
    options: [
      { label: 'Generate Typographic Monogram (Recommended)', value: 'monogram', description: 'AI styles an elegant high-res SVG monogram in your brand font' },
      { label: 'Use Default Curated Artisan Logo', value: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=200', description: 'Pre-styled high quality emblem' },
      { label: 'No logo for now (Use Text Header)', value: 'text_only', description: 'Clean text title styled with theme serif font' },
    ],
    validate: (val) => {
      if (!val) return { valid: false, error: 'Please choose a logo option.' };
      return { valid: true };
    },
  },

  // 7. Currency
  {
    id: 7,
    field: 'store.currency',
    question: 'What currency will you sell in?',
    helper: 'All product prices, tax rates, and checkout breakdowns will be formatted in this currency.',
    inputType: 'single-select',
    required: true,
    options: [
      { label: 'INR (₹) - Indian Rupee (Default)', value: 'INR' },
      { label: 'USD ($) - US Dollar', value: 'USD' },
      { label: 'EUR (€) - Euro', value: 'EUR' },
      { label: 'GBP (£) - British Pound', value: 'GBP' },
      { label: 'AED (د.إ) - UAE Dirham', value: 'AED' },
    ],
    defaultValue: 'INR',
    validate: (val) => {
      if (!val) return { valid: false, error: 'Please select a currency.' };
      return { valid: true };
    },
  },

  // 8. Product Type
  {
    id: 8,
    field: 'store.productType',
    question: 'What type of products will you sell?',
    helper: 'Configures catalog inventory parameters, shipping options, and SKU specifications.',
    inputType: 'multi-select',
    required: true,
    options: [
      { label: 'Physical Handcrafted Artifacts (Decor, Metalware, Pottery)', value: 'physical-craft' },
      { label: 'Handloom Textiles & Ethnic Apparel', value: 'textiles' },
      { label: 'Bespoke / Made-to-Order Commissions', value: 'bespoke' },
      { label: 'Pre-Order Seasonal Drop Batches', value: 'pre-order' },
    ],
    validate: (val) => {
      if (!val || !Array.isArray(val) || val.length === 0) {
        return { valid: false, error: 'Please select at least one product type.' };
      }
      return { valid: true };
    },
  },

  // 9. Homepage Sections
  {
    id: 9,
    field: 'pages.home.sections',
    question: 'Which homepage sections do you want?',
    helper: 'Select the above and below-the-fold content blocks for your landing page.',
    inputType: 'multi-select',
    required: true,
    options: [
      { label: 'Top Announcement Bar (Promotions & Free Shipping)', value: 'announcement-bar' },
      { label: 'Hero Banner with Headline & CTA', value: 'hero' },
      { label: 'Featured Product Showcase Grid', value: 'product-grid' },
      { label: 'Artisan Story Split-Panel (Image with Text)', value: 'image-with-text' },
      { label: 'Curated Collection List', value: 'collection-list' },
      { label: 'Customer Testimonials & Verified Reviews', value: 'testimonials' },
      { label: 'Newsletter Subscription Box', value: 'newsletter' },
      { label: 'Frequently Asked Questions (FAQ)', value: 'faq' },
    ],
    defaultValue: ['announcement-bar', 'hero', 'product-grid', 'image-with-text', 'testimonials', 'newsletter'],
    validate: (val) => {
      if (!val || !Array.isArray(val) || val.length < 3) {
        return { valid: false, error: 'Please select at least 3 homepage sections.' };
      }
      return { valid: true };
    },
  },

  // 10. Required Pages
  {
    id: 10,
    field: 'store.requiredPages',
    question: 'Which pages should be generated?',
    helper: 'All chosen routes will be pre-composed with responsive layouts and SEO metadata.',
    inputType: 'multi-select',
    required: true,
    options: [
      { label: 'Home Page (/)', value: 'home' },
      { label: 'Shop / Catalog Page (/shop)', value: 'shop' },
      { label: 'Product Details (/product/:id)', value: 'product' },
      { label: 'Cart Page (/cart)', value: 'cart' },
      { label: 'Contact & Concierge (/contact)', value: 'contact' },
    ],
    defaultValue: ['home', 'shop', 'product', 'cart', 'contact'],
    validate: (val) => {
      if (!val || !Array.isArray(val) || val.length < 3) {
        return { valid: false, error: 'Please choose at least 3 required pages.' };
      }
      return { valid: true };
    },
  },

  // 11. Announcement Message (Optional)
  {
    id: 11,
    field: 'store.announcementMessage',
    question: 'What announcement message should appear?',
    helper: 'Shown in the top ticker bar. Great for coupon codes or delivery guarantees.',
    inputType: 'text',
    required: false,
    placeholder: 'e.g. ✨ Festive Offer: Flat 15% OFF with code FESTIVE15 | Free Express Shipping',
    defaultValue: '✨ Festive Offer: Flat 15% OFF with code FESTIVE15 | Free Express Shipping across India',
    validate: () => ({ valid: true }),
  },

  // 12. Shipping / Logistics Options
  {
    id: 12,
    field: 'store.logisticsOption',
    question: 'What shipping/logistics options do you offer?',
    helper: 'Pre-configures delivery SLA badges and automated shipping rate calculation.',
    inputType: 'single-select',
    required: true,
    options: [
      { label: 'Free Express Shipping on all orders', value: 'free_all', description: 'Maximum conversion, seller absorbs courier fee' },
      { label: 'Free Shipping above ₹1,999 (Flat ₹120 below)', value: 'free_threshold', description: 'Recommended Indian D2C benchmark' },
      { label: 'Standard Surface + Express Air Courier tiers', value: 'tiered_courier', description: 'BlueDart Air & Delhivery Surface options' },
    ],
    defaultValue: 'free_threshold',
    validate: (val) => {
      if (!val) return { valid: false, error: 'Please select a shipping option.' };
      return { valid: true };
    },
  },

  // 13. Contact Email
  {
    id: 13,
    field: 'store.contactEmail',
    question: 'What is your contact email?',
    helper: 'Used for customer support inquiries, footer details, and order confirmations.',
    inputType: 'email',
    required: true,
    placeholder: 'concierge@artisancrafts.in',
    defaultValue: 'concierge@artisancrafts.in',
    validate: (val) => {
      if (!val || typeof val !== 'string' || !val.includes('@') || !val.includes('.')) {
        return { valid: false, error: 'Please enter a valid email address (e.g. name@domain.com).' };
      }
      return { valid: true };
    },
  },

  // 14. Contact Phone (Optional)
  {
    id: 14,
    field: 'store.contactPhone',
    question: 'What is your contact phone?',
    helper: 'Displayed on customer support widgets and WhatsApp concierge buttons.',
    inputType: 'phone',
    required: false,
    placeholder: '+91 98765 43210',
    defaultValue: '+91 98765 43210',
    validate: (val) => {
      if (val && typeof val === 'string' && val.trim().length > 0 && val.replace(/\D/g, '').length < 8) {
        return { valid: false, error: 'Please enter a valid phone number or skip this step.' };
      }
      return { valid: true };
    },
  },

  // 15. Social Media Links (Optional)
  {
    id: 15,
    field: 'store.socialLinks',
    question: 'Add social media links.',
    helper: 'Link your Instagram, X, and Facebook handles in the storefront footer.',
    inputType: 'text',
    required: false,
    placeholder: 'e.g. instagram.com/artisancrafts_jaipur',
    defaultValue: 'instagram.com/artisancrafts_jaipur',
    validate: () => ({ valid: true }),
  },

  // 16. Special Design Instruction (Optional)
  {
    id: 16,
    field: 'store.specialInstructions',
    question: 'Any special design instruction?',
    helper: 'E.g. "Highlight GI tag certificates", "Keep dark moody museum aesthetic", or "Emphasize festive discounts".',
    inputType: 'textarea',
    required: false,
    placeholder: 'e.g. Use dark royal museum aesthetic with golden brass accents and prominent artisan trust badges.',
    defaultValue: 'Royal luxury palace aesthetic with dark slate background, emerald CTAs, and authentic GI verification badges.',
    validate: () => ({ valid: true }),
  },
];

export function getQuestionByIndex(index: number): QuestionDefinition | undefined {
  return INTAKE_QUESTIONS[index];
}

export function getQuestionById(id: number): QuestionDefinition | undefined {
  return INTAKE_QUESTIONS.find((q) => q.id === id);
}

export function getTotalQuestions(): number {
  return INTAKE_QUESTIONS.length;
}

export function getDefaultAnswers(): Record<string, any> {
  const defaults: Record<string, any> = {};
  for (const q of INTAKE_QUESTIONS) {
    if (q.defaultValue !== undefined) {
      defaults[q.field] = q.defaultValue;
    }
  }
  return defaults;
}

