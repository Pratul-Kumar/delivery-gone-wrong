import { expect, test } from '@playwright/test';

test('Phase 3: Pick up package, carry, load into van cargo, unload, and throw', async ({
  page,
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
  await page.getByTestId('quick-accept-m1').click();
  await page.waitForTimeout(450);

  // Walk toward HQ pickup package at (-16, 18.5) from (-13.4, 16)
  const prompt = page.getByTestId('interaction-prompt');
  for (let i = 0; i < 10; i++) {
    if ((await prompt.isVisible()) && (await prompt.textContent())?.includes('Pick Up')) break;
    await page.keyboard.down('KeyS');
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(250);
    await page.keyboard.up('KeyS');
    await page.keyboard.up('KeyA');
  }

  await expect(prompt).toContainText('Pick Up', {
    timeout: 5000,
  });

  // Pick up package
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('carried-package-hud')).toBeVisible({ timeout: 4000 });

  // Walk toward rear of van (-10, 18.5)
  await page.keyboard.down('KeyD');
  await expect(prompt).toContainText('Load into Van Cargo', {
    timeout: 6000,
  });
  await page.keyboard.up('KeyD');

  // Load into cargo
  await page.keyboard.press('KeyE');
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { cargoCount: number } } }).__DGW_ENGINE__;
          return eng.buildSnapshot().cargoCount;
        }),
      { timeout: 3000 }
    )
    .toBe(1);

  const afterLoad = await page.evaluate(() => {
    const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { cargoCount: number; carriedPackage: unknown } } }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });
  expect(afterLoad.cargoCount).toBe(1);
  expect(afterLoad.carriedPackage).toBeNull();

  // Walk slightly closer to rear tailgate if needed until Unload prompt shows
  if (!(await prompt.textContent())?.includes('Unload')) {
    await page.keyboard.down('KeyD');
    await expect(prompt).toContainText('Unload', { timeout: 4000 });
    await page.keyboard.up('KeyD');
  }

  // Unload from van cargo
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('carried-package-hud')).toBeVisible({ timeout: 4000 });

  // Hold G and release to throw package
  await page.keyboard.down('KeyG');
  await page.waitForTimeout(550);
  await page.keyboard.up('KeyG');
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { carriedPackage: unknown } } }).__DGW_ENGINE__;
          return eng.buildSnapshot().carriedPackage;
        }),
      { timeout: 3000 }
    )
    .toBeNull();

  const afterThrow = await page.evaluate(() => {
    const eng = (window as unknown as { __DGW_ENGINE__: { buildSnapshot: () => { carriedPackage: unknown; perf: { fps: number; drawCalls: number } } } }).__DGW_ENGINE__;
    return eng.buildSnapshot();
  });
  expect(afterThrow.carriedPackage).toBeNull();
  console.log(`[${testInfo.project.name}] Phase 3 cargo+throw OK, draws=${afterThrow.perf.drawCalls}`);

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
});
