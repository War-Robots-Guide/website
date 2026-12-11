import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';

function countBrightTextPixels(screenshot) {
  const { data } = PNG.sync.read(screenshot);
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    // Titles and rationales use near-white text on the dark modal surface.
    if (data[i] >= 200 && data[i + 1] >= 200 && data[i + 2] >= 200) count++;
  }
  return count;
}

// CI test.yml runs without synced Google Drive images; serve a valid PNG when
// /images/items/* 404s so ShowcaseModal stays in split mode for layout checks.
const fallbackPng = (() => {
  const png = new PNG({ width: 32, height: 32 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 56;
    png.data[i + 1] = 189;
    png.data[i + 2] = 248;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
})();

async function serveFallbackArtworkWhenMissing(page) {
  await page.route('**/images/items/**', async (route) => {
    const response = await route.fetch();
    const contentType = response.headers()['content-type'] || '';
    if (!response.ok() || !contentType.startsWith('image/')) {
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: fallbackPng,
      });
      return;
    }
    await route.fulfill({ response });
  });
}

const categories = [
  'Robots', 'Titans', 'Drones', 'Motherships', 'Mothership Turrets',
  'Robot Weapons', 'Titan Weapons',
];

test('tier details contain keyboard focus and return it to the opening card', async ({ page }) => {
  await page.goto('/tiers');
  const trigger = page.getByRole('button', { name: /^View details for / }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('dialog');
  const close = dialog.getByRole('button', { name: 'Close modal' });
  await expect(close).toBeFocused({ timeout: 5_000 });
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(close).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

for (const category of categories) {
  test(`${category} detail text stays readable beside the showcase artwork`, async ({ page }, testInfo) => {
    // Avoid external font availability changing rendering or delaying the test.
    await page.route('https://fonts.googleapis.com/**', route => route.abort());
    await serveFallbackArtworkWhenMissing(page);
    await page.goto('/tiers');
    await page.getByRole('button', { name: category, exact: true }).click();
    await page.getByRole('button', { name: /^View details for / }).first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.modal-faded-bg')).toHaveCount(0);

    const media = dialog.locator('.showcase-media');
    const mediaImg = dialog.locator('.showcase-media-img');
    const header = dialog.locator('.showcase-header');
    const body = dialog.locator('.showcase-body');
    await expect(media).toBeVisible();
    await expect(mediaImg).toBeVisible();
    await dialog.locator('.showcase-modal').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));

    const mediaBox = await media.boundingBox();
    const headerBox = await header.boundingBox();
    const bodyBox = await body.boundingBox();
    if (testInfo.project.name === 'mobile') {
      expect(headerBox.y + headerBox.height).toBeLessThanOrEqual(mediaBox.y + 2);
      expect(mediaBox.y + mediaBox.height).toBeLessThanOrEqual(bodyBox.y + 2);
    } else {
      expect(mediaBox.x + mediaBox.width).toBeLessThanOrEqual(bodyBox.x + 2);
    }

    const textRegions = [
      ['title', dialog.getByRole('heading')],
      ['rationale', dialog.locator('.modal-body p').first()],
    ];

    for (const [name, region] of textRegions) {
      await test.step(`${name} retains its visible text contrast`, async () => {
        const actual = await region.screenshot({ animations: 'disabled' });
        const referenceStyle = await page.addStyleTag({
          content: '.showcase-media { visibility: hidden !important; }',
        });
        const reference = await region.screenshot({ animations: 'disabled' });
        await referenceStyle.evaluate(element => element.remove());

        const referencePixels = countBrightTextPixels(reference);
        const actualPixels = countBrightTextPixels(actual);
        expect(referencePixels, `${name} must contain visible light text`).toBeGreaterThan(20);
        if (actualPixels < referencePixels * 0.9) {
          await testInfo.attach(`${name}-actual`, { body: actual, contentType: 'image/png' });
          await testInfo.attach(`${name}-unobscured`, { body: reference, contentType: 'image/png' });
        }
        expect(actualPixels, `${name} is obscured by the showcase artwork`)
          .toBeGreaterThanOrEqual(referencePixels * 0.9);
      });
    }

    await dialog.getByRole('button', { name: 'Close modal' }).click();
    await expect(dialog).not.toBeVisible();
  });
}

test('Tall modals pin the showcase artwork while scrolling the detail pane on desktop', async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await serveFallbackArtworkWhenMissing(page);
  await page.setViewportSize({ width: 1280, height: 520 });

  for (const route of ['/builds', '/robots']) {
    await page.goto(route);
    await page.getByRole('button', { name: /^View details for / }).first().click();

    const dialog = page.getByRole('dialog');
    const modalContent = dialog.locator('.showcase-modal');
    const media = dialog.locator('.showcase-media');
    const body = dialog.locator('.showcase-body');
    const close = dialog.getByRole('button', { name: 'Close modal' });

    await expect(modalContent).toBeVisible();
    await expect(media).toBeVisible();
    await modalContent.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));

    const beforeMedia = await media.boundingBox();
    const scrolled = await body.evaluate(el => {
      el.scrollTop = el.scrollHeight;
      return el.scrollTop;
    });
    expect(scrolled).toBeGreaterThan(0);

    const modalBox = await modalContent.boundingBox();
    const afterMedia = await media.boundingBox();
    expect(Math.abs(afterMedia.y - beforeMedia.y)).toBeLessThanOrEqual(2);
    expect(afterMedia.y).toBeGreaterThanOrEqual(modalBox.y - 2);
    expect(afterMedia.y + afterMedia.height).toBeLessThanOrEqual(modalBox.y + modalBox.height + 2);
    await expect(close).toBeInViewport();

    await close.click();
    await expect(dialog).not.toBeVisible();
  }
});

test('Weapon DPS uses split showcase and Specializations collapses to single column', async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await serveFallbackArtworkWhenMissing(page);

  await page.goto('/weapons');
  await page.locator('.weapon-card:has(img.weapon-card-bg-img)').first().click();
  const weaponDialog = page.getByRole('dialog');
  await expect(weaponDialog.locator('.showcase-modal')).toHaveClass(/showcase-modal--split/);
  await expect(weaponDialog.locator('.showcase-media')).toBeVisible();
  await weaponDialog.getByRole('button', { name: 'Close modal' }).click();

  await page.goto('/specializations');
  await page.getByRole('button', { name: 'More Details', exact: true }).click();
  await page.getByRole('button', { name: /^View details for / }).first().click();
  const specDialog = page.getByRole('dialog');
  await expect(specDialog.locator('.showcase-modal')).toHaveClass(/showcase-modal--single/);
  await expect(specDialog.locator('.showcase-media')).toHaveCount(0);
  await specDialog.getByRole('button', { name: 'Close modal' }).click();
});
