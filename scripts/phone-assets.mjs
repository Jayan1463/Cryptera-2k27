// Keep the source artwork intact. Regenerate these delivery assets after art updates.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

await mkdir('public/phone', { recursive: true });
for (const [source, width, quality] of [
  ['academy.jpg', 1376, 83],
  ['invitation.webp', 840, 83],
  // Keep in sync with the scaled border slices in index.css.
  ['vellum.webp', 960, 78],
]) {
  await sharp('public/' + source)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, effort: 4 })
    .toFile('public/phone/' + source.split('.')[0] + '.webp');
}
