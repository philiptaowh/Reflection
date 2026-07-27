import { test, expect } from '@playwright/test';

/**
 * Phase 7 — Persistence regression.
 *
 * Asserts that POST/PUT/DELETE mutations persist into the SQLite file
 * (not just the in-memory session). Strategy:
 *
 *   1) Create / mutate via the UI.
 *   2) Reload the page (forces TanStack Query to refetch).
 *   3) The new state must still be visible after reload.
 *
 * Note: a full "kill backend + restart + reload page" scenario requires
 * Playwright to manage the backend process, which is outside the webServer
 * scope. Here we use a navigation reload as the closest portable proxy.
 */
test.describe('Phase 7: persistence across page reload', () => {
  test('new cognition is still visible after page reload', async ({ page }) => {
    await page.goto('/library');
    await page.waitForTimeout(1500);

    const marker = `T7-reload-${Date.now()}`;

    // Create a cognition via Workshop (mode=new_cognition)
    await page.locator('[data-testid="record-new-btn"]').click();
    await page.locator('[data-testid="record-new-cognition-btn"]').click();
    await page.waitForURL(/mode=new_cognition/);

    await page.locator('[data-testid="cognition-new-title"]').fill(marker);
    await page.locator('[data-testid="cognition-new-content"]').fill('marker content');
    await page.locator('[data-testid="cognition-new-source-text"]').fill('marker source');
    await page.locator('[data-testid="log-submit"]').click();
    await page.waitForURL(/focus=cognition:/);
    await page.waitForTimeout(500);

    // Reload the page (simulates a fresh session)
    await page.reload();
    await page.waitForTimeout(1500);

    // The marker should be in the active cognitions list
    const item = page
      .locator('[data-testid="cognition-list-active"] button')
      .filter({ hasText: marker });
    await expect(item).toBeVisible({ timeout: 10000 });

    // Click into detail and verify content survives
    await item.click();
    await page.waitForTimeout(500);
    await expect(page.locator('[data-testid="cognition-detail-title"]')).toContainText(marker);
    await expect(page.locator('[data-testid="cognition-detail-content"]')).toContainText('marker content');
  });

  test('cognition title edit survives page reload', async ({ page }) => {
    const seedTitle = `T7-edit-seed-${Date.now()}`;
    await page.goto('/workshop?mode=new_cognition');
    await page.locator('[data-testid="cognition-new-title"]').fill(seedTitle);
    await page.locator('[data-testid="cognition-new-content"]').fill('edit content');
    await page.locator('[data-testid="cognition-new-source-text"]').fill('edit source');
    await page.locator('[data-testid="log-submit"]').click();
    await page.waitForURL(/focus=cognition:/);

    // Enter edit mode
    await page.locator('[data-testid="cognition-btn-edit"]').click();
    await page.waitForURL(/mode=edit_cognition/);

    const newTitle = `T7-edit-${Date.now()}`;
    const titleInput = page.locator('[data-testid="cognition-edit-title"]');
    await titleInput.fill(newTitle);
    await page.locator('[data-testid="log-submit"]').click();
    await page.waitForURL(/focus=cognition:/);
    await page.waitForTimeout(500);

    // Reload
    await page.reload();
    await page.waitForTimeout(1500);

    // The new title should be present in the active list (was originally something else)
    const updatedItem = page
      .locator('[data-testid="cognition-list-active"] button')
      .filter({ hasText: newTitle });
    await expect(updatedItem).toBeVisible({ timeout: 10000 });
  });
});
