import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';

// Public files are copied verbatim by Vite. Version the images loaded on
// demand using their final bytes, including independently generated thumbnails.
export function getImageVersions(publicDir) {
  const versions = {};
  for (const file of readdirSync(publicDir, { recursive: true }).sort()) {
    const url = '/' + file.split(sep).join('/');
    if (!url.startsWith('/images/') && !url.startsWith('/backgrounds/') && url !== '/banner.webp') continue;
    if (!/\.(?:png|webp|svg|jpe?g)$/i.test(url)) continue;
    const bytes = readFileSync(join(publicDir, file));
    versions[url] = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  }
  return versions;
}
