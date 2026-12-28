import { expect, test } from '@playwright/test';

test('Phase 1: Oopsville 3D world, player movement, camera, and mobile controls', async ({
  page,
  isMobile,
}, testInfo) => {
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
  await expect(page.getByTestId('main-menu')).toBeVisible();

  await page.getByTestId('play-button').click();
  await expect(page.getByTestId('hud-location')).toBeVisible();

  const canvas = page.locator('[data-testid="game-viewport"] canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThan(200);
  expect(box!.height).toBeGreaterThan(200);

  // Wait for initial physics settle
  await page.waitForTimeout(500);

  const before = await page.evaluate(() => {
    const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { playerPos: { x: number; y: number; z: number }; perf: { fps: number; drawCalls: number } } } }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });

  if (isMobile) {
    await expect(page.getByTestId('mobile-controls')).toBeVisible();
    const stick = page.getByTestId('virtual-joystick');
    const sBox = await stick.boundingBox();
    expect(sBox).not.toBeNull();
    const cx = sBox!.x + sBox!.width / 2;
    const cy = sBox!.y + sBox!.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx, cy - 36, { steps: 6 });
    await page.waitForTimeout(600);
    await page.mouse.up();
  } else {
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    await expect
      .poll(
        async () =>
          page.evaluate((start) => {
            const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { playerPos: { x: number; z: number } } } }).__DGW_ENGINE__;
            const p = eng.buildSnapshot().playerPos;
            return Math.hypot(p.x - start.x, p.z - start.z);
          }, before.playerPos),
        { timeout: 4000 }
      )
      .toBeGreaterThan(1.2);
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');
  }

  // Toggle perf stats
  await page.keyboard.press('F3');
  await expect(page.getByTestId('perf-panel')).toBeVisible();

  const after = await page.evaluate(() => {
    const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { playerPos: { x: number; y: number; z: number }; perf: { fps: number; drawCalls: number; physicsMs: number } } } }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });

  const movedDist = Math.hypot(
    after.playerPos.x - before.playerPos.x,
    after.playerPos.z - before.playerPos.z
  );
  console.log(`[${testInfo.project.name}] movedDist=${movedDist.toFixed(2)}m, fps=${after.perf.fps}, draws=${after.perf.drawCalls}, physMs=${after.perf.physicsMs}`);

  expect(movedDist).toBeGreaterThan(1.0);
  expect(after.perf.drawCalls).toBeGreaterThan(0);
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
