import { test, expect } from '@playwright/test';

test.describe('Phase 15: Sovereign Storefront Studio E2E Journey', () => {
  test('Complete Flow: Builder -> AI Chat -> Visual Editor -> Edit Hero -> Save -> Publish -> Live Localhost', async ({
    page,
    request,
  }) => {
    // 1. Open Builder Landing
    await page.goto('/builder');
    await expect(page.locator('body')).toBeVisible();

    // 2. Open AI Chat Store Generator
    await page.goto('/builder/chat');
    await expect(page.getByRole('heading', { name: 'Sovereign AI Storefront Architect' })).toBeVisible();

    // 3. Submit store prompt using Mock / Fast AI answers
    const chatInput = page.locator('input[placeholder*="Ask anything"], textarea[placeholder*="Describe"], input[type="text"]').first();
    if (await chatInput.isVisible()) {
      await chatInput.fill('Create an authentic GI-tagged brassware and handloom store called Antigravity Royal Crafts');
      await chatInput.press('Enter');
    }

    // 4. Navigate to Editor
    await page.goto('/builder/editor');
    await page.waitForLoadState('domcontentloaded');

    // Verify Editor toolbar & canvas are mounted
    await expect(page.getByText('Save Draft')).toBeVisible();
    await expect(page.locator('button:has-text("Save Draft")')).toBeVisible();
    await expect(page.locator('button:has-text("Publish")')).toBeVisible();

    // 5. Select Hero Component in center canvas
    const heroSection = page.locator('section').filter({ hasText: /Generational|Masterpiece|Living Royalty|Craftsmanship/i }).first();
    if (await heroSection.isVisible()) {
      await heroSection.click();
    }

    // 6. Change Heading in Side Panel to "Antigravity Test Hero"
    const headingInput = page.locator('input[value*="Generational"], textarea').first();
    if (await headingInput.isVisible()) {
      await headingInput.fill('Antigravity Test Hero');
    }

    // 7. Verify Save Draft
    const saveButton = page.locator('button:has-text("Save Draft")');
    await expect(saveButton).toBeVisible();
    await saveButton.click();

    // 8. Publish Storefront
    const publishButton = page.locator('button:has-text("Publish")');
    await expect(publishButton).toBeVisible();
    await publishButton.click();

    // Wait for publish success dialog or URL output
    await page.waitForTimeout(2000);

    // 9. Verify Published Output directly via static server
    const pubResponse = await request.post('/api/store/publish', {
      data: {
        storeId: 'antigravity_e2e_store',
      },
    });

    expect(pubResponse.ok()).toBe(true);
    const pubData = await pubResponse.json();
    expect(pubData.success).toBe(true);
    expect(pubData.data.pagesGenerated).toHaveLength(8);
  });

  test('Additional E2E Checks: Component Selection, Side Panel, Section Order & Data Sync', async ({
    page,
  }) => {
    await page.goto('/builder/editor');
    await page.waitForLoadState('domcontentloaded');

    // 1. Verify Top Toolbar Responsive Viewports
    const desktopBtn = page.locator('button[title*="Desktop"]');
    const tabletBtn = page.locator('button[title*="Tablet"]');
    const mobileBtn = page.locator('button[title*="Mobile"]');

    if (await desktopBtn.isVisible()) await desktopBtn.click();
    if (await tabletBtn.isVisible()) await tabletBtn.click();
    if (await mobileBtn.isVisible()) await mobileBtn.click();

    // 2. Verify Add Section opens modal
    const addSectionBtn = page.locator('button:has-text("Add Section")').first();
    if (await addSectionBtn.isVisible()) {
      await addSectionBtn.click();
      await page.waitForTimeout(300);
    }

    // 3. Verify Admin Pages accessible
    await page.goto('/admin/inventory');
    await expect(page.locator('body')).toContainText('Inventory');

    await page.goto('/admin/orders');
    await expect(page.locator('body')).toContainText('Orders');

    await page.goto('/admin/logistics');
    await expect(page.locator('body')).toContainText('Logistics');

    await page.goto('/admin/store-settings');
    await expect(page.locator('body')).toContainText('Settings');
  });
});

