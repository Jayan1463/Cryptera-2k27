import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const server = await preview({
  preview: { host: '127.0.0.1', port: 4396, strictPort: true },
});
const b = await chromium.launch({ channel: 'chrome' });
try {
  await Promise.all(
    [1440, 390].map(async (width) => {
      const page = await b.newPage({
        viewport: { width, height: width === 390 ? 844 : 900 },
        recordVideo: {
          dir: '/tmp/c7flight',
          size: {
            width: width === 390 ? 390 : 1152,
            height: width === 390 ? 844 : 720,
          },
        },
      });
      page.setDefaultTimeout(9000);
      const errors = [];
      page.on('pageerror', (e) => {
        console.error(e);
        errors.push(e.message);
      });
      await page.goto('http://127.0.0.1:4396');
      const pose = (name) =>
        page.waitForFunction(
          (n) => document.documentElement.dataset.pose === n,
          name,
        );
      await pose('idle');
      await page.waitForTimeout(1650);
      for (const [i, key] of [
        'ArrowDown',
        'ArrowDown',
        'ArrowUp',
        'ArrowUp',
      ].entries()) {
        await page.keyboard.press(key);
        await pose('fly');
        if (i === 0) {
          const start = Date.now();
          for (let j = 0; j < 6; j++) {
            await page.waitForTimeout(
              Math.max(0, start + 300 * j - Date.now()),
            );
            await page.screenshot({
              path: '/tmp/fly' + width + '-' + j + '.jpg',
            });
          }
        }
        await pose(i === 3 ? 'wave' : i === 2 ? 'beckon' : 'idle');
        console.log(width, i, 'arrived');
        await page.waitForTimeout(i < 2 ? 490 : 2300);
      }
      assert.deepEqual(errors, []);
      const video = page.video();
      await page.close();
      await video.saveAs('qa/refinement/flight-' + width + '.webm');
    }),
  );
} finally {
  await b.close();
  await server.close();
}
