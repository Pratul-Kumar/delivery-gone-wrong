import { expect, test } from '@playwright/test';

test('Phase 7: PWA manifest, service worker registration, and offline cached boot', async ({
  page,
  context,
  isMobile,
}) => {
  test.skip(isMobile, 'PWA offline check runs on desktop Chromium');
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();

  // Verify manifest & icon load cleanly
  const manifestRes = await page.request.get('/manifest.webmanifest');
  expect(manifestRes.status()).toBe(200);
  const manifestJson = (await manifestRes.json()) as { name: string };
  expect(manifestJson.name).toBe('Delivery Gone Wrong');

  const iconRes = await page.request.get('/icon.svg');
  expect(iconRes.status()).toBe(200);

  // Wait for service worker ready & active
  const swActive = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const reg = await navigator.serviceWorker.ready;
    return Boolean(reg.active);
  });
  expect(swActive).toBe(true);

  // Reload once so SW intercepts and caches bundle assets, then go offline
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible({ timeout: 8000 });
  await page.getByTestId('play-button').click();
  await expect(page.getByTestId('hud-location')).toBeVisible();

  await context.setOffline(false);
  expect(consoleErrors).toEqual([]);
});
