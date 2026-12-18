/**
 * Flow 14: Store Editor — Page Design
 * Flow 15: Theme Editor
 *
 * Comprehensive Automated Test Suite
 */

import "./setupTestEnv.js";
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { db } from "../db/database.js";
import { StorePageEditorService } from "../services/storePageEditorService.js";
import { StoreThemeEditorService } from "../services/storeThemeEditorService.js";
import { BlockNode } from "../db/schema.js";

const STORE_ID = "store_test_editor_flow";

describe("Flow 14: Store Editor — Page Design & Block System", () => {
  before(() => {
    // Seed store if missing
    if (!db.stores.some((s) => s.id === STORE_ID)) {
      db.stores.push({
        id: STORE_ID,
        name: "Editor Test Store",
        slug: "editor-test-store",
        owner_email: "seller@editor.com",
        created_at: new Date().toISOString(),
        themeConfig: {
          primaryColor: "#059669",
          secondaryColor: "#10B981",
          fontFamily: "Inter",
          whatsappNumber: "919876543210",
        },
      } as any);
    }

    // Seed mock product for binding test
    db.products.push({
      id: "prod_binding_test",
      storeId: STORE_ID,
      title: "Handcrafted Silk Scarf",
      slug: "silk-scarf",
      basePrice: 1299,
      images: ["https://example.com/scarf.jpg"],
      description: "Pure mulberry silk with zari border",
      isCodAvailable: true,
      rating: 4.8,
      reviewCount: 12,
    } as any);
  });

  it("Step 1: Auto-seeds default pages (Home) with standard block layout if store has no pages", () => {
    const pages = StorePageEditorService.ensureDefaultPages(STORE_ID);
    assert.ok(pages.length >= 1, "Should have seeded default pages");
    const homePage = pages.find((p) => p.slug === "home" || p.slug === "");
    assert.ok(homePage, "Default home page should exist");
    assert.ok(homePage.draftBlocks && homePage.draftBlocks.length >= 3, "Home page should contain default blocks (header, hero, grid, footer)");
  });

  it("Step 2: Creates a new editor page with custom SEO metadata", async () => {
    const page = await StorePageEditorService.createPage(STORE_ID, {
      title: "Summer Collection 2026",
      slug: "summer-2026",
      type: "landing",
      seo: {
        title: "Summer 2026 SellerHub Sale",
        description: "Explore authentic summer wear handcrafted across Bharat.",
        keywords: ["summer", "linen", "handloom"],
      },
    });

    assert.ok(page.id, "Page should have an ID");
    assert.equal(page.slug, "summer-2026");
    assert.equal(page.type, "landing");
    assert.equal(page.isPublished, false, "New page should initially be draft");
    assert.equal(page.draftBlocks?.length, 0, "New custom page starts with empty blocks");
  });

  it("Step 3: Appends root blocks to the page block tree", async () => {
    const page = StorePageEditorService.getPage(STORE_ID, "summer-2026");
    assert.ok(page);

    const sectionBlock: BlockNode = {
      id: "block_hero_section",
      type: "section",
      props: { fullWidth: true, background: "#f8fafc" },
      styles: { padding: "40px 20px" },
      children: [],
    };

    const updated = await StorePageEditorService.addBlock(STORE_ID, page.id, null, sectionBlock);
    assert.equal(updated.draftBlocks?.length, 1);
    assert.equal(updated.draftBlocks?.[0].id, "block_hero_section");
  });

  it("Step 4: Appends nested child blocks into a container block", async () => {
    const page = StorePageEditorService.getPage(STORE_ID, "summer-2026");
    assert.ok(page);

    const headingBlock: BlockNode = {
      id: "block_hero_heading",
      type: "heading",
      props: { text: "Timeless Khadi & Linen", level: 1 },
      styles: { color: "#0f172a", fontSize: "36px" },
    };

    const updated = await StorePageEditorService.addBlock(STORE_ID, page.id, "block_hero_section", headingBlock);
    const heroSection = updated.draftBlocks?.find((b) => b.id === "block_hero_section");
    assert.ok(heroSection);
    assert.ok(heroSection.children && heroSection.children.length === 1);
    assert.equal(heroSection.children[0].id, "block_hero_heading");
  });

  it("Step 5: Updates block props, styles, visibility rules, and data bindings", async () => {
    const page = StorePageEditorService.getPage(STORE_ID, "summer-2026");
    assert.ok(page);

    const updated = await StorePageEditorService.updateBlock(
      STORE_ID,
      page.id,
      "block_hero_heading",
      {
        props: { text: "SellerHub Summer Showcase 2026", level: 1 },
        styles: { color: "#047857", fontSize: "42px", fontWeight: "bold" },
        visibilityRules: [
          { device: "all", customerStatus: "all" },
        ],
        dataBinding: {
          type: "product",
          source: "product",
          targetId: "prod_binding_test",
          field: "title",
        },
      }
    );

    const hero = updated.draftBlocks?.find((b) => b.id === "block_hero_section");
    const heading = hero?.children?.find((c) => c.id === "block_hero_heading");
    assert.ok(heading);
    assert.equal(heading.props.text, "SellerHub Summer Showcase 2026");
    assert.equal(heading.styles?.color, "#047857");
    assert.equal((heading as any).dataBinding?.targetId, "prod_binding_test");
  });

  it("Step 6: Resolves dynamic data bindings for live canvas preview", () => {
    const page = StorePageEditorService.getPage(STORE_ID, "summer-2026");
    assert.ok(page);

    const preview = StorePageEditorService.renderPagePreview(STORE_ID, page.id, {
      useDraft: true,
      device: "desktop",
    });

    assert.ok(preview.html.includes("<!DOCTYPE html>"), "Should render complete HTML preview");
    assert.ok(preview.html.includes("--color-primary"), "Preview should inject theme CSS variables");
    assert.ok(preview.resolvedBindings.product, "Should resolve product binding");
    assert.equal(preview.resolvedBindings.product.title, "Handcrafted Silk Scarf");
  });

  it("Step 7: Publishes page draft blocks to live storefront", async () => {
    const page = StorePageEditorService.getPage(STORE_ID, "summer-2026");
    assert.ok(page);

    const published = await StorePageEditorService.publishPage(STORE_ID, page.id);
    assert.equal(published.isPublished, true);
    assert.equal(published.version, 1);
    assert.ok(published.publishedAt);
    assert.equal(published.blocks.length, published.draftBlocks?.length);
    assert.equal(published.blocks[0].id, "block_hero_section");
  });

  it("Step 8: Removes a block from page block tree", async () => {
    const page = StorePageEditorService.getPage(STORE_ID, "summer-2026");
    assert.ok(page);

    const updated = await StorePageEditorService.removeBlock(STORE_ID, page.id, "block_hero_heading");
    const hero = updated.draftBlocks?.find((b) => b.id === "block_hero_section");
    assert.ok(hero);
    assert.equal(hero.children?.length, 0);
  });

  it("Step 9: Manages navigation menus (create, list, save, delete)", () => {
    // List initial navigations
    const initialNavs = StorePageEditorService.listNavigations(STORE_ID);
    assert.ok(initialNavs.length >= 1, "Should have default main-menu");

    // Save custom header menu
    const savedNav = StorePageEditorService.saveNavigation(STORE_ID, {
      name: "Footer Policy Menu",
      handle: "footer-policy",
      items: [
        { id: "item_terms", label: "Terms of Service", url: "/policies/terms" },
        { id: "item_privacy", label: "Privacy Policy", url: "/policies/privacy" },
      ],
    });
    assert.equal(savedNav.handle, "footer-policy");
    assert.equal(savedNav.items.length, 2);

    // Delete custom menu
    const deleted = StorePageEditorService.deleteNavigation(STORE_ID, "footer-policy");
    assert.equal(deleted, true);
  });
});

describe("Flow 15: Theme Editor & Live Canvas Tokens", () => {
  it("Step 1: Retrieves baseline theme tokens and compiles CSS custom variables", () => {
    const activeTheme = StoreThemeEditorService.getActiveThemeTokens(STORE_ID);
    assert.ok(activeTheme.tokens.colors.primary);
    assert.ok(activeTheme.tokens.fonts.headlineFont);
    assert.ok(activeTheme.tokens.spacing.containerPadding);
    assert.ok(activeTheme.tokens.buttonStyles.borderRadius);
    assert.ok(activeTheme.tokens.buttonStyles.padding);

    const cssVars = StoreThemeEditorService.compileCssVariables(activeTheme.tokens);
    assert.ok(cssVars.includes("--color-primary:"), "CSS should define primary color");
    assert.ok(cssVars.includes("--font-headline:"), "CSS should define headline font");
    assert.ok(cssVars.includes("--radius-md:"), "CSS should define border radius");
  });

  it("Step 2: Saves draft theme tokens without affecting published storefront config", async () => {
    const draftUpdate = {
      colors: {
        primary: "#6366f1", // Indigo
        secondary: "#818cf8",
      },
      fonts: {
        headlineFont: "Cinzel, serif",
      },
    };

    const draftResult = await StoreThemeEditorService.saveDraftThemeTokens(STORE_ID, draftUpdate);
    assert.equal(draftResult.tokens.colors.primary, "#6366f1");
    assert.equal(draftResult.tokens.fonts.headlineFont, "Cinzel, serif");
    assert.ok(draftResult.cssVariables.includes("--color-primary: #6366f1;"));

    // Verify published storefront hasn't changed yet
    const store = db.stores.find((s) => s.id === STORE_ID);
    assert.notEqual(store?.themeConfig.primaryColor, "#6366f1", "Published storefront color must not change before publish");
  });

  it("Step 3: Publishes theme version, creating immutable version record and updating storefront", async () => {
    const version = await StoreThemeEditorService.publishTheme(
      STORE_ID,
      "Royal Indigo Spring 2026",
      "seller_admin_1"
    );

    assert.ok(version.id);
    assert.equal(version.version, 1);
    assert.equal(version.published, true);
    assert.equal(version.tokens.colors.primary, "#6366f1");

    // Verify storefront now uses published theme
    const store = db.stores.find((s) => s.id === STORE_ID);
    assert.equal(store?.themeConfig.primaryColor, "#6366f1");
    assert.equal(store?.themeConfig.activeVersionId, version.id);
  });

  it("Step 4: Lists theme version history", () => {
    const versions = StoreThemeEditorService.listThemeVersions(STORE_ID);
    assert.equal(versions.length, 1);
    assert.equal(versions[0].name, "Royal Indigo Spring 2026");
  });

  it("Step 5: Rollback to previous theme version", async () => {
    // Publish a 2nd version
    await StoreThemeEditorService.saveDraftThemeTokens(STORE_ID, {
      colors: { primary: "#ef4444" }, // Red
    });
    const version2 = await StoreThemeEditorService.publishTheme(
      STORE_ID,
      "Bold Crimson v2",
      "seller_admin_1"
    );
    assert.equal(version2.tokens.colors.primary, "#ef4444");

    const store = db.stores.find((s) => s.id === STORE_ID);
    assert.equal(store?.themeConfig.primaryColor, "#ef4444");

    // Rollback to version 1
    const versions = StoreThemeEditorService.listThemeVersions(STORE_ID);
    const version1 = versions.find((v) => v.version === 1);
    assert.ok(version1);

    const rolledBack = await StoreThemeEditorService.rollbackThemeVersion(STORE_ID, version1.id);
    assert.equal(rolledBack.id, version1.id);

    // Verify storefront is back to Royal Indigo
    assert.equal(store?.themeConfig.primaryColor, "#6366f1");
  });
});
