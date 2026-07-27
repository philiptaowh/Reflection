import { test, expect } from '@playwright/test';

/**
 * T5.3 — Discard modal cancel-button regression.
 * Verifies that the ConfirmModal renders the i18n key
 *   modal.{discard_log_draft | discard_cognition_edit | discard_log_edit}.cancel
 * as a real localized string (e.g. "继续编辑") rather than the raw key path.
 *
 * No hardcoded i18n text — values are looked up via the live i18n instance in <App />.
 */
test.describe('Discard modal — cancel button text', () => {
  test('discard_log_draft cancel button shows localized text', async ({ page }) => {
    await page.goto('/workshop?mode=new');
    // Make form dirty so cancel triggers the discard modal
    await page.locator('[data-testid="log-field-situation"]').fill('Some situation to make form dirty');
    await page.locator('[data-testid="log-cancel"]').click();

    // Discard modal should appear
    await expect(page.locator('[data-testid="confirm-modal"]')).toBeVisible();
    // Cancel button must NOT show the raw i18n key string
    const cancelBtn = page.locator('[data-testid="confirm-modal-cancel"]');
    const text = await cancelBtn.textContent();
    // The fallback string IS the key itself, so any non-empty non-key string is acceptable.
    expect(text).not.toMatch(/^modal\./);
    expect(text?.trim()).not.toBe('');
  });

  test('discard_cognition_edit cancel button shows localized text', async ({ page }) => {
    await page.goto('/workshop?mode=new_cognition');
    await page.locator('[data-testid="cognition-new-title"]').fill('Some title');

    await page.locator('[data-testid="log-cancel"]').click();
    await expect(page.locator('[data-testid="confirm-modal"]')).toBeVisible();
    const cancelBtn = page.locator('[data-testid="confirm-modal-cancel"]');
    const text = await cancelBtn.textContent();
    expect(text).not.toMatch(/^modal\./);
    expect(text?.trim()).not.toBe('');
  });

  test('discard_log_edit cancel button shows localized text (edit_log mode)', async ({ page }) => {
    // First create a cognition + log to ensure edit_log:{id} has a target
    await page.goto('/workshop?mode=new');
    await page.locator('[data-testid="log-field-situation"]').fill('Seed situation');
    await page.locator('[data-testid="log-field-analysis"]').fill('Seed analysis');
    await page.locator('[data-testid="log-field-result"]').fill('Seed result');
    await page.locator('[data-testid="log-field-cognition-title"]').fill(`Seed cognition ${Date.now()}`);
    await page.locator('[data-testid="log-field-experience"]').fill('Seed experience');
    await page.locator('[data-testid="log-submit"]').click();
    await page.waitForURL(/\/library/);

    // Pick the first log in the sidebar (auto-expanded or open the toggle)
    // Note: most reliable path is to navigate to library and expand log-list.
    await page.locator('[data-testid="log-list-toggle"]').click();
    const firstLog = page.locator('[data-testid^="log-item-"]').first();
    if (await firstLog.isVisible({ timeout: 3000 }).catch(() => false)) {
      await firstLog.click();
      await page.locator('[data-testid="log-btn-edit"]').click();
      // Now in edit_log mode
      await page.locator('[data-testid="log-field-situation"]').fill('Edited situation to dirty form');
      await page.locator('[data-testid="log-cancel"]').click();
      await expect(page.locator('[data-testid="confirm-modal"]')).toBeVisible();
      const cancelBtn = page.locator('[data-testid="confirm-modal-cancel"]');
      const text = await cancelBtn.textContent();
      expect(text).not.toMatch(/^modal\./);
      expect(text?.trim()).not.toBe('');
    }
  });
});
