import { expect, test } from '@playwright/test';

test('Phase 5: NPCs, traffic, horn reactions, and Web Audio unlock without errors', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Keyboard horn check runs on desktop; mobile controls verified in phases 1-3');
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('requestfailed', (req) =>
    failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? 'failed'})`)
  );

  await page.goto('/');
  await page.getByTestId('play-button').click();
  await page.getByTestId('accept-mission-m1').isVisible().catch(() => false);
  await page.getByTestId('quick-accept-m1').click();

  // Walk to van and enter
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(800);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);

  // Drive onto Main Ave and honk near pedestrians
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.keyboard.press('KeyH');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyW');

  const snap = await page.evaluate(() => {
    const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { mode: string; perf: { drawCalls: number; fps: number } } } }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });
  expect(snap.mode).toBe('driving');
  expect(snap.perf.drawCalls).toBeGreaterThan(0);

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
