import { expect, test } from '@playwright/test';

test('Phase 2: Drive van with fixed-step arcade physics, exit safely, and re-enter', async ({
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
  await page.waitForTimeout(400);

  const drivingStart = await page.evaluate(() => {
    const eng = (window as unknown as {
      __DGW_ENGINE__: {
        buildSnapshot: () => { mode: string; playerPos: { x: number; y: number; z: number } };
      };
    }).__DGW_ENGINE__;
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
            const eng = (window as unknown as {
              __DGW_ENGINE__: { buildSnapshot: () => { playerPos: { x: number; z: number } } };
            }).__DGW_ENGINE__;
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
            const eng = (window as unknown as {
              __DGW_ENGINE__: { buildSnapshot: () => { playerPos: { x: number; z: number } } };
            }).__DGW_ENGINE__;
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
    const eng = (window as unknown as {
      __DGW_ENGINE__: {
        buildSnapshot: () => {
          mode: string;
          speedKmh: number;
          playerPos: { x: number; y: number; z: number };
          perf: { fps: number; drawCalls: number; physicsMs: number };
        };
      };
    }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });

  const driveDist = Math.hypot(
    drivingEnd.playerPos.x - drivingStart.playerPos.x,
    drivingEnd.playerPos.z - drivingStart.playerPos.z
  );
  console.log(
    `[${testInfo.project.name}] driveDist=${driveDist.toFixed(2)}m, speed=${drivingEnd.speedKmh}km/h, fps=${drivingEnd.perf.fps}, draws=${drivingEnd.perf.drawCalls}`
  );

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
          const eng = (window as unknown as {
            __DGW_ENGINE__: { buildSnapshot: () => { mode: string } };
          }).__DGW_ENGINE__;
          return eng.buildSnapshot().mode;
        }),
      { timeout: 3000 }
    )
    .toBe('walking');

  // Re-enter van
  await expect(page.getByTestId('interaction-prompt')).toBeVisible({ timeout: 4000 });
  if (isMobile) {
    await page.getByTestId('touch-interact').dispatchEvent('pointerdown');
  } else {
    await page.keyboard.press('KeyE');
  }
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const eng = (window as unknown as {
            __DGW_ENGINE__: { buildSnapshot: () => { mode: string } };
          }).__DGW_ENGINE__;
          return eng.buildSnapshot().mode;
        }),
      { timeout: 3000 }
    )
    .toBe('driving');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
