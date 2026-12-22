import { chromium } from 'playwright';
import { strict as assert } from 'node:assert';
import fs from 'node:fs';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 800 },
    recordVideo: {
      dir: '/tmp/cryptera-captures',
      size: { width: 1092, height: 640 },
    },
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.env.URL || 'http://127.0.0.1:4173');
  await page.waitForSelector('canvas');
  await page.waitForTimeout(3600);
  for (const [i, name] of [
    'home',
    'library',
    'arena',
    'lab',
    'oracle',
    'portraits',
    'post',
  ].entries()) {
    if (i) await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(i ? 4250 : 1100);
    assert.equal(
      await page
        .locator('.stops button[aria-current]')
        .getAttribute('aria-label'),
      'Travel to ' +
        [
          'Great Hall',
          'Enchanted Library',
          'Duelling Arena',
          'Potions Laboratory',
          'Oracle Chamber',
          'Portrait Gallery',
          'Owl Post',
        ][i],
    );
    await page.screenshot({ path: 'qa/' + name + '.jpg', quality: 92 });
    console.log(name);
  }
  await ctx.close();
  const file = await page.video().path();
  fs.copyFileSync(file, 'qa/castle-tour.webm');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
