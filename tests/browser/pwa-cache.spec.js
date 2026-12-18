import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test.use({ serviceWorkers: 'allow' });

test('pilot skill filenames with commas resolve to the revisioned precache', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const sharedIcon = page.waitForResponse(response => {
    const path = decodeURIComponent(new URL(response.url()).pathname);
    return path.startsWith('/pilot-skills/') && path.includes(',');
  });
  await page.goto('/pilots/');
  expect((await sharedIcon).fromServiceWorker()).toBe(true);
});

test('a published background replaces the old cached image and remains available offline', async ({ page, context }) => {
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  const path = '/backgrounds/dps-bg.webp';
  const published = readFileSync(`dist${path}`);
  await page.evaluate(async path => {
    const cache = await caches.open('route-backgrounds-v1');
    const previous = await fetch('/backgrounds/home-bg.webp');
    await cache.put(path, new Response(await previous.blob()));
  }, path);

  const background = page.waitForResponse(response => new URL(response.url()).pathname === path);
  await page.goto('/weapons/');
  const response = await background;
  expect(response.fromServiceWorker()).toBe(true);
  expect((await response.body()).equals(published)).toBe(true);

  const url = response.url();
  await page.waitForFunction(async url => (await caches.match(url)) !== undefined, url);
  await context.setOffline(true);
  const offlineSize = await page.evaluate(async url => (await (await fetch(url)).blob()).size, url);
  expect(offlineSize).toBe(published.length);
});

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
