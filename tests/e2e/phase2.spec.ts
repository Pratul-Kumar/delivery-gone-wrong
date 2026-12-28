import { expect, test } from '@playwright/test';

test('Phase 2: Enter van, drive with Rapier vehicle physics, and exit safely', async ({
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
  await page.getByTestId('play-button').click();
  await page.waitForTimeout(500);

  // Move player right toward the parked van at (-10, 16) from (-16, 14)
  if (isMobile) {
    // Walk close using engine check or joystick right
    const stick = page.getByTestId('virtual-joystick');
    const sBox = await stick.boundingBox();
    expect(sBox).not.toBeNull();
    const cx = sBox!.x + sBox!.width / 2;
    const cy = sBox!.y + sBox!.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 38, cy - 8, { steps: 6 });
    await page.waitForTimeout(900);
    await page.mouse.up();
  } else {
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(900);
    await page.keyboard.up('KeyD');
  }

  // Wait for prompt near van (or walk slightly closer if needed)
  await expect(page.getByTestId('interaction-prompt')).toBeVisible({ timeout: 5000 });

  // Enter van
  if (isMobile) {
    await page.getByTestId('touch-interact').dispatchEvent('pointerdown');
  } else {
    await page.keyboard.press('KeyE');
  }
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { mode: string } } }).__DGW_ENGINE__;
          return eng.buildSnapshot().mode;
        }),
      { timeout: 3000 }
    )
    .toBe('driving');

  const drivingStart = await page.evaluate(() => {
    const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { mode: string; playerPos: { x: number; y: number; z: number } } } }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });
  expect(drivingStart.mode).toBe('driving');

  // Drive forward and steer slightly
  if (isMobile) {
    await expect(page.getByTestId('mobile-steer-pad')).toBeVisible();
    const gasBtn = page.getByTestId('touch-gas');
    await gasBtn.dispatchEvent('pointerdown');
    await expect
      .poll(
        async () =>
          page.evaluate((start) => {
            const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { playerPos: { x: number; z: number } } } }).__DGW_ENGINE__;
            const p = eng.buildSnapshot().playerPos;
            return Math.hypot(p.x - start.x, p.z - start.z);
          }, drivingStart.playerPos),
        { timeout: 4500 }
      )
      .toBeGreaterThan(2.2);
    await gasBtn.dispatchEvent('pointerup');
  } else {
    await page.keyboard.down('KeyW');
    await expect
      .poll(
        async () =>
          page.evaluate((start) => {
            const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { playerPos: { x: number; z: number } } } }).__DGW_ENGINE__;
            const p = eng.buildSnapshot().playerPos;
            return Math.hypot(p.x - start.x, p.z - start.z);
          }, drivingStart.playerPos),
        { timeout: 6500 }
      )
      .toBeGreaterThan(2.2);
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(250);
    await page.keyboard.up('KeyA');
    await page.keyboard.up('KeyW');
  }

  const drivingEnd = await page.evaluate(() => {
    const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { mode: string; speedKmh: number; playerPos: { x: number; y: number; z: number }; perf: { fps: number; drawCalls: number; physicsMs: number } } } }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });

  const driveDist = Math.hypot(
    drivingEnd.playerPos.x - drivingStart.playerPos.x,
    drivingEnd.playerPos.z - drivingStart.playerPos.z
  );
  console.log(`[${testInfo.project.name}] driveDist=${driveDist.toFixed(2)}m, speed=${drivingEnd.speedKmh}km/h, fps=${drivingEnd.perf.fps}, draws=${drivingEnd.perf.drawCalls}`);

  expect(driveDist).toBeGreaterThan(2.0);
  expect(drivingEnd.speedKmh).toBeGreaterThanOrEqual(12);

  // Exit van
  if (isMobile) {
    await page.getByTestId('touch-exit-van').dispatchEvent('pointerdown');
  } else {
    await page.keyboard.press('KeyE');
  }
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { mode: string } } }).__DGW_ENGINE__;
          return eng.buildSnapshot().mode;
        }),
      { timeout: 3000 }
    )
    .toBe('walking');

  const afterExit = await page.evaluate(() => {
    const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { mode: string } } }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });
  expect(afterExit.mode).toBe('walking');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
