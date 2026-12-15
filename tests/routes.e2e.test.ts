import { test, expect } from '@playwright/test';

test.describe('Base App Routes Health & Rendering', () => {
  test('GET /api/health returns status ok', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.ok()).toBeTruthy();
    const json = await response.json();
    expect(json).toEqual({ status: 'ok' });
  });

  test('GET / renders homepage headline', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toContainText("India's #1 Ranked Store");
    await expect(page.getByText('AI Store Builder').first()).toBeVisible();
  });

  test('GET /builder renders visual studio canvas', async ({ page }) => {
    await page.goto('/builder');
    await expect(page.getByText('Save Draft')).toBeVisible();
  });
});

