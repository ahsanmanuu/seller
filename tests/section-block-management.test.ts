import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useBuilderStore } from '../stores/builder-store';
import { useEditorStore } from '../stores/editor-store';
import { sampleStoreBlueprint } from '../lib/data/sample-blueprint';
import { PageRenderer } from '../components/preview/PageRenderer';
import { AddSectionModal } from '../components/editor/AddSectionModal';
import { LeftSidebar } from '../components/editor/LeftSidebar';
import {
  SECTION_CATEGORIES,
  validateNesting,
  canAcceptChildren,
  isContainerComponent,
  getAllowedChildrenFor,
} from '../lib/schemas/nesting-rules';
import {
  SECTION_TEMPLATES,
  getSectionTemplates,
  createComponentFromTemplate,
} from '../lib/editor/section-templates';
import { validateNoDuplicateIds } from '../lib/schemas/id-generator';

describe('Phase 10: Section and Block Management', () => {
  beforeEach(() => {
    // Reset blueprint and editor store before each test
    useBuilderStore.getState().resetBlueprint(JSON.parse(JSON.stringify(sampleStoreBlueprint)));
    useEditorStore.getState().setSelectedComponentId(null);
    useEditorStore.getState().closeAddSectionModal();
    useEditorStore.getState().setResponsiveMode('desktop');
  });

  // ============================================================================
  // 1. ADDING SECTIONS (Hero, Carousel, Product Grid, Custom HTML)
  // ============================================================================
  it('should allow user to add a Hero section to the active page', () => {
    const heroTemplate = SECTION_TEMPLATES.find((t) => t.type === 'hero')!;
    expect(heroTemplate).toBeDefined();

    const heroNode = createComponentFromTemplate(heroTemplate);
    const added = useBuilderStore.getState().addSection('page_home', heroNode);

    expect(added.id).toBeDefined();
    expect(added.type).toBe('hero');

    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const exists = page.sections.some((s) => s.id === added.id);
    expect(exists).toBe(true);

    // Verify rendered in preview
    const html = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page,
        theme: useBuilderStore.getState().blueprint.theme,
        interactive: false,
      })
    );
    expect(html).toContain(heroTemplate.defaultProps.title);
  });

  it('should allow user to add a Carousel section to the active page', () => {
    const carouselTemplate = SECTION_TEMPLATES.find((t) => t.type === 'carousel')!;
    expect(carouselTemplate).toBeDefined();

    const carouselNode = createComponentFromTemplate(carouselTemplate);
    const added = useBuilderStore.getState().addSection('page_home', carouselNode);

    expect(added.type).toBe('carousel');
    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    expect(page.sections.some((s) => s.id === added.id)).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page,
        theme: useBuilderStore.getState().blueprint.theme,
        interactive: false,
      })
    );
    expect(html).toContain('carousel');
  });

  it('should allow user to add a Product Grid section to the active page', () => {
    const gridTemplate = SECTION_TEMPLATES.find((t) => t.type === 'product-grid')!;
    expect(gridTemplate).toBeDefined();

    const gridNode = createComponentFromTemplate(gridTemplate);
    const added = useBuilderStore.getState().addSection('page_home', gridNode);

    expect(added.type).toBe('product-grid');
    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    expect(page.sections.some((s) => s.id === added.id)).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page,
        theme: useBuilderStore.getState().blueprint.theme,
        interactive: false,
      })
    );
    expect(html).toContain(gridTemplate.defaultProps.title);
  });

  it('should allow user to add a Custom HTML block to the active page', () => {
    const htmlTemplate = SECTION_TEMPLATES.find((t) => t.type === 'custom-html')!;
    expect(htmlTemplate).toBeDefined();

    const htmlNode = createComponentFromTemplate(htmlTemplate);
    const added = useBuilderStore.getState().addSection('page_home', htmlNode);

    expect(added.type).toBe('custom-html');
    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    expect(page.sections.some((s) => s.id === added.id)).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page,
        theme: useBuilderStore.getState().blueprint.theme,
        interactive: false,
      })
    );
    expect(html).toContain('Artisan Authenticity Seal');
  });

  // ============================================================================
  // 2. REORDER SECTIONS & DRAG AND DROP (Hero below Product Grid)
  // ============================================================================
  it('Cross-verification: should drag/reorder hero below product grid and verify order change in preview', () => {
    const pageBefore = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;

    // In sample blueprint:
    // Index 1 is Announcement, Index 2 is Header, Index 3 is Hero ('home_hero_01'), Index 4 is Product Grid ('home_grid_01')
    const heroIndex = pageBefore.sections.findIndex((s) => s.type === 'hero');
    const gridIndex = pageBefore.sections.findIndex((s) => s.type === 'product-grid');

    expect(heroIndex).toBeGreaterThan(-1);
    expect(gridIndex).toBeGreaterThan(heroIndex); // Hero originally precedes Product Grid

    // Drag / Reorder hero to after product grid
    const success = useBuilderStore.getState().reorderSection('page_home', heroIndex, gridIndex);
    expect(success).toBe(true);

    const pageAfter = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const newHeroIndex = pageAfter.sections.findIndex((s) => s.type === 'hero');
    const newGridIndex = pageAfter.sections.findIndex((s) => s.type === 'product-grid');

    // Hero is now placed below product grid!
    expect(newHeroIndex).toBe(gridIndex);
    expect(newGridIndex).toBeLessThan(newHeroIndex);

    // Verify preview renders sections in the updated sequence
    const html = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: pageAfter,
        theme: useBuilderStore.getState().blueprint.theme,
        interactive: false,
      })
    );
    const gridPos = html.indexOf('data-section-type="product-grid"');
    const heroPos = html.indexOf('data-section-type="hero"');
    expect(gridPos).toBeGreaterThan(-1);
    expect(heroPos).toBeGreaterThan(gridPos); // Hero appears after product grid in HTML!
  });

  // ============================================================================
  // 3. DELETE SECTION AND PREVIEW UPDATES
  // ============================================================================
  it('Cross-verification: should delete section and verify preview updates immediately', () => {
    const pageBefore = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const sectionToDelete = pageBefore.sections.find((s) => s.type === 'testimonials')!;
    expect(sectionToDelete).toBeDefined();

    // Verify preview contains testimonials before deletion
    const htmlBefore = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: pageBefore,
        theme: useBuilderStore.getState().blueprint.theme,
        interactive: false,
      })
    );
    expect(htmlBefore).toContain('data-section-type="testimonials"');

    // Delete section
    const removed = useBuilderStore.getState().removeComponent('page_home', sectionToDelete.id);
    expect(removed).toBe(true);

    const pageAfter = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    expect(pageAfter.sections.some((s) => s.id === sectionToDelete.id)).toBe(false);

    // Verify preview output NO LONGER contains testimonials
    const htmlAfter = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: pageAfter,
        theme: useBuilderStore.getState().blueprint.theme,
        interactive: false,
      })
    );
    expect(htmlAfter).not.toContain('data-section-type="testimonials"');
  });

  // ============================================================================
  // 4. DUPLICATE SECTION & GUARANTEED UNIQUE IDS
  // ============================================================================
  it('Cross-verification: should duplicate product grid and verify guaranteed unique IDs across the blueprint', () => {
    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const gridSection = page.sections.find((s) => s.type === 'product-grid')!;
    expect(gridSection).toBeDefined();

    const originalId = gridSection.id;
    const initialSectionCount = page.sections.length;

    // Duplicate product grid
    const duplicated = useBuilderStore.getState().duplicateComponent('page_home', originalId);
    expect(duplicated).not.toBeNull();
    expect(duplicated!.id).not.toBe(originalId);
    expect(duplicated!.id).toContain('product-grid');
    expect(duplicated!.name).toContain('(Copy)');

    // Verify page has incremented section count
    const updatedPage = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    expect(updatedPage.sections.length).toBe(initialSectionCount + 1);

    // Validate global blueprint ID uniqueness
    const validation = validateNoDuplicateIds(useBuilderStore.getState().blueprint);
    expect(validation.valid).toBe(true);
    expect(validation.duplicateIds).toHaveLength(0);
  });

  // ============================================================================
  // 5. RESPONSIVE VISIBILITY TOGGLE (Hide Announcement on Mobile)
  // ============================================================================
  it('Cross-verification: should hide announcement on mobile and verify responsive behavior in preview', () => {
    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const announcement = page.sections.find((s) => s.type === 'announcement-bar')!;
    expect(announcement).toBeDefined();

    // 1. Hide announcement specifically on mobile
    useBuilderStore.getState().updateComponentVisibility('page_home', announcement.id, {
      mobile: false,
      desktop: true,
      tablet: true,
    });

    const updatedPage = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const updatedAnnouncement = updatedPage.sections.find((s) => s.id === announcement.id)!;
    expect(updatedAnnouncement.visibility?.mobile).toBe(false);

    // 2. Render in Desktop mode -> Announcement MUST be present
    const desktopHtml = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: updatedPage,
        theme: useBuilderStore.getState().blueprint.theme,
        activeViewport: 'desktop',
      })
    );
    expect(desktopHtml).toContain('data-section-type="announcement-bar"');

    // 3. Render in Mobile mode -> Announcement MUST be omitted/hidden
    const mobileHtml = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page: updatedPage,
        theme: useBuilderStore.getState().blueprint.theme,
        activeViewport: 'mobile',
      })
    );
    expect(mobileHtml).not.toContain('data-section-type="announcement-bar"');

    // 4. Also verify responsive CSS class 'max-md:hidden' is attached
    expect(desktopHtml).toContain('max-md:hidden');
  });

  // ============================================================================
  // 6. CONTAINERS & CHILD BLOCKS (Add Block inside Container & Render)
  // ============================================================================
  it('Cross-verification: should add block inside container and verify it renders in preview', () => {
    // 1. Add a section-container to page
    const containerTmpl = SECTION_TEMPLATES.find((t) => t.type === 'section-container')!;
    const containerNode = createComponentFromTemplate(containerTmpl);
    const addedContainer = useBuilderStore.getState().addSection('page_home', containerNode);
    expect(addedContainer.type).toBe('section-container');

    // 2. Add a child button block inside the section-container
    const buttonTmpl = SECTION_TEMPLATES.find((t) => t.type === 'button')!;
    const buttonNode = createComponentFromTemplate(buttonTmpl);
    const addedBlock = useBuilderStore.getState().addBlock('page_home', addedContainer.id, buttonNode);

    expect(addedBlock).not.toBeNull();
    expect(addedBlock!.type).toBe('button');
    expect(addedBlock!.id).toBeDefined();

    // 3. Verify container has the child block in blueprint
    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const storedContainer = page.sections.find((s) => s.id === addedContainer.id)!;
    expect(storedContainer.children).toHaveLength(1);
    expect(storedContainer.children![0].id).toBe(addedBlock!.id);

    // 4. Verify preview renders container AND the child button
    const html = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page,
        theme: useBuilderStore.getState().blueprint.theme,
        interactive: false,
      })
    );
    expect(html).toContain('data-component-type="section-container"');
    expect(html).toContain(buttonTmpl.defaultProps.label); // 'Acquire Artifact'
  });

  it('should support nesting inside grid-container and column-container', () => {
    // Add grid container
    const gridTmpl = SECTION_TEMPLATES.find((t) => t.type === 'grid-container')!;
    const gridNode = createComponentFromTemplate(gridTmpl);
    const addedGrid = useBuilderStore.getState().addSection('page_home', gridNode);

    // Add column-container inside grid
    const colTmpl = SECTION_TEMPLATES.find((t) => t.type === 'column-container')!;
    const colNode = createComponentFromTemplate(colTmpl);
    const addedCol = useBuilderStore.getState().addBlock('page_home', addedGrid.id, colNode);
    expect(addedCol).not.toBeNull();

    // Add badge block inside column
    const badgeTmpl = SECTION_TEMPLATES.find((t) => t.type === 'badge')!;
    const badgeNode = createComponentFromTemplate(badgeTmpl);
    const addedBadge = useBuilderStore.getState().addBlock('page_home', addedCol!.id, badgeNode);
    expect(addedBadge).not.toBeNull();

    // Verify 3-level render in preview
    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const html = renderToStaticMarkup(
      React.createElement(PageRenderer, {
        page,
        theme: useBuilderStore.getState().blueprint.theme,
        interactive: false,
      })
    );
    expect(html).toContain('data-component-type="grid-container"');
    expect(html).toContain('data-component-type="column-container"');
    expect(html).toContain(badgeTmpl.defaultProps.text);
  });

  // ============================================================================
  // 7. PREVENT INVALID NESTING
  // ============================================================================
  it('Cross-verification: should prevent invalid nesting according to nesting rules', () => {
    // Rule 1: Section container inside section container is forbidden
    const secInSec = validateNesting('section-container', 'section-container');
    expect(secInSec.allowed).toBe(false);
    expect(secInSec.reason).toContain('cannot be nested inside another section container');

    // Rule 2: Top-level sections (header, footer, announcement-bar) cannot be inside containers
    const headerInGrid = validateNesting('grid-container', 'header');
    expect(headerInGrid.allowed).toBe(false);
    expect(headerInGrid.reason).toContain('is a top-level section');

    const footerInCol = validateNesting('column-container', 'footer');
    expect(footerInCol.allowed).toBe(false);

    // Rule 3: Leaf components cannot accept children
    const childInButton = validateNesting('button', 'badge');
    expect(childInButton.allowed).toBe(false);
    expect(childInButton.reason).toContain('is a leaf component');

    const childInHtml = validateNesting('custom-html', 'button');
    expect(childInHtml.allowed).toBe(false);

    // Rule 4: addBlock rejects invalid nesting at the store level
    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const heroSection = page.sections.find((s) => s.type === 'hero')!;

    // Hero is not a layout container; addBlock should be rejected
    const invalidInsert = useBuilderStore.getState().addBlock('page_home', heroSection.id, {
      type: 'header',
      name: 'Invalid Header',
    });
    expect(invalidInsert).toBeNull();
  });

  // ============================================================================
  // 8. SECTION & BLOCK LOCK / UNLOCK
  // ============================================================================
  it('should support locking a section and protect it from accidental deletion', () => {
    const page = useBuilderStore.getState().blueprint.pages.find((p) => p.id === 'page_home')!;
    const hero = page.sections.find((s) => s.type === 'hero')!;
    expect(hero.locked).toBeFalsy();

    // Lock the hero section
    useBuilderStore.getState().toggleComponentLock('page_home', hero.id);
    const lockedHero = useBuilderStore.getState().findComponent(hero.id, 'page_home')!;
    expect(lockedHero.locked).toBe(true);

    // Attempting to delete locked component should be blocked
    const deleteAttempt = useBuilderStore.getState().removeComponent('page_home', hero.id);
    expect(deleteAttempt).toBe(false);

    // Verify hero is still intact
    const stillExists = useBuilderStore.getState().findComponent(hero.id, 'page_home');
    expect(stillExists).not.toBeNull();

    // Unlock and verify deletion is now permitted
    useBuilderStore.getState().toggleComponentLock('page_home', hero.id);
    const unlockedHero = useBuilderStore.getState().findComponent(hero.id, 'page_home')!;
    expect(unlockedHero.locked).toBe(false);

    const deleteSuccess = useBuilderStore.getState().removeComponent('page_home', hero.id);
    expect(deleteSuccess).toBe(true);
  });

  // ============================================================================
  // 9. MOVE UP & DOWN FOR NESTED BLOCKS INSIDE CONTAINERS
  // ============================================================================
  it('should support move up and move down for nested child blocks inside containers', () => {
    // Add container with two buttons: 'Button A' and 'Button B'
    const colTmpl = SECTION_TEMPLATES.find((t) => t.type === 'column-container')!;
    const colNode = createComponentFromTemplate(colTmpl);
    const container = useBuilderStore.getState().addSection('page_home', colNode);

    const btnA = useBuilderStore.getState().addBlock('page_home', container.id, {
      type: 'button',
      name: 'Button A',
    })!;
    const btnB = useBuilderStore.getState().addBlock('page_home', container.id, {
      type: 'button',
      name: 'Button B',
    })!;

    let contAfter = useBuilderStore.getState().findComponent(container.id, 'page_home')!;
    expect(contAfter.children![0].id).toBe(btnA.id);
    expect(contAfter.children![1].id).toBe(btnB.id);

    // Move Button B Up
    const movedUp = useBuilderStore.getState().moveComponentUp('page_home', btnB.id);
    expect(movedUp).toBe(true);

    contAfter = useBuilderStore.getState().findComponent(container.id, 'page_home')!;
    expect(contAfter.children![0].id).toBe(btnB.id);
    expect(contAfter.children![1].id).toBe(btnA.id);

    // Move Button B Down
    const movedDown = useBuilderStore.getState().moveComponentDown('page_home', btnB.id);
    expect(movedDown).toBe(true);

    contAfter = useBuilderStore.getState().findComponent(container.id, 'page_home')!;
    expect(contAfter.children![0].id).toBe(btnA.id);
    expect(contAfter.children![1].id).toBe(btnB.id);
  });

  // ============================================================================
  // 10. ADD SECTION MODAL & 7 CATEGORIES
  // ============================================================================
  it('should provide section templates across all 7 required categories', () => {
    expect(SECTION_CATEGORIES).toEqual([
      'Marketing',
      'Products',
      'Content',
      'Trust',
      'Support',
      'Commerce',
      'Layout',
    ]);

    for (const cat of SECTION_CATEGORIES) {
      const templates = getSectionTemplates(cat);
      expect(templates.length).toBeGreaterThan(0);
    }

    // Verify search filtering
    const searchHero = getSectionTemplates('All', 'hero');
    expect(searchHero.length).toBeGreaterThan(0);
    expect(searchHero[0].type).toBe('hero');

    const searchFaq = getSectionTemplates('Support', 'FAQ');
    expect(searchFaq.length).toBeGreaterThan(0);
    expect(searchFaq[0].type).toBe('faq');
  });

  it('should render AddSectionModal when opened in editor store', () => {
    useEditorStore.getState().openAddSectionModal({ parentId: null });
    expect(useEditorStore.getState().isAddSectionModalOpen).toBe(true);

    const html = renderToStaticMarkup(React.createElement(AddSectionModal));
    expect(html).toContain('Add Section to Home');
    expect(html).toContain('All Sections');
    expect(html).toContain('Marketing');
    expect(html).toContain('Products');
    expect(html).toContain('Layout');

    useEditorStore.getState().closeAddSectionModal();
    expect(useEditorStore.getState().isAddSectionModalOpen).toBe(false);
  });

  it('should render LeftSidebar with sections, drag handles, and action buttons', () => {
    const html = renderToStaticMarkup(React.createElement(LeftSidebar));
    expect(html).toContain('Structure Tree');
    expect(html).toContain('Add Section +');
    expect(html).toContain('Sections on Home');
    expect(html).toContain('Connected Data Sources');
  });
});
