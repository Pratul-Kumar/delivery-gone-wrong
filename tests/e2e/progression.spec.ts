import { expect, test } from '@playwright/test';

test('Phase 6: Garage upgrade purchase and IndexedDB persistence across page reload', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/');
  await page.getByTestId('play-button').click();
  await expect(page.getByTestId('hud-money')).toHaveText('$500');

  // Open Garage from HUD
  await page.getByTestId('open-garage-btn').click();
  await expect(page.getByTestId('garage-modal')).toBeVisible();
  await expect(page.getByTestId('garage-money')).toHaveText('$500');

  // Buy Courier Sprint Shoes ($200) -> $300 remaining
  await page.getByTestId('buy-upgrade-shoes').click();
  await expect(page.getByTestId('garage-money')).toHaveText('$300');
  await expect(page.getByTestId('buy-upgrade-shoes')).toBeDisabled();

  // Buy Bungee Package Straps ($300) -> $0 remaining, expensive upgrades disabled
  await page.getByTestId('buy-upgrade-straps').click();
  await expect(page.getByTestId('garage-money')).toHaveText('$0');
  await expect(page.getByTestId('buy-upgrade-engine')).toBeDisabled();

  // Wait briefly for IndexedDB write, then reload page
  await page.waitForTimeout(300);
  await page.reload();

  // Continue Career button should appear with $0 saved state
  await expect(page.getByTestId('continue-button')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('continue-button')).toContainText('$0');

  await page.getByTestId('continue-button').click();
  await expect(page.getByTestId('hud-money')).toHaveText('$0');

  // Re-open garage and verify purchased upgrades persisted
  await page.getByTestId('open-garage-btn').click();
  await expect(page.getByTestId('buy-upgrade-shoes')).toHaveText('MAXED');
  await expect(page.getByTestId('buy-upgrade-straps')).toHaveText('MAXED');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
