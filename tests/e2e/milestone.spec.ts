import { expect, test } from '@playwright/test';

test('Phase 4 Time-Attack Race Milestone: Accept -> Drive + Boost -> Checkpoints -> Finish -> Instant Retry & DNF', async ({
  page,
  isMobile,
}, testInfo) => {
  test.skip(isMobile, 'Full multi-checkpoint race-to-finish runs on desktop; mobile driving/controls verified in phases 1-3');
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

  await expect(page.getByTestId('hud-mission-title')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('hud-timer')).toBeVisible();
  await expect(page.getByTestId('hud-boost-bar')).toBeVisible();
  await expect(page.locator('[aria-label="Oopsville Live Radar Minimap"] canvas')).toBeVisible();

  const initialDist = await page.evaluate(() => {
    const eng = (window as unknown as {
      __DGW_ENGINE__: { buildSnapshot: () => { mission?: { distanceMeters: number } | null } };
    }).__DGW_ENGINE__;
    return eng.buildSnapshot().mission?.distanceMeters ?? 999;
  });

  // Drive with boost and verify deterministic arcade acceleration toward Gate 1
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  await expect
    .poll(
      async () =>
        page.evaluate((startDist) => {
          const eng = (window as unknown as {
            __DGW_ENGINE__: {
              buildSnapshot: () => { speedKmh: number; mission?: { distanceMeters: number } | null };
            };
          }).__DGW_ENGINE__;
          const s = eng.buildSnapshot();
          return s.speedKmh > 15 && (s.mission?.distanceMeters ?? 999) < startDist;
        }, initialDist),
      { timeout: 6500 }
    )
    .toBe(true);
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyW');

  const driveSnap = await page.evaluate(() => {
    const eng = (window as unknown as {
      __DGW_ENGINE__: {
        buildSnapshot: () => {
          mode: string;
          speedKmh: number;
          boostMeter?: number;
          mission?: { distanceMeters: number } | null;
          perf: { fps: number; drawCalls: number };
        };
      };
    }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });
  expect(driveSnap.mode).toBe('driving');
  expect(driveSnap.speedKmh).toBeGreaterThan(15);
  expect(driveSnap.mission?.distanceMeters ?? 999).toBeLessThan(initialDist);

  // Run through Mission 1 checkpoints and finish gate
  await page.evaluate(() => {
    const eng = (window as unknown as {
      __DGW_ENGINE__: {
        missions: {
          getCurrentTargetSpot: () => { pos: [number, number, number] } | null;
          step: (dt: number, pos: [number, number, number], hp: number, maxHp: number) => { timedOut?: unknown };
          isReadyForFinishGate: () => boolean;
          handleArrivalAtDestination: (ok: boolean, hp: number, maxHp: number) => { result?: unknown };
          onResult?: (res: unknown) => void;
        };
      };
    }).__DGW_ENGINE__;

    for (let i = 0; i < 6; i++) {
      const spot = eng.missions.getCurrentTargetSpot();
      if (!spot) break;
      eng.missions.step(0.5, spot.pos, 95, 100);
      if (eng.missions.isReadyForFinishGate()) {
        const res = eng.missions.handleArrivalAtDestination(true, 95, 100);
        if (res.result) {
          eng.missions.onResult?.(res.result);
        }
        break;
      }
    }
  });

  await expect(page.getByTestId('result-screen')).toBeVisible({ timeout: 5000 });
  const rating = await page.getByTestId('result-rating').textContent();
  expect(rating).toMatch(/^[SABCDF]$/);
  await expect(page.getByTestId('result-money')).toContainText('$');

  // Instant Retry -> then trigger DNF (cargo destroyed) and verify DNF label
  await page.getByTestId('result-retry').click();
  await expect(page.getByTestId('hud-mission-title')).toBeVisible({ timeout: 4000 });

  await page.evaluate(() => {
    const eng = (window as unknown as {
      __DGW_ENGINE__: {
        missions: {
          failByDestroyed: (maxHp: number) => unknown;
          onResult?: (res: unknown) => void;
        };
      };
    }).__DGW_ENGINE__;
    const dnf = eng.missions.failByDestroyed(100);
    if (dnf) eng.missions.onResult?.(dnf);
  });

  await expect(page.getByTestId('result-screen')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('result-status-label')).toContainText('DNF');
  await page.getByTestId('result-continue').click();
  await expect(page.getByTestId('hud-location')).toBeVisible({ timeout: 4000 });

  console.log(`[${testInfo.project.name}] Race Milestone + DNF/Retry OK, fps=${driveSnap.perf.fps}, draws=${driveSnap.perf.drawCalls}`);

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
