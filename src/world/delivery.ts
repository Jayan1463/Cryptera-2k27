// The letter is at most 610 CSS pixels wide. Keep the larger artwork for
// dense desktop displays and use the same URL for the WebGL envelope.
export const paperPath = matchMedia('(width > 970px) and (min-resolution: 1.4dppx)').matches
  ? '/' : '/phone/';

export const models = [
  'door',
  'candle',
  'statue',
  'wizard',
  'books',
  'shelf',
  'desk',
];
const connection = (navigator as Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
}).connection;
const compact = matchMedia('(max-width: 970px)').matches ||
  connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '');
// Pin the asset family on entry so rotation cannot redownload the scene.
const worldPath = compact ? '/phone/world/' : '/world/';
export const modelUrls = models.map((name) => worldPath + name + '.glb');
export const textures = ['stone-diff', 'stone-nor_gl', 'floor-diff', 'floor-nor_gl']
  .map((n) => worldPath + n + '.webp')
  .concat(paperPath + 'vellum.webp', '/binding.webp', paperPath + 'invitation.webp');

// Start the largest models alongside the World chunk. Match FileLoader's
// same-origin credentials so the browser can reuse each response.
export function prepareCastle() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2');
  if (!gl) return false;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  for (const href of modelUrls) {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'fetch';
    link.crossOrigin = 'anonymous';
    link.href = href;
    document.head.appendChild(link);
  }
  return true;
}
