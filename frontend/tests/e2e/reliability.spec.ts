import { test, expect } from '@playwright/test';

test.describe('reliability regressions', () => {
  test('double submit creates one cognition', async ({ page }) => {
    const marker = `idempotent-ui-${Date.now()}`;
    let createRequests = 0;
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/api/v1/cognitions')) createRequests += 1;
    });
    await page.goto('/workshop?mode=new_cognition');
    await page.locator('[data-testid="cognition-new-title"]').fill(marker);
    await page.locator('[data-testid="cognition-new-content"]').fill('content');
    await page.locator('[data-testid="cognition-new-source-text"]').fill('source');
    await page.locator('[data-testid="log-submit"]').dblclick();
    await page.waitForURL(/focus=cognition:/);
    expect(createRequests).toBe(1);
    await page.reload();
    await expect(page.locator('[data-testid="cognition-list-active"] button').filter({ hasText: marker })).toHaveCount(1);
  });

  test('same-origin proxy returns request id', async ({ request }) => {
    const response = await request.get('/api/v1/healthz', { headers: { 'X-Request-ID': 'e2e-proxy' } });
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['x-request-id']).toBe('e2e-proxy');
  });
});
