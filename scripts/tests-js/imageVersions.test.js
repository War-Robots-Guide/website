import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { getImageVersions } from '../imageVersions.js';

it('changes only the cache key for a file replaced under the same name', ({ onTestFinished }) => {
  const root = mkdtempSync(join(tmpdir(), 'image-versions-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const full = '/images/items/Robot A.webp';
  const thumb = '/images/thumbs/Robot A.webp';
  mkdirSync(join(root, 'images/items'), { recursive: true });
  mkdirSync(join(root, 'images/thumbs'));
  writeFileSync(join(root, full), 'original');
  writeFileSync(join(root, thumb), 'small-v1');
  const before = getImageVersions(root);
  expect(before[full]).toBeTruthy();
  expect(before[thumb]).toBeTruthy();

  writeFileSync(join(root, full), 'original');
  writeFileSync(join(root, thumb), 'small-v2');
  const after = getImageVersions(root);
  expect(after[full]).toBe(before[full]);
  expect(after[thumb]).not.toBe(before[thumb]);
});
