import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('controlled navigations load the published page and retain an offline fallback', async ({ page, context }) => {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  const online = await page.goto('/weapons/');
  await expect(page.getByRole('heading', { name: 'Weapon DPS', exact: true })).toBeVisible();
  expect(await online.text()).toContain('<meta property="og:title" content="WarRobotsGuide | Weapon DPS"');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Weapon DPS', exact: true })).toBeVisible();
});
