import { ThemeDefinition, StoreThemeCustomization } from "./themeTypes.js";
import { THEME_CATALOG } from "./themeCatalog.js";
import { db } from "../db/database.js";

export interface StorePlugin {
  id: string;
  name: string;
  description: string;
  category: "LOGISTICS" | "PAYMENT" | "AI_CHAT" | "MARKETING" | "MCP";
  version: string;
  installed: boolean;
  enabled: boolean;
  config: Record<string, any>;
}

export class ThemeManager {
  private themes: ThemeDefinition[] = THEME_CATALOG;
  private customThemes: ThemeDefinition[] = [];
  private customizations: Map<string, StoreThemeCustomization> = new Map();

  public plugins: StorePlugin[] = [
    {
      id: "plugin_whatsapp_commerce",
      name: "WhatsApp Cloud Commerce",
      description: "Enables 1-Click Buy on WhatsApp, abandoned cart recovery nudges, and live customer chat.",
      category: "MARKETING",
      version: "2.0.0",
      installed: true,
      enabled: true,
      config: { webhookEnabled: true, autoReplies: true }
    },
    {
      id: "plugin_shiprocket",
      name: "Shiprocket Smart Courier Allocation",
      description: "Auto-routes orders across 20+ couriers (Delhivery, BlueDart, DTDC) with real-time tracking.",
      category: "LOGISTICS",
      version: "3.1.0",
      installed: true,
      enabled: true,
      config: { autoCourierSelect: true, defaultInsurance: true }
    },
    {
      id: "plugin_razorpay",
      name: "Razorpay / Cashfree UPI Gateway",
      description: "Instant zero-redirect UPI, RuPay credit cards, and verified Cash-on-Delivery with OTP.",
      category: "PAYMENT",
      version: "2.4.0",
      installed: true,
      enabled: true,
      config: { upiEnabled: true, codFee: 0 }
    },
    {
      id: "plugin_ai_concierge",
      name: "AI Shopping Concierge (Gemini)",
      description: "24/7 conversational shopping bot in Hindi & English trained on your store catalog.",
      category: "AI_CHAT",
      version: "1.5.0",
      installed: true,
      enabled: true,
      config: { tone: "polite_hinglish", ragTopK: 3 }
    },
    {
      id: "plugin_mcp_gateway",
      name: "SellerHub MCP Autonomous Gateway",
      description: "Exposes all 12 autonomous business agents as Model Context Protocol tools for AI agents.",
      category: "MCP",
      version: "1.0.0",
      installed: true,
      enabled: true,
      config: { stdioActive: true, sseEnabled: true }
    }
  ];

  constructor() {
    this.seedDefaultStoreTheme();
  }

  private seedDefaultStoreTheme() {
    const defaultStoreId = "store_artisan_01";
    if (!this.customizations.has(defaultStoreId)) {
      this.customizations.set(defaultStoreId, {
        storeId: defaultStoreId,
        activeThemeId: "royal-jaipur-luxe",
        customOverrides: {},
        updatedAt: new Date().toISOString()
      });
    }
  }

  public registerCustomTheme(theme: ThemeDefinition): void {
    const existingIdx = this.customThemes.findIndex(t => t.id === theme.id);
    if (existingIdx >= 0) {
      this.customThemes[existingIdx] = theme;
    } else {
      this.customThemes.unshift(theme);
    }
  }

  public getAllThemes(): ThemeDefinition[] {
    return [...this.customThemes, ...this.themes];
  }

  public getThemeById(id: string): ThemeDefinition | undefined {
    if (!id) return this.customThemes[0] || this.themes[0];
    const norm = id.toLowerCase().replace(/_/g, '-');
    const all = [...this.customThemes, ...this.themes];
    return all.find((t) => 
      t.id.toLowerCase() === norm || 
      t.id.toLowerCase() === id.toLowerCase() ||
      t.id.toLowerCase().replace(/_/g, '-') === norm ||
      t.name.toLowerCase() === id.toLowerCase() ||
      norm.includes(t.id.toLowerCase())
    ) || this.themes[0];
  }

  public getThemesByCategory(category: string): ThemeDefinition[] {
    return this.themes.filter((t) => t.category.toLowerCase() === category.toLowerCase());
  }

  public getStoreTheme(storeId: string = "store_artisan_01"): {
    activeTheme: ThemeDefinition;
    customOverrides: any;
    updatedAt: string;
  } {
    const store = db.stores.find((s) => s.id === storeId);
    const activeThemeId = store?.themeId || this.customizations.get(storeId)?.activeThemeId || "royal-jaipur-luxe";
    const baseTheme = this.getThemeById(activeThemeId) || this.themes[0];

    const customization = this.customizations.get(storeId);
    const customOverrides = customization?.customOverrides || {};

    // Deep merge overrides with base theme
    const mergedTheme: ThemeDefinition = {
      ...baseTheme,
      colors: { ...baseTheme.colors, ...(customOverrides.colors || {}) },
      typography: { ...baseTheme.typography, ...(customOverrides.typography || {}) },
      header: {
        ...baseTheme.header,
        ...(customOverrides.header || {}),
        announcement: {
          ...baseTheme.header.announcement,
          ...(customOverrides.header?.announcement || {})
        }
      },
      hero: { ...baseTheme.hero, ...(customOverrides.hero || {}) },
      offer: { ...baseTheme.offer, ...(customOverrides.offer || {}) },
      productDisplay: { ...baseTheme.productDisplay, ...(customOverrides.productDisplay || {}) },
      cart: { ...baseTheme.cart, ...(customOverrides.cart || {}) },
      checkout: { ...baseTheme.checkout, ...(customOverrides.checkout || {}) },
      tags: { ...baseTheme.tags, ...(customOverrides.tags || {}) },
      footer: { ...baseTheme.footer, ...(customOverrides.footer || {}) }
    };

    return {
      activeTheme: mergedTheme,
      customOverrides,
      updatedAt: customization?.updatedAt || new Date().toISOString()
    };
  }

  public setStoreTheme(
    storeId: string = "store_artisan_01",
    themeId: string,
    overrides: any = {}
  ): { success: boolean; activeTheme: ThemeDefinition; message: string } {
    const targetTheme = this.getThemeById(themeId);
    if (!targetTheme) {
      throw new Error(`Theme with id '${themeId}' not found in 20-theme catalog.`);
    }

    // Update in-memory customizations map
    this.customizations.set(storeId, {
      storeId,
      activeThemeId: themeId,
      customOverrides: overrides,
      updatedAt: new Date().toISOString()
    });

    // Update store entity in db
    const store = db.stores.find((s) => s.id === storeId);
    if (store) {
      store.themeId = themeId;
      store.themeConfig = {
        primaryColor: overrides.colors?.primary || targetTheme.colors.primary,
        secondaryColor: overrides.colors?.secondary || targetTheme.colors.secondary,
        fontFamily: overrides.typography?.headlineFont || targetTheme.typography.headlineFont,
        headlineFont: overrides.typography?.headlineFont || targetTheme.typography.headlineFont,
        bodyFont: overrides.typography?.bodyFont || targetTheme.typography.bodyFont,
        monoFont: overrides.typography?.accentFont || targetTheme.typography.accentFont,
        fontScale: overrides.typography?.fontScale || targetTheme.typography.fontScale,
        letterSpacing: overrides.typography?.headlineTracking || targetTheme.typography.headlineTracking,
        preset: targetTheme.name,
        whatsappNumber: store.themeConfig?.whatsappNumber || "+919876543210"
      };
      db.save();
    }

    const result = this.getStoreTheme(storeId);
    return {
      success: true,
      activeTheme: result.activeTheme,
      message: `Theme successfully updated to '${targetTheme.name}' for store ${storeId}.`
    };
  }

  public customizeStoreTheme(
    storeId: string = "store_artisan_01",
    partialOverrides: any
  ): { success: boolean; activeTheme: ThemeDefinition; message: string } {
    const current = this.customizations.get(storeId) || {
      storeId,
      activeThemeId: "royal-jaipur-luxe",
      customOverrides: {},
      updatedAt: new Date().toISOString()
    };

    const updatedOverrides = {
      ...current.customOverrides,
      ...partialOverrides,
      colors: { ...(current.customOverrides?.colors || {}), ...(partialOverrides.colors || {}) },
      typography: { ...(current.customOverrides?.typography || {}), ...(partialOverrides.typography || {}) },
      header: { ...(current.customOverrides?.header || {}), ...(partialOverrides.header || {}) },
      hero: { ...(current.customOverrides?.hero || {}), ...(partialOverrides.hero || {}) },
      offer: { ...(current.customOverrides?.offer || {}), ...(partialOverrides.offer || {}) },
      productDisplay: { ...(current.customOverrides?.productDisplay || {}) },
      cart: { ...(current.customOverrides?.cart || {}) }
    };

    current.customOverrides = updatedOverrides;
    current.updatedAt = new Date().toISOString();
    this.customizations.set(storeId, current);

    // Save to db
    const store = db.stores.find((s) => s.id === storeId);
    if (store && partialOverrides.colors?.primary) {
      store.themeConfig.primaryColor = partialOverrides.colors.primary;
      db.save();
    }

    const result = this.getStoreTheme(storeId);
    return {
      success: true,
      activeTheme: result.activeTheme,
      message: `Theme customizations saved for store ${storeId}.`
    };
  }

  public getThemes(): ThemeDefinition[] {
    return this.themes;
  }

  public getPlugins(): StorePlugin[] {
    return this.plugins;
  }
}

export const themeManager = new ThemeManager();
