import { expect, test } from '@playwright/test';

test('Phase 4 First Playable Milestone: Accept Mission 1 -> Pickup -> Load -> Drive -> Unload -> Deliver -> Result', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Full keyboard steering milestone runs on desktop; mobile layout verified in phases 1-3');
  test.setTimeout(180_000);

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

  // 1. Accept Mission 1
  await page.getByTestId('quick-accept-m1').click();
  await expect(page.getByTestId('hud-mission-title')).toContainText('The First Job');

  // Helper to walk player cleanly toward a world (tx, tz) using real WASD input
  const walkTo = async (
    tx: number,
    tz: number,
    stopDist = 1.2,
    untilPrompt?: string
  ) => {
    const promptEl = page.getByTestId('interaction-prompt');
    for (let step = 0; step < 140; step++) {
      if (
        untilPrompt &&
        (await promptEl.isVisible()) &&
        (await promptEl.textContent())?.includes(untilPrompt)
      ) {
        break;
      }
      const snap = await page.evaluate(() => {
        const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { playerPos: { x: number; z: number } } } }).__DGW_ENGINE__;
        return eng.buildSnapshot();
      });
      const dx = tx - snap.playerPos.x;
      const dz = tz - snap.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (!untilPrompt && dist <= stopDist) break;
      if (untilPrompt && dist <= 0.8) break;

      if (dist > 3.5) await page.keyboard.down('ShiftLeft');
      else await page.keyboard.up('ShiftLeft');

      if (dx > 0.45) await page.keyboard.down('KeyD');
      else await page.keyboard.up('KeyD');
      if (dx < -0.45) await page.keyboard.down('KeyA');
      else await page.keyboard.up('KeyA');
      if (dz > 0.45) await page.keyboard.down('KeyS');
      else await page.keyboard.up('KeyS');
      if (dz < -0.45) await page.keyboard.down('KeyW');
      else await page.keyboard.up('KeyW');

      await page.waitForTimeout(160);
    }
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('KeyW');
    await page.keyboard.up('KeyS');
    await page.keyboard.up('KeyA');
    await page.keyboard.up('KeyD');
  };

  // 2. Walk to pickup at HQ dock (-26, 30.5) & pick up package
  await walkTo(-26, 30.5, 1.3, 'Pick Up');
  await expect(page.getByTestId('interaction-prompt')).toContainText('Pick Up', { timeout: 5000 });
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('carried-package-hud')).toBeVisible({ timeout: 4000 });

  // 3. Walk to van rear (-20, 30.4) & load into cargo
  await walkTo(-20, 30.4, 1.8, 'Load into Van Cargo');
  await expect(page.getByTestId('interaction-prompt')).toContainText('Load into Van Cargo', { timeout: 5000 });
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);

  // 4. Walk to cab door (-22.2, 26.5) & enter van
  await walkTo(-22.2, 26.5, 1.6, 'Drive Oops Van');
  await expect(page.getByTestId('interaction-prompt')).toContainText('Drive Oops Van', { timeout: 5000 });
  await page.keyboard.press('KeyE');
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

  // 5. Drive van across Main Ave toward House #12 (-40, -24)
  for (let i = 0; i < 96; i++) {
    const snap = await page.evaluate(() => {
      const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { playerPos: { x: number; z: number }; mode: string } } }).__DGW_ENGINE__;
      return eng.buildSnapshot();
    });
    expect(snap.mode).toBe('driving');
    if (snap.playerPos.z <= -20.0) break;

    await page.keyboard.down('KeyW');
    if (snap.playerPos.x > -37.5 && snap.playerPos.z < 16) {
      await page.keyboard.down('KeyA');
      await page.keyboard.up('KeyD');
    } else if (snap.playerPos.x < -42.5) {
      await page.keyboard.down('KeyD');
      await page.keyboard.up('KeyA');
    } else {
      await page.keyboard.up('KeyA');
      await page.keyboard.up('KeyD');
    }
    await page.waitForTimeout(180);
  }
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyA');
  await page.keyboard.up('KeyD');

  // Brake & Exit van
  await page.keyboard.down('Space');
  await page.waitForTimeout(450);
  await page.keyboard.up('Space');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);

  // 6. Unload package from van rear (read exact van rear pos so test adapts to parked angle)
  const rear = await page.evaluate(() => {
    const eng = (window as unknown as { __DGW_ENGINE__: { cargoBay: { getRearTailgateWorldPos: () => { x: number; z: number } } } }).__DGW_ENGINE__;
    return eng.cargoBay.getRearTailgateWorldPos();
  });
  await walkTo(rear.x, rear.z, 1.8, 'Unload');
  await expect(page.getByTestId('interaction-prompt')).toContainText('Unload', { timeout: 5000 });
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('carried-package-hud')).toBeVisible({ timeout: 4000 });

  // 7. Step back and around the van, then deliver at House #12 (-40, -24)
  const sideX = rear.x > -40 ? rear.x - 3.6 : rear.x + 3.6;
  await walkTo(sideX, rear.z + 2.2, 1.2);
  await walkTo(sideX, -24, 1.4);
  await walkTo(-40, -24, 2.0, 'Deliver Package');
  await expect(page.getByTestId('interaction-prompt')).toContainText('Deliver Package', { timeout: 5000 });
  await page.keyboard.press('KeyE');

  // 8. Verify Results Screen & Reward
  await expect(page.getByTestId('result-screen')).toBeVisible({ timeout: 5000 });
  const rating = await page.getByTestId('result-rating').textContent();
  const moneyText = await page.getByTestId('result-money').textContent();
  console.log(`[Milestone] Mission 1 Completed! Rating=${rating}, Reward=${moneyText}`);

  expect(['S', 'A', 'B', 'C']).toContain(rating?.trim());
  await page.getByTestId('result-continue').click();
  await expect(page.getByTestId('hud-money')).not.toHaveText('$500');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
