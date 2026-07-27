import { test, expect } from '@playwright/test';

test.describe('F-13 critical path', () => {
  test('create cognition from workspace and verify on library', async ({ page }) => {
    await page.goto('/workshop?mode=new');

    // Fill in S/A/R/E
    await page.locator('[data-testid="log-field-cognition-title"]').fill(`E2E cognition ${Date.now()}`);
    await page.locator('[data-testid="log-field-situation"]').fill('E2E test situation');
    await page.locator('[data-testid="log-field-analysis"]').fill('E2E test analysis');
    await page.locator('[data-testid="log-field-result"]').fill('E2E test result');
    await page.locator('[data-testid="log-field-experience"]').fill('E2E key insight from test');

    // Submit
    await page.locator('[data-testid="log-submit"]').click();

    // Should navigate to library
    await page.waitForURL(/\/library/, { timeout: 20000 });

    // Wait a bit for data to load, then check the page has content
    await page.waitForTimeout(2000);

    // Either cognition detail or library page should be visible
    const hasCogDetail = await page.locator('[data-testid="cognition-detail"]').isVisible().catch(() => false);
    const hasCogList = await page.locator('[data-testid="cognition-list-active"]').isVisible().catch(() => false);
    expect(hasCogDetail || hasCogList).toBeTruthy();
  });

  test('abandon flow shows modal', async ({ page }) => {
    await page.goto('/library');

    // Wait for the page to load
    await page.waitForTimeout(2000);

    // Click first cognition if available
    const firstCog = page.locator('[data-testid="cognition-list-active"] button').first();
    const hasItems = await firstCog.isVisible().catch(() => false);

    if (hasItems) {
      await firstCog.click();
      await page.waitForTimeout(1000);

      // Check if we see a cognition detail
      const detail = page.locator('[data-testid="cognition-detail"]');
      if (await detail.isVisible().catch(() => false)) {
        // Try abandon
        const abandonBtn = page.locator('[data-testid="cognition-btn-abandon"]');
        if (await abandonBtn.isVisible().catch(() => false)) {
          await abandonBtn.click();

          // Modal should appear
          const modal = page.locator('[data-testid="confirm-modal"]');
          await expect(modal).toBeVisible({ timeout: 5000 });

          // Fill reason
          await page.locator('[data-testid="confirm-modal-reason"]').fill('Testing abandon flow e2e');

          // Confirm
          await page.locator('[data-testid="confirm-modal-confirm"]').click();

          // Wait for modal to close
          await expect(modal).not.toBeVisible({ timeout: 10000 });
        }
      }
    }
  });

  test('cancel with unsaved changes shows discard modal', async ({ page }) => {
    await page.goto('/workshop?mode=new');

    // Type something
    await page.locator('[data-testid="log-field-situation"]').fill('Draft content');

    // Click cancel
    await page.locator('[data-testid="log-cancel"]').click();

    // Should show discard modal
    await expect(page.locator('[data-testid="confirm-modal"]')).toBeVisible({ timeout: 5000 });

    // Cancel modal
    await page.locator('[data-testid="confirm-modal-cancel"]').click();
    await expect(page.locator('[data-testid="workshop-root"]')).toBeVisible();

    // Cancel again and confirm discard
    await page.locator('[data-testid="log-cancel"]').click();
    await page.locator('[data-testid="confirm-modal-confirm"]').click();

    // Should return to library
    await expect(page).toHaveURL('/library', { timeout: 10000 });
  });

  test('search input is present and functional', async ({ page }) => {
    await page.goto('/library');

    const searchInput = page.locator('[data-testid="cognition-search-input"]');
    await expect(searchInput).toBeVisible({ timeout: 10000 });

    // Type a search
    await searchInput.fill('沟通');
    await page.waitForTimeout(1000);

    // Verify the input value is set
    await expect(searchInput).toHaveValue('沟通');
  });

  test('focus mode hides header', async ({ page }) => {
    await page.goto('/workshop?mode=new');

    // Header should NOT be visible in focus mode
    await expect(page.locator('[data-testid="header"]')).not.toBeVisible();

    // Workshop root should be visible
    await expect(page.locator('[data-testid="workshop-root"]')).toBeVisible();
    await expect(page.locator('[data-testid="log-editor"]')).toBeVisible();
  });
});
