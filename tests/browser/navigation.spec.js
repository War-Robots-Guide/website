import { test, expect } from '@playwright/test';

test('a failed route download preserves navigation and offers a reload', async ({ page }) => {
  const hangarScript = '**/assets/HangarAnalyzerTab-*.js';
  await page.route(hangarScript, route => route.fulfill({ status: 404 }));
  await page.goto('/tiers');
  await expect(page.getByRole('heading', { name: 'Tier Lists', exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Hangar Analyzer', exact: true }).click();
  const error = page.getByRole('alert');
  await expect(error).toContainText('could not load', { timeout: 5_000 });
  await page.getByRole('link', { name: 'Tier Lists', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tier Lists', exact: true })).toBeVisible();

  await page.unroute(hangarScript);
  await page.getByRole('link', { name: 'Hangar Analyzer', exact: true }).click();
  await error.getByRole('button', { name: 'Reload page' }).click();
  await expect(page.getByRole('heading', { name: 'Hangar Analyzer', exact: true })).toBeVisible();
});

test('a modified navigation click opens the guide in a new tab', async ({ page, context }) => {
  await page.goto('/tiers');
  const newTab = context.waitForEvent('page', { timeout: 5_000 });
  await page.getByRole('link', { name: 'Weapon DPS', exact: true }).click({ modifiers: ['ControlOrMeta'] });

  const guide = await newTab;
  await expect(guide.getByRole('heading', { name: 'Weapon DPS', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/tiers\/?$/);
});
