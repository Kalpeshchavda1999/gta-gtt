import { expect, test } from '@playwright/test';

const ALLOWED_ORIGIN = 'http://127.0.0.1:3000';

test.describe('Phase 1 Boot Smoke', () => {
  test('boots localhost app with active WebGL canvas, zero errors, zero external requests, and advancing F3 tick counter', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const externalRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    page.on('request', (request) => {
      const url = request.url();
      if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('about:')) {
        return;
      }
      if (!url.startsWith(ALLOWED_ORIGIN)) {
        externalRequests.push(url);
      }
    });

    await page.goto(ALLOWED_ORIGIN, { waitUntil: 'domcontentloaded' });

    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 15_000 });

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.width ?? 0).toBeGreaterThan(0);
    expect(box?.height ?? 0).toBeGreaterThan(0);

    // Debug overlay must be hidden by default.
    const overlay = page.getByTestId('debug-overlay');
    await expect(overlay).toBeHidden();

    // Toggle DebugOverlay on with F3.
    await page.keyboard.press('F3');
    await expect(overlay).toBeVisible({ timeout: 5_000 });

    // Wait for engine to reach running state.
    const lifecycleEl = page.getByTestId('debug-lifecycle-state');
    await expect(lifecycleEl).toHaveText('running', { timeout: 10_000 });

    const tickEl = page.getByTestId('debug-tick-count');
    const parseTick = async (): Promise<number> => {
      const raw = (await tickEl.textContent())?.trim() ?? '0';
      const num = Number.parseInt(raw.replaceAll(',', ''), 10);
      return Number.isFinite(num) ? num : 0;
    };

    const initialTick = await parseTick();
    await page.waitForTimeout(1_000);
    const laterTick = await parseTick();

    expect(laterTick).toBeGreaterThan(initialTick);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(externalRequests).toEqual([]);
  });
});
