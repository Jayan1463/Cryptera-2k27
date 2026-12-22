import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch();
try {
  for (const fallback of [false, true]) {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 860 },
      recordVideo: fallback ? undefined : { dir: '/tmp/cryptera-recordings' },
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    if (fallback)
      await p.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (k, ...args) {
          return k.includes('webgl') ? null : original.call(this, k, ...args);
        };
      });
    await p.goto(process.env.URL || 'http://127.0.0.1:3000');
    const button = (name) =>
      p.getByRole('button', { name, exact: true }).first();
    await button('Skip intro').click();
    await button('Sound off').click();
    await button('Sound on').click();
    await button('Experience settings').click();
    await p.locator('dialog select').first().selectOption('Medium');
    await p.locator('dialog select').last().selectOption('3D');
    await p.keyboard.press('Escape');
    await button('Explore Events').click();
    await p.waitForSelector(
      '[data-testid=magical-webgl-canvas][data-webgl=' +
        (fallback ? 'fallback' : 'ready') +
        ']',
    );
    await p.waitForTimeout(3800);
    console.log(
      'fallback',
      fallback,
      errors,
      await p.locator('aside').allTextContents(),
    );
    await p.screenshot({ path: '/tmp/books' + fallback + '.png' });
    await p.locator('[data-tome] button').first().click();
    await button('Proceed to Registration').click();
    await p.waitForTimeout(1500);
    assert.equal(await p.locator('#register input:checked').count(), 1);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
} finally {
  await browser.close();
}
