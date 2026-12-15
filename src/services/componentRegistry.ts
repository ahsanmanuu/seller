/**
 * Component Registry: Tested components with editable props, schemas,
 * data bindings, and render generators.
 */

import { ComponentDefinition, SectionNode } from "../types/storeBuilder.js";

export const INITIAL_COMPONENT_REGISTRY: Record<string, ComponentDefinition> = {
  header: {
    type: "header",
    version: 1,
    name: "Header & Navigation",
    category: "layout",
    icon: "menu",
    description: "Store brand logo, multi-language selector, currency switcher, and customer profile dropdown.",
    defaultProps: {
      brand_title: "ArtisanCrafts by Priya",
      tagline: "Govt GI Tag Provenance Certified · Jaipur Guild",
      logo_url: "",
      show_search: true,
      show_currency: true,
      default_currency: "INR ₹",
      show_language: true,
      default_language: "English"
    },
    propsSchema: [
      { id: "brand_title", label: "Store Brand Name", type: "text", default: "ArtisanCrafts by Priya" },
      { id: "tagline", label: "Provenance Tagline", type: "text", default: "Govt GI Tag Provenance Certified" },
      { id: "logo_url", label: "Brand Logo Image", type: "image_picker" },
      { id: "show_search", label: "Show Search Bar", type: "checkbox", default: true },
      { id: "show_currency", label: "Show Currency Selector", type: "checkbox", default: true },
      { id: "default_currency", label: "Default Currency", type: "select", options: [{ value: "INR ₹", label: "INR (₹)" }, { value: "USD $", label: "USD ($)" }, { value: "EUR €", label: "EUR (€)" }, { value: "GBP £", label: "GBP (£)" }], default: "INR ₹" },
      { id: "show_language", label: "Show Multi-Language Selector", type: "checkbox", default: true },
      { id: "default_language", label: "Default Language", type: "select", options: [{ value: "English", label: "English" }, { value: "Hindi", label: "Hindi (हिन्दी)" }, { value: "Tamil", label: "Tamil (தமிழ்)" }], default: "English" }
    ],
    supportedBindings: ["asset"],
    renderLiquid: (node: SectionNode) => {
      return `<header class="storefront-header master-header-capsule">${node.props.brand_title}</header>`;
    }
  },

  announcement_bar: {
    type: "announcement_bar",
    version: 1,
    name: "Festive Announcement Bar",
    category: "layout",
    icon: "campaign",
    description: "Urgent festive coupon ticker with countdown timer and dismiss option.",
    defaultProps: {
      text: "🪔 DIWALI MAHOTSAV: Flat 30% OFF using coupon DIWALI30 | Free pan-India air delivery over ₹499!",
      code_text: "Use Code: Delhi30",
      show_timer: true,
      timer_text: "02d : 14h : 36m",
      show_close: true,
      bg_color: "#ea580c"
    },
    propsSchema: [
      { id: "text", label: "Announcement Text", type: "text" },
      { id: "code_text", label: "Coupon Tag Pill", type: "text" },
      { id: "show_timer", label: "Display Countdown Clock", type: "checkbox", default: true },
      { id: "show_close", label: "Show Dismiss Button", type: "checkbox", default: true }
    ],
    supportedBindings: [],
    renderLiquid: (node: SectionNode) => {
      return `<div class="announcement-bar">${node.props.text}</div>`;
    }
  },

  hero: {
    type: "hero",
    version: 1,
    name: "Hero Visual Showcase",
    category: "content",
    icon: "view_carousel",
    description: "High impact hero with eyebrow badge, headline, CTA button, and artisan imagery.",
    defaultProps: {
      eyebrow: "✨ Diwali Heritage Edition 2024 • GI Authenticated",
      heading: "Timeless Indian Craftsmanship, Engineered for the Modern World.",
      body: "Direct from master karigars in Jaipur, Moradabad, and Srinagar. Certified GI provenance, zero middleman markups.",
      buttonLabel: "Explore Vendora Collection →",
      secondaryButtonLabel: "Direct UPI 0% Fee ⚡",
      image: "/static/hero-studio-art.svg"
    },
    propsSchema: [
      { id: "eyebrow", label: "Eyebrow Badge", type: "text" },
      { id: "heading", label: "Hero Headline", type: "text" },
      { id: "body", label: "Subheadline Description", type: "textarea" },
      { id: "buttonLabel", label: "Primary Button Label", type: "text" },
      { id: "secondaryButtonLabel", label: "Secondary Button Label", type: "text" },
      { id: "image", label: "Showcase Image", type: "image_picker" }
    ],
    supportedBindings: ["asset", "collection"],
    renderLiquid: (node: SectionNode) => {
      return `<section class="hero-section"><h1>${node.props.heading}</h1></section>`;
    }
  },

  collection_grid: {
    type: "collection_grid",
    version: 1,
    name: "Curated Craft Collections",
    category: "commerce",
    icon: "category",
    description: "Grid of curated craft guild categories with SKU counters.",
    defaultProps: {
      heading: "Curated Craft Categories",
      subtitle: "6 Specialized Guilds",
      show_sku_count: true
    },
    propsSchema: [
      { id: "heading", label: "Section Title", type: "text" },
      { id: "subtitle", label: "Guild Subtitle", type: "text" },
      { id: "show_sku_count", label: "Show SKU Count Badges", type: "checkbox", default: true }
    ],
    supportedBindings: ["collection"],
    renderLiquid: (node: SectionNode) => {
      return `<section class="collection-grid"><h2>${node.props.heading}</h2></section>`;
    }
  },

  product_grid: {
    type: "product_grid",
    version: 1,
    name: "Featured Products Grid",
    category: "commerce",
    icon: "inventory_2",
    description: "Live product cards bound to store catalog with dynamic ratings and instant cart actions.",
    isProtectedCommerce: true,
    defaultProps: {
      heading: "Featured Vendora Products",
      subtitle: "GI-certified products with dynamic price tags, discounts & instant cart actions.",
      cardStyle: "festive_gold",
      limit: 8,
      show_stars: true,
      show_vendor: true,
      show_provenance: true,
      show_discount_badge: true,
      show_mrp: true
    },
    propsSchema: [
      { id: "heading", label: "Section Title", type: "text" },
      { id: "subtitle", label: "Section Subtitle", type: "text" },
      { id: "cardStyle", label: "Product Card Frame", type: "select", options: [{ value: "festive_gold", label: "Festive Gold Rim" }, { value: "elevated_modern", label: "Elevated Modern" }, { value: "bordered_flat", label: "Bordered Flat" }, { value: "glassmorphic", label: "Glassmorphic Frosted" }], default: "festive_gold" },
      { id: "limit", label: "Products to Show", type: "range", min: 4, max: 16, step: 2, default: 8 },
      { id: "show_stars", label: "Show Rating Stars", type: "checkbox", default: true },
      { id: "show_vendor", label: "Show Karigar Guild Tag", type: "checkbox", default: true },
      { id: "show_provenance", label: "Show GI Tag Badge", type: "checkbox", default: true },
      { id: "show_discount_badge", label: "Show Discount Percentage", type: "checkbox", default: true }
    ],
    supportedBindings: ["product", "collection"],
    renderLiquid: (node: SectionNode) => {
      return `<section class="product-grid"><h2>${node.props.heading}</h2></section>`;
    }
  },

  customer_login: {
    type: "customer_login",
    version: 1,
    name: "Customer Sign In Form",
    category: "commerce",
    icon: "login",
    description: "Customer sign-in portal with email, mobile phone OTP, and demo quick-fill.",
    isProtectedCommerce: true,
    defaultProps: {
      title: "Customer Sign In",
      subtitle: "Access your GI tag certificates, live Bharat OS tracking & sovereign rewards",
      show_phone_otp: true,
      card_style: "elevated",
      button_style: "emerald_gradient"
    },
    propsSchema: [
      { id: "title", label: "Headline Title", type: "text" },
      { id: "subtitle", label: "Subheading Description", type: "text" },
      { id: "show_phone_otp", label: "Enable Phone OTP", type: "checkbox", default: true },
      { id: "card_style", label: "Card Style", type: "select", options: [{ value: "elevated", label: "Elevated Modern" }, { value: "bordered", label: "Bordered Flat" }], default: "elevated" },
      { id: "button_style", label: "Button Style", type: "select", options: [{ value: "emerald_gradient", label: "Emerald Gradient" }, { value: "royal_gold", label: "Royal Gold" }], default: "emerald_gradient" }
    ],
    supportedBindings: [],
    renderLiquid: (node: SectionNode) => {
      return `<section class="customer-login"><h2>${node.props.title}</h2></section>`;
    }
  },

  customer_register: {
    type: "customer_register",
    version: 1,
    name: "Customer Registration Form",
    category: "commerce",
    icon: "person_add",
    description: "Customer onboarding with mobile verification and terms consent.",
    isProtectedCommerce: true,
    defaultProps: {
      title: "Create Customer Account",
      subtitle: "Join the sovereign artisan collective for zero-markup GI authenticated crafts",
      require_phone: true,
      terms_checkbox: true,
      card_style: "elevated",
      button_style: "emerald_gradient"
    },
    propsSchema: [
      { id: "title", label: "Headline Title", type: "text" },
      { id: "subtitle", label: "Subheading Description", type: "text" },
      { id: "require_phone", label: "Require Mobile (+91)", type: "checkbox", default: true },
      { id: "terms_checkbox", label: "Require Terms Agreement", type: "checkbox", default: true }
    ],
    supportedBindings: [],
    renderLiquid: (node: SectionNode) => {
      return `<section class="customer-register"><h2>${node.props.title}</h2></section>`;
    }
  },

  testimonials: {
    type: "testimonials",
    version: 1,
    name: "Customer Testimonials",
    category: "trust",
    icon: "rate_review",
    description: "Verified customer reviews backed by Bharat UPI escrow settlement.",
    defaultProps: {
      heading: "100% Verified Buyer Testimonials",
      subheading: "Backed by on-chain RuPay and Bharat UPI escrow settlement."
    },
    propsSchema: [
      { id: "heading", label: "Section Heading", type: "text" },
      { id: "subheading", label: "Section Subheading", type: "text" }
    ],
    supportedBindings: [],
    renderLiquid: (node: SectionNode) => {
      return `<section class="testimonials"><h2>${node.props.heading}</h2></section>`;
    }
  },

  faq_accordion: {
    type: "faq_accordion",
    version: 1,
    name: "FAQ Accordion",
    category: "trust",
    icon: "quiz",
    description: "Collapsible questions and answers on GI provenance and artisan shipping.",
    defaultProps: {
      heading: "Frequently Asked Questions",
      caption: "Direct Guild Transparency"
    },
    propsSchema: [
      { id: "heading", label: "FAQ Heading", type: "text" },
      { id: "caption", label: "Caption Tag", type: "text" }
    ],
    supportedBindings: [],
    renderLiquid: (node: SectionNode) => {
      return `<section class="faq-accordion"><h2>${node.props.heading}</h2></section>`;
    }
  },

  footer: {
    type: "footer",
    version: 1,
    name: "Footer & Compliance",
    category: "layout",
    icon: "call_to_action",
    description: "4-column trust footer with official brand social media SVGs and GSTIN compliance.",
    defaultProps: {
      brand_story: "Vendora Indian metalwork & handlooms delivered direct from regional artisan guilds. 0% platform commission guaranteed.",
      gstin: "GSTIN: 08AAACP1234F1Z8",
      copyright: "© 2026 ArtisanCrafts by Priya · Built on SellerHub Vendora Bharat OS",
      social_whatsapp: "+91 98223 99887",
      social_instagram: "https://instagram.com/artisancrafts",
      social_facebook: "https://facebook.com/artisancrafts"
    },
    propsSchema: [
      { id: "brand_story", label: "Guild Story", type: "textarea" },
      { id: "gstin", label: "GSTIN Compliance", type: "text" },
      { id: "copyright", label: "Copyright Notice", type: "text" },
      { id: "social_whatsapp", label: "WhatsApp Order Number", type: "text" },
      { id: "social_instagram", label: "Instagram URL", type: "text" },
      { id: "social_facebook", label: "Facebook URL", type: "text" }
    ],
    supportedBindings: [],
    renderLiquid: (node: SectionNode) => {
      return `<footer class="storefront-footer">${node.props.copyright}</footer>`;
    }
  }
};

export class ComponentRegistryService {
  get(type: string): ComponentDefinition | undefined {
    return INITIAL_COMPONENT_REGISTRY[type];
  }
  getAll(): ComponentDefinition[] {
    return Object.values(INITIAL_COMPONENT_REGISTRY);
  }
  createDefaultSection(componentType: string): SectionNode {
    const def = INITIAL_COMPONENT_REGISTRY[componentType];
    return {
      id: `sec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      component: componentType,
      componentVersion: def ? def.version : 1,
      title: def ? def.name : componentType,
      props: def ? { ...def.defaultProps } : {},
      styles: {
        colorScheme: "light",
        spacingToken: "sectionMedium",
        borderRadiusToken: "medium"
      },
      metadata: {
        locked: false,
        hidden: false,
        generatedByAi: true
      }
    };
  }
}

export const componentRegistry = new ComponentRegistryService();

