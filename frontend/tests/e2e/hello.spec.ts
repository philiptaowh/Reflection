import { test, expect } from '@playwright/test';

test.describe('frontend-backend connectivity', () => {
  test('header renders and healthz returns ok', async ({ page }) => {
    await page.goto('/');

    // Verify header elements are present
    await expect(page.locator('[data-testid="header"]')).toBeVisible();
    await expect(page.locator('[data-testid="header-app-name"]')).toBeVisible();
    await expect(page.locator('[data-testid="record-new-btn"]')).toBeVisible();

    // Verify health indicator eventually shows ok: true
    const helloDisplay = page.locator('[data-testid="hello-display"]');
    await expect(helloDisplay).toBeVisible();

    // Wait for the async health check to complete and verify it shows "ok: true"
    await expect(helloDisplay).toContainText('ok: true', { timeout: 10000 });
  });

  test('healthz API is reachable through Vite proxy', async ({ page }) => {
    await page.goto('/');

    // The hello-display should eventually show ok: true if the API is up
    await expect(page.locator('[data-testid="hello-display"]')).toContainText(
      'ok: true',
      { timeout: 10000 },
    );
  });
});
