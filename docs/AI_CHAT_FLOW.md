# Sovereign AI Chat Intake Flow Specification

This document details the guided conversational onboarding experience within the **Sovereign AI Store Builder**. The flow systematically interviews the seller across **16 sequential questions** to build a comprehensive brand and architectural brief, enabling deterministic generation of a production-ready storefront blueprint.

---

## 1. Conversational Engine Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                 Conversational Intake State                 │
│  • Current Question Index (1 to 16)                         │
│  • Answer Vault: Record<QuestionKey, AnswerValue>           │
│  • Validation & Sanitization Engine                         │
│  • Progress Percentage Calculator: (index / 16) * 100       │
└──────────────────────────────┬──────────────────────────────┘
                               │
            ┌──────────────────┴──────────────────┐
            ▼                                     ▼
┌───────────────────────────────┐ ┌───────────────────────────────┐
│ Interactive Features:         │ │ Deterministic Pipeline:       │
│ • One-by-one sequential chat  │ │ • Blueprint Schema Generator  │
│ • Quick-reply suggestion pills│ │ • Color Palette Synthesizer   │
│ • "Edit Previous" rewind hook │ │ • Content / Copy Generator    │
│ • "Skip" for optional fields  │ │ • Final Confirmation Modal    │
│ • Live Progress Bar (1/16)    │ │ • JSON Action Dispatcher      │
└───────────────────────────────┘ └───────────────────────────────┘
```

---

## 2. The 16 Sequential Intake Questions

Each question specifies the question prompt, helper explanation, field nature (required/optional), input UI widget, quick-select suggestions, and validation criteria.

---

### Question 1: Store Name
* **Key**: `store_name`
* **Prompt**: *"What is the name of your brand or store?"*
* **Helper**: *"This will appear in your storefront header, browser tab title, and order invoices."*
* **Required**: Yes
* **UI Widget**: Text Input with auto-focus.
* **Suggestions / Quick Pills**: Auto-suggest current account name e.g. `[ "ArtisanCrafts by Priya", "Jaipur Heritage Loom" ]`
* **Validation**: Non-empty, 2-60 characters, no illegal URL characters.

---

### Question 2: Store Category
* **Key**: `store_category`
* **Prompt**: *"Which primary industry or craft category best describes your business?"*
* **Helper**: *"Helps our AI tailor industry-specific layouts, badges, and trust signals."*
* **Required**: Yes
* **UI Widget**: Single-Select Pill Grid.
* **Suggestions / Quick Pills**:
  * `Handicrafts & Home Decor`
  * `Apparel & Ethnic Fashion`
  * `Fine Jewelry & Gemstones`
  * `Organic Foods & Spices`
  * `Beauty & Ayurvedic Wellness`
  * `Art & Fine Collectibles`
* **Validation**: Must match standard category taxonomy or custom string (<40 chars).

---

### Question 3: Target Customer
* **Key**: `target_customer`
* **Prompt**: *"Who is your primary target customer or audience?"*
* **Helper**: *"Guides the tone of voice, visual imagery style, and pricing presentation."*
* **Required**: Yes
* **UI Widget**: Multi-select or Text Input.
* **Suggestions / Quick Pills**:
  * `Luxury Connoisseurs & Art Collectors`
  * `Modern Urban Homeowners (25-45 yrs)`
  * `Festive & Wedding Gifting Shoppers`
  * `Global NRI Diaspora seeking Authenticity`
  * `Eco-conscious Conscious Consumers`
* **Validation**: Min 3 characters.

---

### Question 4: Brand Personality
* **Key**: `brand_personality`
* **Prompt**: *"How should your brand feel to a first-time visitor?"*
* **Helper**: *"Directly influences typography pairings, border radius curves, and animations."*
* **Required**: Yes
* **UI Widget**: Card Select (with vibe preview).
* **Suggestions / Quick Pills**:
  * `Royal Heritage & Sovereign Elegance` (Serif fonts, gold/emerald accents, deep contrast)
  * `Minimalist Modern & Clean` (Sans-serif, neutral slates, expansive whitespace)
  * `Vibrant Festive & Celebratory` (Warm ambers, saffron tones, celebratory badges)
  * `Earthy Organic & Raw Handcraft` (Forest tones, tactile borders, textured feel)
* **Validation**: Selected preset or custom personality string.

---

### Question 5: Preferred Colors
* **Key**: `color_palette`
* **Prompt**: *"What color palette best reflects your identity?"*
* **Helper**: *"We will configure your primary brand, background, surface, and accent tokens."*
* **Required**: Yes
* **UI Widget**: Color Swatch Picker / Preset Selector.
* **Suggestions / Quick Pills**:
  * `Midnight Emerald & Gold` (`#090D16` canvas, `#10B981` emerald, `#F59E0B` gold)
  * `Royal Ruby & Ivory` (`#1A0B0E` ruby dark, `#D97706` amber, `#FFFBEB` ivory)
  * `Imperial Indigo & Sand` (`#0B132B` indigo, `#6366F1` violet, `#F3F4F6` sand)
  * `Sovereign Minimal Slate` (`#020617` obsidian, `#3B82F6` blue, `#E2E8F0` text)
  * `Custom Hex Selection` (Allows hex inputs)
* **Validation**: Valid HEX code array (Primary, Secondary, Background, Text).

---

### Question 6: Logo Availability
* **Key**: `logo_option`
* **Prompt**: *"Do you already have a brand logo ready to upload, or should we style a typography monogram?"*
* **Helper**: *"You can upload your PNG/SVG asset or let AI create a stylized typographic monogram."*
* **Required**: Yes
* **UI Widget**: Radio Cards + Asset Uploader.
* **Suggestions / Quick Pills**:
  * `Upload Existing Logo (PNG / SVG)`
  * `Generate Typographic Monogram Badge`
  * `Use Store Name in Royal Serif Font`
* **Validation**: Valid image URL if upload selected, or fallback text style.

---

### Question 7: Currency
* **Key**: `currency`
* **Prompt**: *"What is the primary currency for your storefront pricing?"*
* **Helper**: *"Formats all product cards, tax calculations, and checkout summaries."*
* **Required**: Yes
* **UI Widget**: Select Dropdown with search.
* **Suggestions / Quick Pills**:
  * `INR (₹) - Indian Rupee`
  * `USD ($) - US Dollar`
  * `EUR (€) - Euro`
  * `GBP (£) - British Pound`
  * `AED (د.إ) - UAE Dirham`
* **Validation**: Standard ISO 4217 code. Default: `INR`.

---

### Question 8: Product Type
* **Key**: `product_type`
* **Prompt**: *"What types of items do you sell?"*
* **Helper**: *"Configures inventory parameters, dimension tags, and weight specs."*
* **Required**: Yes
* **UI Widget**: Multi-select Pills.
* **Suggestions / Quick Pills**:
  * `Physical Goods (Handcrafted Ware, Clothing, Decor)`
  * `Made-to-Order Bespoke Artifacts`
  * `Pre-order Seasonal Batches`
  * `Digital Downloads / Gift Cards`
* **Validation**: At least one selection.

---

### Question 9: Homepage Sections
* **Key**: `homepage_sections`
* **Prompt**: *"Which sections would you like to feature on your homepage?"*
* **Helper**: *"Select the structural building blocks for your above-and-below-the-fold layout."*
* **Required**: Yes
* **UI Widget**: Checkbox Matrix with re-order handles.
* **Suggestions / Quick Pills**:
  * `[x] Announcement Banner (Top promotional bar)`
  * `[x] Full-width Hero Banner with CTA`
  * `[x] Featured Product Showcase Grid`
  * `[x] Artisan Story & Heritage (Image with Text)`
  * `[x] Curated Collection List`
  * `[x] Customer Testimonials & Reviews`
  * `[x] Newsletter Subscription Box`
  * `[x] Authenticity & Trust Badges (GI Tag, Free Shipping)`
* **Validation**: At least 3 sections chosen.

---

### Question 10: Required Pages
* **Key**: `required_pages`
* **Prompt**: *"Which pages should be generated in your storefront navigation?"*
* **Helper**: *"All selected pages will be pre-composed with routes, layouts, and SEO tags."*
* **Required**: Yes
* **UI Widget**: Multi-Select Tag List.
* **Suggestions / Quick Pills**:
  * `Home (/)` (Mandatory)
  * `Catalog / Shop All (/catalog)`
  * `Product Details (/product/:id)`
  * `Cart Drawer & Page (/cart)`
  * `Secure Checkout (/checkout)`
  * `Artisan Story (/story)`
  * `Contact Us (/contact)`
  * `Shipping & Refund Policy (/policies)`
* **Validation**: Home, Catalog, Product, Cart, Checkout must remain enabled for MVP.

---

### Question 11: Announcement Message
* **Key**: `announcement_message`
* **Prompt**: *"What announcement would you like displayed in your top ticker bar?"*
* **Helper**: *"Perfect for festive discounts, free shipping announcements, or coupon codes."*
* **Required**: Optional (can be skipped).
* **UI Widget**: Text Input + Quick Suggestions.
* **Suggestions / Quick Pills**:
  * `"✨ Festive Season Offer: Flat 15% OFF on all brassware with code DIWALI15"`
  * `"🚚 Free Express Shipping across India on orders above ₹1,999"`
  * `"🌟 Handcrafted with GI Authenticity | Ships within 24 Hours"`
  * `Skip this step`
* **Validation**: Max 140 characters.

---

### Question 12: Shipping & Logistics Preferences
* **Key**: `logistics_preferences`
* **Prompt**: *"What are your shipping and fulfillment preferences?"*
* **Helper**: *"Pre-configures delivery SLA badges and shipping cost calculator."*
* **Required**: Yes
* **UI Widget**: Radio Cards.
* **Suggestions / Quick Pills**:
  * `Free Shipping on All Orders`
  * `Free Shipping above ₹2,000 (Flat ₹150 below)`
  * `Calculated by Pincode & Weight via BlueDart/Delhivery`
  * `Standard 3-5 Day Express Air Delivery`
* **Validation**: Selected shipping policy profile.

---

### Question 13: Contact Email
* **Key**: `contact_email`
* **Prompt**: *"What public email address should customers use for inquiries?"*
* **Helper**: *"Will be bound to footer links, contact forms, and order receipts."*
* **Required**: Yes
* **UI Widget**: Email Input.
* **Suggestions / Quick Pills**: Auto-suggest logged-in account email e.g. `[ "concierge@artisancrafts.in" ]`
* **Validation**: Valid email format (`name@domain.com`).

---

### Question 14: Contact Phone / WhatsApp
* **Key**: `contact_phone`
* **Prompt**: *"What customer helpline or WhatsApp support number should be listed?"*
* **Helper**: *"Used for click-to-chat WhatsApp floaters and order notifications."*
* **Required**: Optional (can be skipped).
* **UI Widget**: Tel Input with country code.
* **Suggestions / Quick Pills**:
  * `+91 98765 43210`
  * `Skip for now`
* **Validation**: Valid E.164 phone number format if provided.

---

### Question 15: Social Media Links
* **Key**: `social_links`
* **Prompt**: *"Add your brand's social media handles:"*
* **Helper**: *"These will be linked in your footer and header icons."*
* **Required**: Optional.
* **UI Widget**: Multi-field URL list (Instagram, X, Facebook, YouTube).
* **Suggestions / Quick Pills**:
  * `instagram.com/artisancrafts_jaipur`
  * `Skip social links`
* **Validation**: Valid URL format if provided.

---

### Question 16: Special Design Instruction
* **Key**: `special_instructions`
* **Prompt**: *"Do you have any special design preferences, aesthetic references, or specific instructions for our AI architect?"*
* **Helper**: *"E.g., 'Use large high-res photos', 'Make it look like an art museum gallery', 'Highlight GI tag everywhere'."*
* **Required**: Optional.
* **UI Widget**: Multi-line Text Area.
* **Suggestions / Quick Pills**:
  * `"Luxury palace museum aesthetic with dark moody brass photography"`
  * `"Clean, modern organic aesthetic with warm earthy tones"`
  * `"High-energy festive sale look with bright discount chips"`
  * `"No special instruction, generate recommended optimal layout"`
* **Validation**: Open string up to 500 characters.

---

## 3. Answer Storage & State Tracking

The intake engine stores state in a reactive session schema:

```typescript
export interface IntakeSessionState {
  currentQuestionIndex: number;          // 1 to 16
  totalQuestions: number;                // 16
  completed: boolean;
  answers: {
    store_name?: string;
    store_category?: string;
    target_customer?: string;
    brand_personality?: string;
    color_palette?: {
      primary: string;
      secondary: string;
      background: string;
      text: string;
    };
    logo_option?: string;
    currency?: string;
    product_type?: string[];
    homepage_sections?: string[];
    required_pages?: string[];
    announcement_message?: string;
    logistics_preferences?: string;
    contact_email?: string;
    contact_phone?: string;
    social_links?: Record<string, string>;
    special_instructions?: string;
  };
}
```

### Flow Controls
1. **Progress Bar**: Displays `Step X of 16 (Y%)` with animated emerald progress fill.
2. **Edit Previous Answer**: At any step, the user can click **"← Back / Edit Previous"** or click on any completed step chip in the left sidebar to rewind and update their answer without wiping subsequent valid answers.
3. **Skip Optional Fields**: For questions 11, 14, 15, and 16, a prominent **"Skip this step ⏭️"** button allows instant advance.
4. **Auto-Save**: State is synchronized to `localStorage` key `sellerhub_store_intake_draft` on every keystroke/selection so a page refresh never loses progress.

---

## 4. Summary Screen & Final Confirmation

When Question 16 is completed or skipped:

1. **Intake Summary Card**: A high-density summary card displays the full structured profile:
   * Brand Name & Category
   * Visual Palette & Theme
   * Selected Pages (Home, Catalog, Story, etc.)
   * Section Stack Breakdown
   * Commerce Parameters (INR currency, Logistics mode, Contacts)
2. **"Edit" Shortcuts**: Quick pencil icons beside each summary segment allow immediate single-field modifications.
3. **"Generate Storefront Blueprint" Trigger**:
   * Prominent CTA with shimmering emerald gradient.
   * On click, transitions the chat agent into **Synthesis Mode**, displaying streaming progress ("Synthesizing theme tokens...", "Composing 25 component nodes...", "Hydrating catalog items...").

---

## 5. AI Action Output Format

When the AI agent finishes synthesizing the intake answers, it returns a strictly formatted JSON action block:

```json
{
  "action": "GENERATE_STOREFRONT_BLUEPRINT",
  "status": "success",
  "storeId": "store_raj_artisan_01",
  "blueprint": {
    "version": 1,
    "theme": {
      "preset": "royal-heritage-dark",
      "colors": {
        "primary": "#10B981",
        "secondary": "#F59E0B",
        "background": "#090D16",
        "surface": "#0F172A",
        "text": "#F8FAFC",
        "muted": "#94A3B8",
        "border": "#1E293B"
      },
      "typography": {
        "fontHeading": "'Cinzel Decorative', serif",
        "fontBody": "'Plus Jakarta Sans', sans-serif"
      },
      "layout": {
        "maxWidth": "1280px",
        "borderRadius": "12px",
        "spacingScale": "comfortable"
      }
    },
    "pages": [
      {
        "id": "page_home",
        "title": "Home",
        "slug": "/",
        "sections": [
          { "id": "sec_announcement", "type": "announcement-bar" },
          { "id": "sec_header", "type": "header" },
          { "id": "sec_hero", "type": "hero" },
          { "id": "sec_grid", "type": "product-grid" },
          { "id": "sec_story", "type": "image-with-text" },
          { "id": "sec_reviews", "type": "testimonials" },
          { "id": "sec_newsletter", "type": "newsletter" },
          { "id": "sec_footer", "type": "footer" }
        ]
      },
      {
        "id": "page_catalog",
        "title": "Catalog",
        "slug": "/catalog",
        "sections": [
          { "id": "sec_header", "type": "header" },
          { "id": "sec_catalog_grid", "type": "product-grid" },
          { "id": "sec_footer", "type": "footer" }
        ]
      }
    ]
  },
  "summary": "Generated sovereign luxury storefront blueprint with 2 pages and 10 configured component blocks tailored to ArtisanCrafts by Priya."
}
```

This output is ingested directly by the **Visual Editor Canvas** to instantly mount the live interactive preview.

