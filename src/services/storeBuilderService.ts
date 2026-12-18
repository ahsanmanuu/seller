/**
 * StoreBuilderService: Persistent Service Layer for AI Hybrid Website Builder.
 * Manages projects, pages, revisions, assets, chat history, memories, code artifacts, and builds.
 * Persists to Supabase Postgres with local offline fallback.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import {
  BuilderProject,
  BuilderPage,
  BuilderRevision,
  BuilderAsset,
  BuilderTemplate,
  BuilderConversation,
  BuilderMessage,
  BuilderMemory,
  BuilderCodeArtifact,
  BuilderBuild,
  PageDocument,
  SiteDocument,
  StoreBuilderAIConfig
} from "../types/storeBuilder.js";
import { isSupabaseConfigured, supabaseAdmin } from "./supabaseService.js";
import { db } from "../db/database.js";

const DATA_DIR = process.env.SELLERHUB_DATA_DIR
  ? path.resolve(process.env.SELLERHUB_DATA_DIR)
  : path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "store_builder_data.json");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface BuilderStorageData {
  projects: BuilderProject[];
  pages: BuilderPage[];
  revisions: BuilderRevision[];
  assets: BuilderAsset[];
  templates: BuilderTemplate[];
  conversations: BuilderConversation[];
  messages: BuilderMessage[];
  memories: BuilderMemory[];
  codeArtifacts: BuilderCodeArtifact[];
  builds: BuilderBuild[];
  aiConfigs?: StoreBuilderAIConfig[];
}

export class StoreBuilderService {
  private static loadData(): BuilderStorageData {
    if (!fs.existsSync(DATA_FILE)) {
      const initial: BuilderStorageData = {
        projects: [],
        pages: [],
        revisions: [],
        assets: [],
        templates: [],
        conversations: [],
        messages: [],
        memories: [],
        codeArtifacts: [],
        builds: []
      };
      fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2));
      return initial;
    }
    try {
      return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    } catch {
      return {
        projects: [],
        pages: [],
        revisions: [],
        assets: [],
        templates: [],
        conversations: [],
        messages: [],
        memories: [],
        codeArtifacts: [],
        builds: []
      };
    }
  }

  private static saveData(data: BuilderStorageData) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  }

  // =========================================================================
  // 1. PROJECT MANAGEMENT
  // =========================================================================

  public static async getOrCreateProject(storeId: string, storeName?: string): Promise<BuilderProject> {
    const data = this.loadData();
    let project = data.projects.find((p) => p.storeId === storeId);

    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
    const resolvedName = storeName || store?.name || (storeId === 'artisancrafts' ? 'ArtisanCrafts by Priya' : `${storeId} Storefront`);

    if (!project) {
      project = {
        id: `proj_${storeId}_${Date.now()}`,
        storeId,
        createdBy: "seller_master",
        name: resolvedName,
        status: "draft",
        draftSettings: {
          activeThemeId: "diwali-festive",
          themeTokens: {
            primaryColor: "#10b981",
            secondaryColor: "#059669",
            accentColor: "#f59e0b",
            surfaceColor: "#0f172a",
            fontFamily: "Space Grotesk"
          }
        },
        draftVersion: 1,
        publishedRevisionId: null,
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        updatedBy: "seller_master"
      };
      data.projects.push(project);
      this.saveData(data);

      // Create default homepage for new project
      await this.createDefaultPagesForProject(project.id, storeId);

      // Create initial snapshot
      await this.createSnapshot(project.id, storeId, "Initial store builder workspace creation", "template_import");
    } else if (project.name === "Main Storefront" && resolvedName) {
      project.name = resolvedName;
      this.saveData(data);
    }

    return project;
  }

  public static async getProjectById(projectId: string): Promise<BuilderProject | null> {
    const data = this.loadData();
    return data.projects.find((p) => p.id === projectId) || null;
  }

  public static async updateProjectSettings(projectId: string, draftSettings: any, baseVersion?: number): Promise<BuilderProject> {
    const data = this.loadData();
    const proj = data.projects.find((p) => p.id === projectId);
    if (!proj) throw new Error("Project not found");

    if (baseVersion !== undefined && proj.draftVersion > baseVersion) {
      throw new Error(`Concurrency Conflict: Server version is ${proj.draftVersion}, but base version is ${baseVersion}. Please rebase changes.`);
    }

    proj.draftSettings = { ...proj.draftSettings, ...draftSettings };
    proj.draftVersion += 1;
    proj.updatedAt = new Date().toISOString();
    this.saveData(data);
    return proj;
  }

  // =========================================================================
  // 2. PAGE MANAGEMENT
  // =========================================================================

  public static normalizeSection(sec: any): any {
    if (!sec) {
      return {
        id: `sec_${Date.now()}`,
        component: "hero",
        componentVersion: 1,
        props: {},
        styles: {},
        metadata: {}
      };
    }
    return {
      ...sec,
      id: sec.id || `sec_${Date.now()}`,
      component: sec.component || "hero",
      componentVersion: sec.componentVersion || 1,
      props: (sec.props && typeof sec.props === "object") ? sec.props : {},
      styles: (sec.styles && typeof sec.styles === "object") ? sec.styles : {},
      metadata: (sec.metadata && typeof sec.metadata === "object") ? sec.metadata : {},
      bindings: (sec.bindings && typeof sec.bindings === "object") ? sec.bindings : {},
      responsive: (sec.responsive && typeof sec.responsive === "object") ? sec.responsive : {}
    };
  }

  public static normalizePage(page: BuilderPage): BuilderPage {
    if (!page) return page;
    const doc = page.document;
    if (!doc) return page;
    return {
      ...page,
      document: {
        ...doc,
        sections: (doc.sections || []).map((s) => this.normalizeSection(s))
      }
    };
  }

  public static async listPages(projectId: string): Promise<BuilderPage[]> {
    const data = this.loadData();
    return data.pages
      .filter((p) => p.projectId === projectId)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => this.normalizePage(p));
  }

  public static async getPageBySlug(projectId: string, slug: string): Promise<BuilderPage | null> {
    const data = this.loadData();
    const cleanSlug = slug.startsWith("/") ? slug : `/${slug}`;
    const page = data.pages.find((p) => p.projectId === projectId && p.slug === cleanSlug);
    return page ? this.normalizePage(page) : null;
  }

  public static async savePageDocument(pageId: string, document: PageDocument, expectedVersion?: number): Promise<BuilderPage> {
    const data = this.loadData();
    const page = data.pages.find((p) => p.id === pageId);
    if (!page) throw new Error("Page not found");

    if (expectedVersion !== undefined && page.version > expectedVersion) {
      throw new Error(`Concurrency Conflict: Page version ${page.version} is ahead of your base version ${expectedVersion}.`);
    }

    if (document.sections) {
      document.sections = document.sections.map((s) => this.normalizeSection(s));
    }

    page.document = document;
    page.title = document.page.title || page.title;
    page.version += 1;
    page.updatedAt = new Date().toISOString();

    // Increment parent project version as well
    const proj = data.projects.find((p) => p.id === page.projectId);
    if (proj) {
      proj.draftVersion += 1;
      proj.updatedAt = new Date().toISOString();
    }

    this.saveData(data);
    return this.normalizePage(page);
  }

  public static async createPage(projectId: string, title: string, slug: string, pageKind: string = "page"): Promise<BuilderPage> {
    const data = this.loadData();
    const cleanSlug = slug.startsWith("/") ? slug : `/${slug}`;
    const existing = data.pages.find((p) => p.projectId === projectId && p.slug === cleanSlug);
    if (existing) throw new Error(`A page with slug "${cleanSlug}" already exists in this project.`);

    const newPage: BuilderPage = {
      id: `page_${projectId}_${Date.now()}`,
      projectId,
      slug: cleanSlug,
      pageKind,
      title,
      document: {
        schemaVersion: 1,
        page: { kind: pageKind as any, slug: cleanSlug, title },
        seo: { title, description: `${title} - SellerHub Bharat Storefront` },
        sections: [
          {
            id: `sec_hero_${Date.now()}`,
            component: "hero",
            componentVersion: 1,
            title: `${title} Header`,
            props: {
              eyebrow: "SellerHub Craftsmanship",
              heading: title,
              body: "Certified artisan heritage direct to consumer with zero intermediary commissions.",
              buttonLabel: "Explore Catalog →"
            },
            styles: { textAlignment: "left", spacingToken: "sectionMedium" }
          }
        ]
      },
      version: 1,
      sortOrder: data.pages.filter((p) => p.projectId === projectId).length + 1,
      isSystem: false,
      updatedAt: new Date().toISOString(),
      updatedBy: "seller_master"
    };

    data.pages.push(newPage);
    this.saveData(data);
    return newPage;
  }

  // =========================================================================
  // 3. IMMUTABLE REVISIONS & PUBLISHING
  // =========================================================================

  public static async createSnapshot(
    projectId: string,
    storeId: string,
    changeSummary: string,
    source: "visual_edit" | "ai_patch" | "code_edit" | "template_import" | "publish" = "visual_edit",
    author: string = "seller"
  ): Promise<BuilderRevision> {
    const data = this.loadData();
    const project = data.projects.find((p) => p.id === projectId);
    const pages = data.pages.filter((p) => p.projectId === projectId);

    const manifest: SiteDocument = {
      schemaVersion: 1,
      storeId,
      siteName: project?.name || "Storefront",
      themeTokens: {
        primaryColor: project?.draftSettings.themeTokens?.primaryColor || "#10b981",
        secondaryColor: project?.draftSettings.themeTokens?.secondaryColor || "#059669",
        accentColor: project?.draftSettings.themeTokens?.accentColor || "#f59e0b",
        surfaceColor: project?.draftSettings.themeTokens?.surfaceColor || "#0f172a",
        fontFamily: project?.draftSettings.themeTokens?.fontFamily || "Space Grotesk",
        borderRadius: "16px"
      },
      navigation: [
        { id: "nav_1", label: "Home", target: { kind: "home" } },
        { id: "nav_2", label: "Catalog", target: { kind: "collection", collectionId: "all" } },
        { id: "nav_3", label: "Festive Brass", target: { kind: "collection", collectionId: "brass" } },
        { id: "nav_4", label: "Banarasi Silks", target: { kind: "collection", collectionId: "silks" } },
        { id: "nav_5", label: "About Us", target: { kind: "page", pageId: "about", slug: "/about" } },
        { id: "nav_6", label: "Contact", target: { kind: "page", pageId: "contact", slug: "/contact" } }
      ],
      pages: pages.map((p) => p.document)
    };

    const contentHash = crypto.createHash("sha256").update(JSON.stringify(manifest)).digest("hex");
    const lastRev = data.revisions.filter((r) => r.projectId === projectId).slice(-1)[0];

    const revision: BuilderRevision = {
      id: `rev_${projectId}_${Date.now()}`,
      projectId,
      storeId,
      parentRevisionId: lastRev ? lastRev.id : null,
      source,
      changeSummary,
      contentHash,
      siteManifest: manifest,
      referencedAssetIds: [],
      author,
      createdAt: new Date().toISOString()
    };

    data.revisions.push(revision);
    this.saveData(data);
    return revision;
  }

  public static async listRevisions(projectId: string): Promise<BuilderRevision[]> {
    const data = this.loadData();
    return data.revisions.filter((r) => r.projectId === projectId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public static async publishRevision(projectId: string, revisionId: string): Promise<{ success: boolean; publishedRevision: BuilderRevision; manifest: SiteDocument }> {
    const data = this.loadData();
    const proj = data.projects.find((p) => p.id === projectId);
    const rev = data.revisions.find((r) => r.id === revisionId && r.projectId === projectId);
    if (!proj || !rev) throw new Error("Project or Revision not found");

    // Atomic pointer switch
    proj.publishedRevisionId = rev.id;
    proj.status = "published";
    proj.updatedAt = new Date().toISOString();
    this.saveData(data);

    return {
      success: true,
      publishedRevision: rev,
      manifest: rev.siteManifest
    };
  }

  public static async rollbackRevision(projectId: string, targetRevisionId: string): Promise<BuilderRevision> {
    const data = this.loadData();
    const targetRev = data.revisions.find((r) => r.id === targetRevisionId && r.projectId === projectId);
    if (!targetRev) throw new Error("Target rollback revision not found");

    // Restore pages from the target revision's site manifest
    const pages = data.pages.filter((p) => p.projectId === projectId);
    for (const pageDoc of targetRev.siteManifest.pages) {
      const match = pages.find((p) => p.slug === pageDoc.page.slug);
      if (match) {
        match.document = pageDoc;
        match.version += 1;
        match.updatedAt = new Date().toISOString();
      }
    }

    // Create a new revision noting the rollback
    const rollbackRev = await this.createSnapshot(
      projectId,
      targetRev.storeId,
      `Rolled back to revision ${targetRev.id} (${targetRev.changeSummary})`,
      "publish",
      "seller_rollback"
    );

    // Atomically point published pointer to this new rollback snapshot
    await this.publishRevision(projectId, rollbackRev.id);

    return rollbackRev;
  }

  // =========================================================================
  // 4. ASSET METADATA & LIBRARY
  // =========================================================================

  public static async listAssets(storeId: string, filterType?: string): Promise<BuilderAsset[]> {
    const data = this.loadData();
    let assets = data.assets.filter((a) => a.storeId === storeId);
    if (filterType && filterType !== "all") {
      assets = assets.filter((a) => a.assetType === filterType);
    }
    return assets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public static async recordAsset(asset: Omit<BuilderAsset, "id" | "createdAt">): Promise<BuilderAsset> {
    const data = this.loadData();
    const newAsset: BuilderAsset = {
      ...asset,
      id: `asset_${asset.storeId}_${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    data.assets.push(newAsset);
    this.saveData(data);
    return newAsset;
  }

  // =========================================================================
  // 5. TEMPLATES & SELLER COMPONENT LIBRARY
  // =========================================================================

  public static async listTemplates(storeId: string, templateType?: string): Promise<BuilderTemplate[]> {
    const data = this.loadData();
    let tmpls = data.templates.filter((t) => t.storeId === storeId || t.storeId === "global");
    if (templateType) {
      tmpls = tmpls.filter((t) => t.templateType === templateType);
    }
    return tmpls;
  }

  public static async saveTemplate(template: Omit<BuilderTemplate, "id" | "createdAt">): Promise<BuilderTemplate> {
    const data = this.loadData();
    const newTemplate: BuilderTemplate = {
      ...template,
      id: `tmpl_${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    data.templates.push(newTemplate);
    this.saveData(data);
    return newTemplate;
  }

  // =========================================================================
  // 6. SCOPED DESIGN MEMORIES
  // =========================================================================

  public static async getStoreMemories(storeId: string): Promise<BuilderMemory[]> {
    const data = this.loadData();
    return data.memories.filter((m) => m.storeId === storeId);
  }

  public static async saveStoreMemory(storeId: string, key: string, value: string, category: BuilderMemory["category"]): Promise<BuilderMemory> {
    const data = this.loadData();
    let mem = data.memories.find((m) => m.storeId === storeId && m.key === key);
    if (mem) {
      mem.value = value;
      mem.category = category;
    } else {
      mem = {
        id: `mem_${Date.now()}`,
        storeId,
        key,
        value,
        category,
        createdAt: new Date().toISOString()
      };
      data.memories.push(mem);
    }
    this.saveData(data);
    return mem;
  }

  // =========================================================================
  // 7. DEFAULT PROJECT PAGES INITIALIZATION
  // =========================================================================

  private static async createDefaultPagesForProject(projectId: string, storeId: string) {
    const data = this.loadData();

    // 1. Home Page
    const homePage: BuilderPage = {
      id: `page_${projectId}_home`,
      projectId,
      slug: "/",
      pageKind: "home",
      title: "Home",
      document: {
        schemaVersion: 1,
        page: { kind: "home", slug: "/", title: "Home" },
        seo: { title: "ArtisanCrafts by Priya | Indian Heritage & GI Certified E-Commerce", description: "Direct master artisan guilds operating on 0% commission Bharat OS architecture." },
        sections: [
          {
            id: "sec_hero",
            component: "hero",
            componentVersion: 1,
            title: "Hero Banner",
            props: {
              eyebrow: "✨ Diwali Heritage Edition 2024 • GI Authenticated",
              heading: "Timeless Indian Craftsmanship, Engineered for the Modern World.",
              body: "Direct from master karigars in Jaipur, Moradabad, and Srinagar. Certified GI provenance, zero middleman markups.",
              buttonLabel: "Explore SellerHub Collection →",
              buttonTarget: { kind: "collection", collectionId: "all" },
              secondaryButtonLabel: "Direct UPI 0% Fee ⚡",
              image: "/static/hero-studio-art.svg"
            },
            styles: { textAlignment: "left", spacingToken: "sectionLarge" }
          },
          {
            id: "sec_categories",
            component: "collection_grid",
            componentVersion: 1,
            title: "Curated Craft Categories",
            props: { heading: "Curated Craft Categories", subtitle: "6 Specialized Guilds" },
            bindings: { collections: { kind: "collection", id: "all" } }
          },
          {
            id: "sec_showcase",
            component: "product_grid",
            componentVersion: 1,
            title: "Featured SellerHub Products",
            props: {
              heading: "Featured SellerHub Products",
              subtitle: "GI-certified products with dynamic price tags, discounts & instant cart actions.",
              limit: 8,
              cardStyle: "festive_gold"
            },
            bindings: { products: { kind: "product", limit: 8 } }
          },
          {
            id: "sec_testimonials",
            component: "testimonials",
            componentVersion: 1,
            title: "Verified Karigar Reviews",
            props: {
              heading: "100% Verified Buyer Testimonials",
              subheading: "Backed by on-chain RuPay and Bharat UPI escrow settlement."
            }
          },
          {
            id: "sec_faq",
            component: "faq_accordion",
            componentVersion: 1,
            title: "Artisan Verification FAQ",
            props: {
              heading: "Frequently Asked Questions",
              caption: "Direct Guild Transparency"
            }
          }
        ]
      },
      version: 1,
      sortOrder: 1,
      isSystem: true,
      updatedAt: new Date().toISOString(),
      updatedBy: "seller_master"
    };

    // 2. Customer Login Page Template
    const loginPage: BuilderPage = {
      id: `page_${projectId}_cust_login`,
      projectId,
      slug: "/customers/login",
      pageKind: "customers/login",
      title: "Customer Sign In",
      document: {
        schemaVersion: 1,
        page: { kind: "customers/login", slug: "/customers/login", title: "Customer Sign In" },
        seo: { title: "Customer Sign In | SellerHub Buyer Portal", description: "Sign in to track orders and view GI certificates." },
        sections: [
          {
            id: "sec_login_form",
            component: "customer_login",
            componentVersion: 1,
            title: "Customer Sign In Portal",
            props: {
              title: "Customer Sign In",
              subtitle: "Access your GI tag certificates, live Bharat OS tracking & sovereign rewards",
              show_phone_otp: true,
              card_style: "elevated",
              button_style: "emerald_gradient"
            }
          }
        ]
      },
      version: 1,
      sortOrder: 2,
      isSystem: true,
      updatedAt: new Date().toISOString(),
      updatedBy: "seller_master"
    };

    // 3. Customer Register Page Template
    const regPage: BuilderPage = {
      id: `page_${projectId}_cust_reg`,
      projectId,
      slug: "/customers/register",
      pageKind: "customers/register",
      title: "Create Customer Account",
      document: {
        schemaVersion: 1,
        page: { kind: "customers/register", slug: "/customers/register", title: "Create Customer Account" },
        seo: { title: "Register Customer Account", description: "Join the sovereign artisan collective." },
        sections: [
          {
            id: "sec_reg_form",
            component: "customer_register",
            componentVersion: 1,
            title: "Customer Registration Portal",
            props: {
              title: "Create Customer Account",
              subtitle: "Join the sovereign artisan collective for zero-markup GI authenticated crafts",
              require_phone: true,
              terms_checkbox: true,
              card_style: "elevated",
              button_style: "emerald_gradient"
            }
          }
        ]
      },
      version: 1,
      sortOrder: 3,
      isSystem: true,
      updatedAt: new Date().toISOString(),
      updatedBy: "seller_master"
    };

    data.pages.push(homePage, loginPage, regPage);
    this.saveData(data);
  }

  public static async getProject(storeId: string): Promise<BuilderProject | null> {
    return this.getOrCreateProject(storeId);
  }

  public static async createProject(storeId: string, name?: string): Promise<BuilderProject> {
    return this.getOrCreateProject(storeId, name);
  }

  public static async getSiteDocument(storeId: string): Promise<SiteDocument> {
    const proj = await this.getOrCreateProject(storeId);
    const pages = await this.listPages(proj.id);
    const store = db.stores.find((s: any) => s.id === storeId || s.slug === storeId);
    const siteName = store?.name || (proj.name && proj.name !== "Main Storefront" ? proj.name : undefined) || "ArtisanCrafts by Priya";
    return {
      schemaVersion: 1,
      storeId,
      siteName,
      themeTokens: {
        primaryColor: proj.draftSettings.themeTokens?.primaryColor || "#10b981",
        secondaryColor: proj.draftSettings.themeTokens?.secondaryColor || "#059669",
        accentColor: proj.draftSettings.themeTokens?.accentColor || "#f59e0b",
        surfaceColor: proj.draftSettings.themeTokens?.surfaceColor || "#0f172a",
        fontFamily: proj.draftSettings.themeTokens?.fontFamily || "Space Grotesk",
        borderRadius: "16px"
      },
      navigation: [
        { id: "nav_1", label: "Home", target: { kind: "home" } },
        { id: "nav_2", label: "Catalog", target: { kind: "collection", collectionId: "all" } },
        { id: "nav_3", label: "Festive Brass", target: { kind: "collection", collectionId: "brass" } },
        { id: "nav_4", label: "Banarasi Silks", target: { kind: "collection", collectionId: "silks" } },
        { id: "nav_5", label: "About Us", target: { kind: "page", pageId: "about", slug: "/about" } },
        { id: "nav_6", label: "Contact", target: { kind: "page", pageId: "contact", slug: "/contact" } }
      ],
      pages: pages.map((p) => p.document)
    };
  }

  public static async saveSiteDocument(
    storeId: string,
    siteDoc: SiteDocument,
    baseVersion?: number
  ): Promise<SiteDocument> {
    await this.getOrCreateProject(storeId);
    const data = this.loadData();
    const proj = data.projects.find((p) => p.storeId === storeId);

    if (!proj) throw new Error("Project not found");

    if (baseVersion !== undefined && proj.draftVersion > baseVersion) {
      throw new Error(
        `Concurrency Conflict: Server version is ${proj.draftVersion}, but base version is ${baseVersion}. Please rebase changes.`
      );
    }

    // Update project draft tokens
    proj.draftSettings.themeTokens = {
      primaryColor: siteDoc.themeTokens.primaryColor,
      secondaryColor: siteDoc.themeTokens.secondaryColor,
      accentColor: siteDoc.themeTokens.accentColor,
      surfaceColor: siteDoc.themeTokens.surfaceColor,
      fontFamily: siteDoc.themeTokens.fontFamily,
      borderRadius: siteDoc.themeTokens.borderRadius
    };
    proj.draftVersion += 1;
    proj.updatedAt = new Date().toISOString();

    // Update each page document
    for (const pageDoc of siteDoc.pages) {
      if (pageDoc.sections) {
        pageDoc.sections = pageDoc.sections.map((s) => this.normalizeSection(s));
      }
      let pageRecord = data.pages.find((p) => p.projectId === proj.id && (p.slug === pageDoc.page.slug || p.pageKind === pageDoc.page.kind));
      if (pageRecord) {
        pageRecord.document = pageDoc;
        pageRecord.title = pageDoc.page.title;
        pageRecord.version += 1;
        pageRecord.updatedAt = new Date().toISOString();
      } else {
        data.pages.push({
          id: `page_${proj.id}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          projectId: proj.id,
          slug: pageDoc.page.slug,
          pageKind: pageDoc.page.kind,
          title: pageDoc.page.title,
          document: pageDoc,
          version: 1,
          sortOrder: data.pages.filter((p) => p.projectId === proj.id).length + 1,
          isSystem: false,
          updatedAt: new Date().toISOString(),
          updatedBy: "seller"
        });
      }
    }

    this.saveData(data);
    return siteDoc;
  }

  public static async publish(storeId: string, siteDoc: SiteDocument, summary: string = "Production storefront release", author: string = "seller"): Promise<BuilderRevision> {
    const proj = await this.getOrCreateProject(storeId);
    await this.saveSiteDocument(storeId, siteDoc);
    const snapshot = await this.createSnapshot(proj.id, storeId, summary, "publish", author);
    await this.publishRevision(proj.id, snapshot.id);
    return snapshot;
  }

  public static async rollback(storeId: string, revisionId: string): Promise<SiteDocument> {
    const proj = await this.getOrCreateProject(storeId);
    await this.rollbackRevision(proj.id, revisionId);
    return this.getSiteDocument(storeId);
  }

  public static async getMemory(storeId: string): Promise<BuilderMemory[]> {
    return this.getStoreMemories(storeId);
  }

  public static async saveBuild(build: BuilderBuild): Promise<void> {
    const data = this.loadData();
    data.builds.push(build);
    this.saveData(data);
  }

  public static async getAIConfig(storeId: string): Promise<StoreBuilderAIConfig> {
    const data = this.loadData();
    if (!data.aiConfigs) data.aiConfigs = [];
    let config = data.aiConfigs.find((c) => c.storeId === storeId);
    if (!config) {
      config = {
        id: `ai_cfg_${storeId}_${Date.now()}`,
        storeId,
        provider: 'gemini',
        apiKey: process.env.GEMINI_API_KEY || '',
        selectedModel: 'gemini-2.5-flash',
        temperature: 0.7,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      data.aiConfigs.push(config);
      this.saveData(data);
    }
    return config;
  }

  public static async saveAIConfig(config: Partial<StoreBuilderAIConfig> & { storeId: string }): Promise<StoreBuilderAIConfig> {
    const data = this.loadData();
    if (!data.aiConfigs) data.aiConfigs = [];
    let existing = data.aiConfigs.find((c) => c.storeId === config.storeId);
    if (existing) {
      if (config.provider) existing.provider = config.provider;
      if (config.apiKey !== undefined && !config.apiKey.startsWith('••••') && config.apiKey.trim() !== '') {
        existing.apiKey = config.apiKey.trim();
      }
      if (config.selectedModel) existing.selectedModel = config.selectedModel;
      if (config.temperature !== undefined) existing.temperature = config.temperature;
      if (config.customEndpoint !== undefined) existing.customEndpoint = config.customEndpoint;
      existing.updatedAt = new Date().toISOString();
    } else {
      existing = {
        id: `ai_cfg_${config.storeId}_${Date.now()}`,
        storeId: config.storeId,
        provider: config.provider || 'gemini',
        apiKey: config.apiKey || '',
        selectedModel: config.selectedModel || 'gemini-2.5-flash',
        temperature: config.temperature !== undefined ? config.temperature : 0.7,
        customEndpoint: config.customEndpoint,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      data.aiConfigs.push(existing);
    }
    this.saveData(data);
    return existing;
  }
}

export const storeBuilderService = StoreBuilderService;

