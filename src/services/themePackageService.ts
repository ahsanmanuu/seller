/**
 * Vendora Theme Package Service (Import & Export Engine)
 *
 * Provides full bidirectional ZIP packaging for Shopify OS 2.0 / Liquid themes:
 * 1. Export Theme (Download ZIP): Compiles complete theme tree (assets, blocks, config, layout, locales, sections, snippets, templates) into standard Shopify ZIP
 * 2. Import Theme (Upload ZIP): Unpacks uploaded ZIP, extracts each component, analyzes templates/index.json and config/settings_data.json,
 *    and registers the newly extracted theme with live preview, component inspection, and set/edit actions.
 */

import AdmZipModule from "adm-zip";
// Handle ES Module interop for adm-zip
const AdmZip = (AdmZipModule as any).default || AdmZipModule;

import { db } from "../db/database.js";
import { ThemeDefinition } from "../themes/themeTypes.js";
import { themeManager } from "../themes/themeManager.js";
import { ThemeFileService } from "./themeFileService.js";

export interface ExtractedComponentStats {
  sectionsCount: number;
  templatesCount: number;
  assetsCount: number;
  snippetsCount: number;
  blocksCount: number;
  totalFiles: number;
  extractedSections: Array<{ id: string; name: string; file: string; type: string }>;
  extractedTemplates: string[];
  extractedAssets: string[];
}

export class ThemePackageService {
  /**
   * Exports an entire theme as a production-grade Shopify OS 2.0 ZIP archive
   */
  public static exportThemeZip(storeId: string = "store_artisan_01", themeId: string = "royal-jaipur-luxe"): Buffer {
    const files = ThemeFileService.getStoreThemeFiles(storeId, themeId);
    const themeDef = themeManager.getThemeById(themeId) || themeManager.getAllThemes()[0];

    const zip = new AdmZip();

    // Add each file to the archive maintaining folder hierarchy
    for (const [filePath, fileMeta] of Object.entries(files)) {
      const cleanPath = filePath.replace(/^\/+/, "");
      const content = fileMeta.content || "";
      zip.addFile(cleanPath, Buffer.from(content, "utf8"));
    }

    // Ensure config/settings_schema.json exists for Shopify theme store compliance
    if (!files["config/settings_schema.json"]) {
      const schemaJson = JSON.stringify(
        [
          {
            name: "theme_info",
            theme_name: themeDef.name,
            theme_version: themeDef.version || "2.4.0",
            theme_author: themeDef.author || "SellerHub Vendora Labs",
            theme_documentation_url: "https://sellerhub.in/docs/themes",
            theme_support_url: "https://sellerhub.in/support"
          }
        ],
        null,
        2
      );
      zip.addFile("config/settings_schema.json", Buffer.from(schemaJson, "utf8"));
    }

    // Ensure templates/index.json exists
    if (!files["templates/index.json"]) {
      const indexJson = JSON.stringify(
        {
          sections: {
            "image_banner": {
              type: "image-banner",
              settings: {
                heading: themeDef.hero?.headline || themeDef.name,
                text: themeDef.hero?.subheadline || themeDef.tagline,
                button_label_1: themeDef.hero?.ctaPrimary?.text || "Explore Collection"
              }
            },
            "featured_collection": {
              type: "featured-collection",
              settings: {
                title: "Featured Masterpieces",
                products_to_show: 8
              }
            }
          },
          order: ["image_banner", "featured_collection"]
        },
        null,
        2
      );
      zip.addFile("templates/index.json", Buffer.from(indexJson, "utf8"));
    }

    // Ensure AGENTS.md directives file is packed
    if (!files["AGENTS.md"]) {
      const agentsMd = `# 🤖 Vendora Theme Swarm Directives\nTheme: ${themeDef.name}\nEngine: Shopify OS 2.0 / Liquid\nSync Mode: Live Bi-Directional`;
      zip.addFile("AGENTS.md", Buffer.from(agentsMd, "utf8"));
    }

    return zip.toBuffer();
  }

  /**
   * Imports and extracts a theme ZIP file:
   * 1. Unzips and normalizes folder paths
   * 2. Extracts config/settings_data.json & templates/index.json
   * 3. Discovers all sections/*.liquid, snippets, and assets
   * 4. Synthesizes a new ThemeDefinition
   * 5. Registers theme files in ThemeFileService and ThemeManager
   */
  public static async importThemeZip(
    storeId: string = "store_artisan_01",
    zipBuffer: Buffer,
    originalFilename: string = "custom-theme.zip"
  ): Promise<{
    success: boolean;
    theme: ThemeDefinition;
    componentStats: ExtractedComponentStats;
    extractedFilesCount: number;
    message: string;
  }> {
    const zip = new AdmZip(zipBuffer);
    const zipEntries = zip.getEntries();

    if (!zipEntries || zipEntries.length === 0) {
      throw new Error("Uploaded ZIP archive is empty or invalid.");
    }

    // Check if archive wraps all files in a single top-level directory (e.g. "dawn-main/...")
    let rootPrefix = "";
    const nonDirEntries = zipEntries.filter((e: any) => !e.isDirectory && !e.entryName.includes("__MACOSX"));
    if (nonDirEntries.length > 0) {
      const firstEntryPath = nonDirEntries[0].entryName.replace(/\\/g, "/");
      const parts = firstEntryPath.split("/");
      if (parts.length > 1) {
        const candidatePrefix = parts[0] + "/";
        const allMatch = nonDirEntries.every((e: any) => e.entryName.replace(/\\/g, "/").startsWith(candidatePrefix));
        if (allMatch) {
          rootPrefix = candidatePrefix;
        }
      }
    }

    // Extract all valid theme files
    const extractedFiles: Record<string, string> = {};
    const extractedSections: Array<{ id: string; name: string; file: string; type: string }> = [];
    const extractedTemplates: string[] = [];
    const extractedAssets: string[] = [];
    let blocksCount = 0;
    let snippetsCount = 0;

    for (const entry of zipEntries) {
      if (entry.isDirectory) continue;

      let normalizedPath = entry.entryName.replace(/\\/g, "/");
      // Strip root folder if present
      if (rootPrefix && normalizedPath.startsWith(rootPrefix)) {
        normalizedPath = normalizedPath.substring(rootPrefix.length);
      }

      // Ignore macOS system files
      if (normalizedPath.startsWith("__MACOSX/") || normalizedPath.endsWith(".DS_Store")) {
        continue;
      }

      const content = entry.getData().toString("utf8");
      extractedFiles[normalizedPath] = content;

      if (normalizedPath.startsWith("sections/") && normalizedPath.endsWith(".liquid")) {
        const secName = normalizedPath.replace(/^sections\//, "").replace(/\.liquid$/, "");
        extractedSections.push({
          id: secName,
          name: secName.split("-").map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
          file: normalizedPath,
          type: "liquid"
        });
      } else if (normalizedPath.startsWith("templates/")) {
        extractedTemplates.push(normalizedPath);
      } else if (normalizedPath.startsWith("assets/")) {
        extractedAssets.push(normalizedPath);
      } else if (normalizedPath.startsWith("blocks/")) {
        blocksCount++;
      } else if (normalizedPath.startsWith("snippets/")) {
        snippetsCount++;
      }
    }

    if (Object.keys(extractedFiles).length === 0) {
      throw new Error("No valid Shopify theme files found in the uploaded archive.");
    }

    // 2. Parse config/settings_data.json and settings_schema.json
    let themeName = originalFilename.replace(/\.zip$/i, "").replace(/[-_]/g, " ");
    let author = "Merchant Uploaded";
    let version = "1.0.0";
    let primaryColor = "#059669";
    let secondaryColor = "#0f766e";
    let accentColor = "#d97706";
    let bgColor = "#0c101d";
    let surfaceColor = "#121722";
    let textColor = "#ffffff";
    let mutedColor = "#94a3b8";
    let borderColor = "rgba(255, 255, 255, 0.1)";
    let colorMode: "LIGHT" | "DARK" = "DARK";
    let fontHeading = "Outfit";
    let fontBody = "Inter";

    // Try parsing config/settings_schema.json
    const schemaFile = extractedFiles["config/settings_schema.json"];
    if (schemaFile) {
      try {
        const schema = JSON.parse(schemaFile);
        if (Array.isArray(schema)) {
          const infoBlock = schema.find((b: any) => b.name === "theme_info" || b.theme_name);
          if (infoBlock) {
            if (infoBlock.theme_name) themeName = infoBlock.theme_name;
            if (infoBlock.theme_version) version = infoBlock.theme_version;
            if (infoBlock.theme_author) author = infoBlock.theme_author;
          }
        }
      } catch (e) {}
    }

    // Try parsing config/settings_data.json
    const settingsDataFile = extractedFiles["config/settings_data.json"];
    if (settingsDataFile) {
      try {
        const settingsData = JSON.parse(settingsDataFile);
        const current = settingsData.current || {};
        if (current.colors_accent_1) primaryColor = current.colors_accent_1;
        else if (current.primary_color) primaryColor = current.primary_color;

        if (current.colors_accent_2) secondaryColor = current.colors_accent_2;
        else if (current.secondary_color) secondaryColor = current.secondary_color;

        if (current.colors_outline_button_labels) accentColor = current.colors_outline_button_labels;
        else if (current.accent_color) accentColor = current.accent_color;

        const scheme1 = current.color_schemes?.scheme_1?.settings || current.color_schemes?.["background-1"]?.settings;
        const candidateBg = current.colors_background_1 || current.background_color || scheme1?.background;
        const candidateSurface = current.colors_background_2 || current.surface_color || scheme1?.background_gradient;
        const candidateText = current.colors_text || current.text_color || scheme1?.text;
        if (candidateBg && typeof candidateBg === "string") {
          bgColor = candidateBg;
          const isHexLight = /^#(f|e|d|c|fff|faf|fdf)/i.test(candidateBg.trim());
          colorMode = isHexLight ? "LIGHT" : "DARK";
        }
        if (candidateSurface && typeof candidateSurface === "string") surfaceColor = candidateSurface;
        else if (colorMode === "LIGHT") surfaceColor = "#ffffff";
        if (candidateText && typeof candidateText === "string") textColor = candidateText;
        else if (colorMode === "LIGHT") textColor = "#0f172a";
        if (colorMode === "LIGHT") {
          mutedColor = "#475569";
          borderColor = "#e2e8f0";
        }

        if (current.type_header_font) fontHeading = String(current.type_header_font).split("_")[0];
        if (current.type_body_font) fontBody = String(current.type_body_font).split("_")[0];
      } catch (e) {}
    }

    // 3. Parse templates/index.json for Hero & Showcase details
    let heroHeadline = `${themeName} Collection`;
    let heroSubheadline = `Custom imported theme with ${extractedSections.length} Liquid sections and dynamic layouts.`;
    let heroImage = "https://images.unsplash.com/photo-1606744888344-493238955de0?auto=format&fit=crop&w=1200&q=80";

    const indexFile = extractedFiles["templates/index.json"];
    if (indexFile) {
      try {
        const indexData = JSON.parse(indexFile);
        const sections = indexData.sections || {};
        const firstSectionKey = (indexData.order && indexData.order[0]) || Object.keys(sections)[0];
        if (firstSectionKey && sections[firstSectionKey]) {
          const firstSec = sections[firstSectionKey];
          const sSettings = firstSec.settings || {};
          if (sSettings.heading || sSettings.title) heroHeadline = sSettings.heading || sSettings.title;
          if (sSettings.text || sSettings.subheading) heroSubheadline = sSettings.text || sSettings.subheading;
          if (sSettings.image || sSettings.image_1) heroImage = sSettings.image || sSettings.image_1;
        }
      } catch (e) {}
    }

    // Generate clean Theme ID (deterministic slug based on theme name)
    const cleanId = themeName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "custom-theme";

    // 4. Construct ThemeDefinition
    const newTheme: ThemeDefinition = {
      id: cleanId,
      name: themeName,
      vertical: "Imported Custom Theme",
      category: "HERITAGE_LUXE",
      tagline: `Imported from ${originalFilename} with ${extractedSections.length} production sections`,
      description: `Shopify-standard theme extracted from ${originalFilename}. Contains ${Object.keys(extractedFiles).length} components, full Liquid support, and customizer schemas.`,
      author,
      version,
      previewThumbnail: heroImage,
      palette: {
        primary: primaryColor,
        secondary: secondaryColor,
        accent: accentColor
      },
      header: {
        style: "STICKY_BLUR",
        height: "h-16",
        navigationAlign: "center",
        announcement: {
          enabled: true,
          text: `Welcome to ${themeName} - Custom Imported Theme`,
          badge: "✨ CUSTOM THEME",
          bgColor: primaryColor,
          textColor: "#ffffff"
        },
        showSearch: true,
        showPincode: true,
        showWishlist: true
      },
      footer: {
        layout: "COLUMNS_4",
        trustBadges: ["Direct Artisan Trade", "100% Certified Provenance", "Verified Secure Checkout", "24/7 Vendora Support"],
        copyrightText: `© 2026 ${themeName}. Powered by SellerHub Bharat OS.`,
        showSocialIcons: true,
        showGstNumber: true
      },
      hero: {
        layout: "SPLIT_BENTO",
        headline: heroHeadline,
        subheadline: heroSubheadline,
        badge: "IMPORTED TEMPLATE",
        heroImage,
        accentGlow: "rgba(16, 185, 129, 0.25)",
        ctaPrimary: { text: "Shop Featured Items", link: "#collection" },
        ctaSecondary: { text: "Explore Lookbook", link: "#lookbook" }
      },
      tags: {
        shape: "PILL_ROUNDED",
        transform: "none",
        letterSpacing: "0.02em",
        defaultBg: "rgba(16, 185, 129, 0.15)",
        defaultText: primaryColor,
        defaultBorder: "rgba(16, 185, 129, 0.3)"
      },
      offer: {
        style: "COUNTDOWN_RIBBON",
        headline: "Launch Exclusive: Flat 20% Off on all showcase items",
        discountText: "Use Code: WELCOME20",
        couponCode: "WELCOME20",
        timerEnabled: false
      },
      productDisplay: {
        layout: "BENTO_4_CARD",
        cardRadius: "rounded-2xl",
        cardBorder: "1px solid rgba(255, 255, 255, 0.1)",
        imageAspect: "square",
        hoverEffect: "scale_zoom",
        showQuickAdd: true,
        showWhatsAppBtn: true,
        showStarRating: true,
        showCodPill: true
      },
      cart: {
        style: "SLIDE_OVER_DRAWER",
        showFreeShippingProgress: true,
        freeShippingThreshold: 999,
        showDiscountInput: true,
        showUpsellCarousel: true
      },
      checkout: {
        style: "1_CLICK_BHARAT_UPI",
        primaryGateway: "BHARAT_UPI",
        requireOtp: false
      },
      colors: {
        primary: primaryColor,
        primaryHover: primaryColor,
        secondary: secondaryColor,
        accent: accentColor,
        surfaceFloor: bgColor,
        surfaceContainer: surfaceColor,
        surfaceLow: bgColor,
        surfaceHigh: surfaceColor,
        textPrimary: textColor,
        textMuted: mutedColor,
        border: borderColor,
        glowAccent: "rgba(16, 185, 129, 0.3)",
        colorMode
      },
      typography: {
        headlineFont: fontHeading,
        bodyFont: fontBody,
        accentFont: fontHeading,
        fontScale: "100%",
        headlineTracking: "tight",
        headlineWeight: "800"
      },
      icons: {
        style: "SHARP_GEOMETRIC"
      }
    };

    // 5. Register in ThemeManager
    themeManager.registerCustomTheme(newTheme);

    // 6. Save all extracted files into ThemeFileService under this new theme ID
    for (const [filePath, content] of Object.entries(extractedFiles)) {
      ThemeFileService.saveFile(storeId, cleanId, filePath, content);
    }

    // 7. Store in Store Settings for persistent restoration
    const store = db.stores.find((s) => s.id === storeId) || db.stores[0];
    store.settings = store.settings || db.generateDefaultStoreSettings(store);
    (store.settings as any).theme = (store.settings as any).theme || {};
    (store.settings as any).theme.customImportedThemes = (store.settings as any).theme.customImportedThemes || [];
    (store.settings as any).theme.customImportedThemes.unshift({
      id: cleanId,
      name: themeName,
      importedAt: new Date().toISOString(),
      originalFilename,
      primaryColor,
      secondaryColor,
      heroImage,
      sectionsCount: extractedSections.length,
      totalFiles: Object.keys(extractedFiles).length
    });
    if (store.settings) store.settings.updatedAt = new Date().toISOString();
    db.save();

    const stats: ExtractedComponentStats = {
      sectionsCount: extractedSections.length,
      templatesCount: extractedTemplates.length,
      assetsCount: extractedAssets.length,
      snippetsCount,
      blocksCount,
      totalFiles: Object.keys(extractedFiles).length,
      extractedSections,
      extractedTemplates,
      extractedAssets
    };

    return {
      success: true,
      theme: newTheme,
      componentStats: stats,
      extractedFilesCount: Object.keys(extractedFiles).length,
      message: `🎉 Successfully extracted ${stats.totalFiles} files and ${stats.sectionsCount} sections from "${originalFilename}"!`
    };
  }
}
