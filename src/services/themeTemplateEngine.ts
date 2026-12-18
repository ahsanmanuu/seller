import { db } from "../db/database.js";
import { ThemeFileService } from "./themeFileService.js";
import { PRODUCTION_SECTION_DEFINITIONS, SectionDefinition } from "./themeSectionSchemas.js";
import { supabaseAdmin } from "./supabaseService.js";

export interface TemplateBlock {
  type: string;
  name?: string;
  settings: Record<string, any>;
  blocks?: Record<string, TemplateBlock>;
  block_order?: string[];
}

export interface TemplateSection {
  type: string;
  name?: string;
  settings: Record<string, any>;
  blocks?: Record<string, TemplateBlock>;
  block_order?: string[];
}

export interface TemplateData {
  type?: string;
  name?: string;
  sections: Record<string, TemplateSection>;
  order: string[];
}

export interface CompiledStorefrontPage {
  page: string;
  headerGroup: TemplateData;
  template: TemplateData;
  footerGroup: TemplateData;
  sectionDefinitions: Record<string, SectionDefinition>;
}

export class ThemeTemplateEngine {
  /**
   * Generates a unique, deterministic section or block ID
   */
  public static generateId(prefix: string): string {
    const rand = Math.random().toString(36).substring(2, 8);
    return `${prefix}_${rand}`;
  }

  /**
   * Retrieves or initializes default header-group.json
   */
  public static getHeaderGroup(storeId: string, themeId: string): TemplateData {
    const files = ThemeFileService.getStoreThemeFiles(storeId, themeId);
    const groupFile = files["sections/header-group.json"];
    if (groupFile && groupFile.content) {
      try {
        return JSON.parse(groupFile.content);
      } catch (e) {}
    }

    const defaultHeader: TemplateData = {
      type: "header",
      name: "Header Group",
      sections: {
        "header_announcements": {
          type: "header-announcements",
          name: "Announcement Bar",
          settings: {
            speed: 5,
            section_width: "page-width",
            background_color: "#059669",
            text_color: "#ffffff",
            divider_width: 1,
            divider_color: "#047857",
            padding_top: 12,
            padding_bottom: 12
          },
          blocks: {
            "announcement_1": {
              type: "_announcement",
              name: "Announcement Slide",
              settings: {
                text: "🪔 Festive Utsav Active • Flat 15% OFF + Free Delivery Across Bharat",
                link: "/catalog",
                font_size: "13px",
                text_color: "#ffffff"
              }
            }
          },
          block_order: ["announcement_1"]
        },
        "header_section": {
          type: "header",
          name: "Header & Navigation",
          settings: {
            logo_position: "left",
            menu_position: "left",
            show_search: true,
            show_country: true,
            enable_sticky_header: "always",
            background_color_top: "#ffffff",
            text_color_top: "#0f172a",
            logo_height: 40,
            logo_height_mobile: 32,
            bubble_background_color: "#f59e0b",
            bubble_text_color: "#0f172a"
          },
          blocks: {},
          block_order: []
        }
      },
      order: ["header_announcements", "header_section"]
    };

    ThemeFileService.saveFile(storeId, themeId, "sections/header-group.json", JSON.stringify(defaultHeader, null, 2));
    return defaultHeader;
  }

  /**
   * Retrieves or initializes default footer-group.json
   */
  public static getFooterGroup(storeId: string, themeId: string): TemplateData {
    const files = ThemeFileService.getStoreThemeFiles(storeId, themeId);
    const groupFile = files["sections/footer-group.json"];
    if (groupFile && groupFile.content) {
      try {
        return JSON.parse(groupFile.content);
      } catch (e) {}
    }

    const defaultFooter: TemplateData = {
      type: "footer",
      name: "Footer Group",
      sections: {
        "footer_section": {
          type: "footer",
          name: "Modern Storefront Footer",
          settings: {
            section_width: "page-width",
            gap: 24,
            background_color: "#0c101d",
            text_color: "#94a3b8",
            padding_top: 48,
            padding_bottom: 48,
            copyright_text: "© 2026 SellerHub ArtisanCrafts. All rights reserved across Bharat.",
            show_gstin: true,
            gstin_number: "08AABCT1332L1Z9"
          },
          blocks: {
            "menu_col_1": {
              type: "menu",
              name: "Quick Links",
              settings: {
                title: "Explore SellerHub",
                menu: "main-menu"
              }
            },
            "about_guild": {
              type: "text",
              name: "Guild Story",
              settings: {
                heading: "Artisan Heritage",
                content: "<p>Direct UPI settlement, 0% platform commission, authentic GI craft provenance.</p>"
              }
            },
            "newsletter_signup": {
              type: "email-signup",
              name: "Newsletter",
              settings: {
                heading: "Join SellerHub Guild",
                subtext: "Receive exclusive festive collections and artisan dispatches.",
                button_label: "Subscribe →"
              }
            },
            "social_channels": {
              type: "social-links",
              name: "Social Channels",
              settings: {
                instagram_url: "https://instagram.com",
                whatsapp_url: "https://wa.me/919822334455",
                youtube_url: "https://youtube.com",
                facebook_url: "https://facebook.com",
                twitter_url: "https://x.com"
              }
            }
          },
          block_order: ["menu_col_1", "about_guild", "newsletter_signup", "social_channels"]
        }
      },
      order: ["footer_section"]
    };

    ThemeFileService.saveFile(storeId, themeId, "sections/footer-group.json", JSON.stringify(defaultFooter, null, 2));
    return defaultFooter;
  }

  /**
   * Retrieves or initializes a page template JSON (e.g. templates/index.json, templates/page.contact.json)
   */
  public static getPageTemplate(storeId: string, themeId: string, page: string = "index"): TemplateData {
    const templatePath = page === "index" ? "templates/index.json" : (page.startsWith("templates/") ? page : `templates/${page}.json`);
    const files = ThemeFileService.getStoreThemeFiles(storeId, themeId);
    const file = files[templatePath];
    if (file && file.content) {
      try {
        return JSON.parse(file.content);
      } catch (e) {}
    }

    // Default template configurations
    let defaultTemplate: TemplateData;

    if (page === "customers/login" || page === "login") {
      return {
        sections: {
          "main_login": {
            type: "customer-login",
            name: "Customer Login Form",
            settings: {
              title: "Customer Sign In",
              subtitle: "Access your GI tag certificates, live Bharat OS tracking & sovereign rewards",
              show_phone_otp: true,
              show_email_password: true,
              card_style: "elevated",
              button_style: "emerald_gradient"
            },
            blocks: {},
            block_order: []
          }
        },
        order: ["main_login"]
      };
    }

    if (page === "customers/register" || page === "register") {
      return {
        sections: {
          "main_register": {
            type: "customer-register",
            name: "Customer Registration Form",
            settings: {
              title: "Create Customer Account",
              subtitle: "Join the sovereign artisan collective for zero-markup GI authenticated crafts",
              require_phone: true,
              require_name: true,
              terms_checkbox: true,
              card_style: "elevated"
            },
            blocks: {},
            block_order: []
          }
        },
        order: ["main_register"]
      };
    }

    if (page === "customers/account" || page === "account") {
      return {
        sections: {
          "main_account": {
            type: "custom-liquid",
            name: "Customer Account & Orders Hub",
            settings: {
              custom_liquid: "<div class='p-8 text-center'>Customer Account Dashboard</div>"
            },
            blocks: {},
            block_order: []
          }
        },
        order: ["main_account"]
      };
    }

    if (page === "page.contact" || page === "contact") {
      defaultTemplate = {
        sections: {
          "contact_hero": {
            type: "rich-text",
            name: "Contact Hero",
            settings: {
              heading: "Connect with the Guild",
              subheading: "Have questions about custom sizing, bulk corporate gifting, or artisan commissions? Our team is available 24/7.",
              content_alignment: "center",
              full_width: false
            },
            blocks: {},
            block_order: []
          },
          "contact_form_main": {
            type: "contact-form",
            name: "Contact Form",
            settings: {
              heading: "Send an Inquiry",
              subheading: "Direct WhatsApp or email response within 2 hours.",
              padding_top: 24,
              padding_bottom: 48
            },
            blocks: {},
            block_order: []
          }
        },
        order: ["contact_hero", "contact_form_main"]
      };
    } else {
      // Default Homepage template
      defaultTemplate = {
        sections: {
          "hero_slider": {
            type: "slideshow",
            name: "Hero Slideshow",
            settings: {
              slide_height: "medium",
              autoplay: true,
              autoplay_speed: 5,
              icons_style: "arrows_large",
              slideshow_controls_style: "dots"
            },
            blocks: {
              "slide_1": {
                type: "_slide",
                name: "Heritage Diya Slide",
                settings: {
                  heading: "Royal SellerHub Diwali Gold Showcase",
                  subheading: "Handcrafted Pure Brass Sculptures & GI Certified Artifacts",
                  button_label: "Explore SellerHub Collection →",
                  button_link: "/catalog",
                  image: "https://images.unsplash.com/photo-1590736704728-f4730bb30770?auto=format&fit=crop&w=1600&q=80"
                }
              },
              "slide_2": {
                type: "_slide",
                name: "Silk Sarees Slide",
                settings: {
                  heading: "Authentic Pure Tussar Silk",
                  subheading: "Hand-Dyed GI Provenance Weaves Direct from Masters",
                  button_label: "Shop Festive Silk →",
                  button_link: "/catalog",
                  image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=80"
                }
              }
            },
            block_order: ["slide_1", "slide_2"]
          },
          "featured_collection_grid": {
            type: "featured-collection",
            name: "Featured Products Grid",
            settings: {
              title: "Festive Masterpieces",
              collection: "all",
              products_to_show: 8,
              columns_desktop: 4,
              layout_type: "grid",
              show_view_all: true
            },
            blocks: {},
            block_order: []
          },
          "trust_faq_accordion": {
            type: "collapsible-content",
            name: "Artisan Verification FAQ",
            settings: {
              heading: "Frequently Asked Questions",
              caption: "Direct Guild Transparency",
              open_first_collapsible_row: true
            },
            blocks: {
              "faq_1": {
                type: "accordion",
                name: "GI Certification",
                settings: {
                  heading: "How is Geographical Indication (GI) provenance verified?",
                  row_content: "<p>Every artifact ships with an encrypted blockchain QR certification seal guaranteeing direct origin from master artisan guilds.</p>"
                }
              },
              "faq_2": {
                type: "accordion",
                name: "0% Commission Guarantee",
                settings: {
                  heading: "What is the 0% Intermediary Commission Policy?",
                  row_content: "<p>100% of your product value settles directly to the master artisan's verified bank account via instant UPI.</p>"
                }
              }
            },
            block_order: ["faq_1", "faq_2"]
          }
        },
        order: ["hero_slider", "featured_collection_grid", "trust_faq_accordion"]
      };
    }

    ThemeFileService.saveFile(storeId, themeId, templatePath, JSON.stringify(defaultTemplate, null, 2));
    return defaultTemplate;
  }

  /**
   * Returns a complete compiled view of a page (Header Group + Template Sections + Footer Group)
   */
  public static getCompiledPage(storeId: string, themeId: string, page: string = "index"): CompiledStorefrontPage {
    const headerGroup = this.getHeaderGroup(storeId, themeId);
    const template = this.getPageTemplate(storeId, themeId, page);
    const footerGroup = this.getFooterGroup(storeId, themeId);

    return {
      page,
      headerGroup,
      template,
      footerGroup,
      sectionDefinitions: PRODUCTION_SECTION_DEFINITIONS
    };
  }

  /**
   * Adds a new section to a page template or group
   */
  public static addSection(
    storeId: string,
    themeId: string,
    page: string = "index",
    sectionType: string,
    targetGroup: "main" | "header" | "footer" = "main",
    position?: number
  ): { sectionId: string; template: TemplateData } {
    const def = PRODUCTION_SECTION_DEFINITIONS[sectionType];
    if (!def) {
      throw new Error(`Section type "${sectionType}" does not exist in production section schemas.`);
    }

    const sectionId = this.generateId(sectionType.replace(/[-_]/g, "_"));
    
    // Extract default settings from schema
    const defaultSettings: Record<string, any> = {};
    if (def.schema && Array.isArray(def.schema.settings)) {
      for (const s of def.schema.settings) {
        if (s.id && s.default !== undefined) {
          defaultSettings[s.id] = s.default;
        }
      }
    }

    // Default blocks from presets if available
    const blocks: Record<string, TemplateBlock> = {};
    const blockOrder: string[] = [];
    if (def.schema && Array.isArray(def.schema.presets) && def.schema.presets[0]?.blocks) {
      const presetBlocks = def.schema.presets[0].blocks;
      for (const [key, b] of Object.entries(presetBlocks as any)) {
        const bId = this.generateId((b as any).type || "block");
        blocks[bId] = {
          type: (b as any).type,
          name: (b as any).name || (b as any).type,
          settings: (b as any).settings || {}
        };
        blockOrder.push(bId);
      }
    }

    const newSection: TemplateSection = {
      type: sectionType,
      name: def.name,
      settings: defaultSettings,
      blocks,
      block_order: blockOrder
    };

    let targetData: TemplateData;
    let filePath: string;

    if (targetGroup === "header") {
      targetData = this.getHeaderGroup(storeId, themeId);
      filePath = "sections/header-group.json";
    } else if (targetGroup === "footer") {
      targetData = this.getFooterGroup(storeId, themeId);
      filePath = "sections/footer-group.json";
    } else {
      targetData = this.getPageTemplate(storeId, themeId, page);
      filePath = page === "index" ? "templates/index.json" : `templates/${page}.json`;
    }

    targetData.sections[sectionId] = newSection;
    if (typeof position === "number" && position >= 0 && position <= targetData.order.length) {
      targetData.order.splice(position, 0, sectionId);
    } else {
      targetData.order.push(sectionId);
    }

    // Save and synchronize
    ThemeFileService.saveFile(storeId, themeId, filePath, JSON.stringify(targetData, null, 2));
    this.syncSectionToSupabase(storeId, themeId, page, targetGroup, sectionId, newSection);

    return { sectionId, template: targetData };
  }

  /**
   * Removes a section
   */
  public static removeSection(
    storeId: string,
    themeId: string,
    page: string = "index",
    sectionId: string,
    targetGroup: "main" | "header" | "footer" = "main"
  ): { template: TemplateData } {
    let targetData: TemplateData;
    let filePath: string;

    if (targetGroup === "header") {
      targetData = this.getHeaderGroup(storeId, themeId);
      filePath = "sections/header-group.json";
    } else if (targetGroup === "footer") {
      targetData = this.getFooterGroup(storeId, themeId);
      filePath = "sections/footer-group.json";
    } else {
      targetData = this.getPageTemplate(storeId, themeId, page);
      filePath = page === "index" ? "templates/index.json" : `templates/${page}.json`;
    }

    delete targetData.sections[sectionId];
    targetData.order = targetData.order.filter((id) => id !== sectionId);

    ThemeFileService.saveFile(storeId, themeId, filePath, JSON.stringify(targetData, null, 2));

    // Delete from Supabase
    (async () => {
      try {
        await supabaseAdmin
          .from("store_theme_sections")
          .delete()
          .eq("store_id", storeId)
          .eq("id", `${storeId}_${themeId}_${sectionId}`);
      } catch (e) {}
    })();

    return { template: targetData };
  }

  /**
   * Reorders sections in a template
   */
  public static reorderSections(
    storeId: string,
    themeId: string,
    page: string = "index",
    newOrder: string[],
    targetGroup: "main" | "header" | "footer" = "main"
  ): { template: TemplateData } {
    let targetData: TemplateData;
    let filePath: string;

    if (targetGroup === "header") {
      targetData = this.getHeaderGroup(storeId, themeId);
      filePath = "sections/header-group.json";
    } else if (targetGroup === "footer") {
      targetData = this.getFooterGroup(storeId, themeId);
      filePath = "sections/footer-group.json";
    } else {
      targetData = this.getPageTemplate(storeId, themeId, page);
      filePath = page === "index" ? "templates/index.json" : `templates/${page}.json`;
    }

    // Filter to ensure only valid section IDs are retained
    targetData.order = newOrder.filter((id) => !!targetData.sections[id]);

    ThemeFileService.saveFile(storeId, themeId, filePath, JSON.stringify(targetData, null, 2));
    return { template: targetData };
  }

  /**
   * Updates settings of a section
   */
  public static updateSection(
    storeId: string,
    themeId: string,
    page: string = "index",
    sectionId: string,
    newSettings: Record<string, any>,
    targetGroup: "main" | "header" | "footer" = "main"
  ): { template: TemplateData; section: TemplateSection } {
    let targetData: TemplateData;
    let filePath: string;

    if (targetGroup === "header") {
      targetData = this.getHeaderGroup(storeId, themeId);
      filePath = "sections/header-group.json";
    } else if (targetGroup === "footer") {
      targetData = this.getFooterGroup(storeId, themeId);
      filePath = "sections/footer-group.json";
    } else {
      targetData = this.getPageTemplate(storeId, themeId, page);
      filePath = page === "index" ? "templates/index.json" : `templates/${page}.json`;
    }

    if (!targetData.sections[sectionId]) {
      throw new Error(`Section "${sectionId}" not found in template.`);
    }

    const sec = targetData.sections[sectionId];
    sec.settings = { ...(sec.settings || {}), ...newSettings };

    ThemeFileService.saveFile(storeId, themeId, filePath, JSON.stringify(targetData, null, 2));
    this.syncSectionToSupabase(storeId, themeId, page, targetGroup, sectionId, sec);

    return { template: targetData, section: sec };
  }

  /**
   * Adds a child block to a section
   */
  public static addBlock(
    storeId: string,
    themeId: string,
    page: string = "index",
    sectionId: string,
    blockType: string,
    defaultSettings: Record<string, any> = {},
    targetGroup: "main" | "header" | "footer" = "main"
  ): { blockId: string; template: TemplateData } {
    let targetData: TemplateData;
    let filePath: string;

    if (targetGroup === "header") {
      targetData = this.getHeaderGroup(storeId, themeId);
      filePath = "sections/header-group.json";
    } else if (targetGroup === "footer") {
      targetData = this.getFooterGroup(storeId, themeId);
      filePath = "sections/footer-group.json";
    } else {
      targetData = this.getPageTemplate(storeId, themeId, page);
      filePath = page === "index" ? "templates/index.json" : `templates/${page}.json`;
    }

    const sec = targetData.sections[sectionId];
    if (!sec) {
      throw new Error(`Section "${sectionId}" not found.`);
    }

    sec.blocks = sec.blocks || {};
    sec.block_order = sec.block_order || [];

    const blockId = this.generateId(blockType.replace(/[-_]/g, "_"));
    sec.blocks[blockId] = {
      type: blockType,
      name: blockType,
      settings: defaultSettings
    };
    sec.block_order.push(blockId);

    ThemeFileService.saveFile(storeId, themeId, filePath, JSON.stringify(targetData, null, 2));
    this.syncSectionToSupabase(storeId, themeId, page, targetGroup, sectionId, sec);

    return { blockId, template: targetData };
  }

  /**
   * Removes a child block from a section
   */
  public static removeBlock(
    storeId: string,
    themeId: string,
    page: string = "index",
    sectionId: string,
    blockId: string,
    targetGroup: "main" | "header" | "footer" = "main"
  ): { template: TemplateData } {
    let targetData: TemplateData;
    let filePath: string;

    if (targetGroup === "header") {
      targetData = this.getHeaderGroup(storeId, themeId);
      filePath = "sections/header-group.json";
    } else if (targetGroup === "footer") {
      targetData = this.getFooterGroup(storeId, themeId);
      filePath = "sections/footer-group.json";
    } else {
      targetData = this.getPageTemplate(storeId, themeId, page);
      filePath = page === "index" ? "templates/index.json" : `templates/${page}.json`;
    }

    const sec = targetData.sections[sectionId];
    if (sec && sec.blocks) {
      delete sec.blocks[blockId];
      if (sec.block_order) {
        sec.block_order = sec.block_order.filter((id) => id !== blockId);
      }
    }

    ThemeFileService.saveFile(storeId, themeId, filePath, JSON.stringify(targetData, null, 2));
    this.syncSectionToSupabase(storeId, themeId, page, targetGroup, sectionId, sec);

    return { template: targetData };
  }

  /**
   * Updates settings of a child block
   */
  public static updateBlock(
    storeId: string,
    themeId: string,
    page: string = "index",
    sectionId: string,
    blockId: string,
    newSettings: Record<string, any>,
    targetGroup: "main" | "header" | "footer" = "main"
  ): { template: TemplateData } {
    let targetData: TemplateData;
    let filePath: string;

    if (targetGroup === "header") {
      targetData = this.getHeaderGroup(storeId, themeId);
      filePath = "sections/header-group.json";
    } else if (targetGroup === "footer") {
      targetData = this.getFooterGroup(storeId, themeId);
      filePath = "sections/footer-group.json";
    } else {
      targetData = this.getPageTemplate(storeId, themeId, page);
      filePath = page === "index" ? "templates/index.json" : `templates/${page}.json`;
    }

    const sec = targetData.sections[sectionId];
    if (sec && sec.blocks && sec.blocks[blockId]) {
      sec.blocks[blockId].settings = {
        ...(sec.blocks[blockId].settings || {}),
        ...newSettings
      };
    }

    ThemeFileService.saveFile(storeId, themeId, filePath, JSON.stringify(targetData, null, 2));
    this.syncSectionToSupabase(storeId, themeId, page, targetGroup, sectionId, sec);

    return { template: targetData };
  }

  /**
   * Reorders child blocks in a section
   */
  public static reorderBlocks(
    storeId: string,
    themeId: string,
    page: string = "index",
    sectionId: string,
    newBlockOrder: string[],
    targetGroup: "main" | "header" | "footer" = "main"
  ): { template: TemplateData } {
    let targetData: TemplateData;
    let filePath: string;

    if (targetGroup === "header") {
      targetData = this.getHeaderGroup(storeId, themeId);
      filePath = "sections/header-group.json";
    } else if (targetGroup === "footer") {
      targetData = this.getFooterGroup(storeId, themeId);
      filePath = "sections/footer-group.json";
    } else {
      targetData = this.getPageTemplate(storeId, themeId, page);
      filePath = page === "index" ? "templates/index.json" : `templates/${page}.json`;
    }

    const sec = targetData.sections[sectionId];
    if (sec && sec.blocks) {
      sec.block_order = newBlockOrder.filter((id) => !!sec.blocks![id]);
    }

    ThemeFileService.saveFile(storeId, themeId, filePath, JSON.stringify(targetData, null, 2));
    this.syncSectionToSupabase(storeId, themeId, page, targetGroup, sectionId, sec);

    return { template: targetData };
  }

  /**
   * Persists section to Supabase table store_theme_sections
   */
  private static syncSectionToSupabase(
    storeId: string,
    themeId: string,
    pageSlug: string,
    sectionGroup: string,
    sectionId: string,
    sec: TemplateSection
  ) {
    (async () => {
      try {
        const blocksList = sec.block_order
          ? sec.block_order.map((bid) => ({ id: bid, ...(sec.blocks ? sec.blocks[bid] : {}) }))
          : [];

        await supabaseAdmin.from("store_theme_sections").upsert({
          id: `${storeId}_${themeId}_${sectionId}`,
          store_id: storeId,
          theme_id: themeId,
          page_slug: pageSlug,
          section_group: sectionGroup,
          section_type: sec.type,
          title: sec.name || sec.type,
          sort_order: 0,
          is_enabled: true,
          settings: sec.settings || {},
          blocks: blocksList,
          updated_at: new Date().toISOString()
        });
      } catch (e) {
        console.warn("[ThemeTemplateEngine] Supabase section sync failed (fallback memory active):", e);
      }
    })();
  }
}

