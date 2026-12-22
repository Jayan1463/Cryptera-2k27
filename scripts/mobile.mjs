import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [768, 1024],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    await p.goto(process.env.URL || 'http://127.0.0.1:3000');
    await p.addScriptTag({
      path: 'node_modules/web-vitals/dist/web-vitals.iife.js',
    });
    await p.evaluate(() => {
      window.metrics = {};
      for (const fn of ['onCLS', 'onLCP', 'onINP'])
        window.webVitals[fn]((m) => (window.metrics[m.name] = m.value), {
          reportAllChanges: true,
        });
    });
    await p.waitForTimeout(2200);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.getByRole('button', { name: 'Academy Map', exact: true }).tap();
    await p
      .getByRole('dialog')
      .getByRole('button', { name: /Library/ })
      .tap();
    await p.waitForTimeout(1200);
    console.log(
      width,
      await p.evaluate(() => [window.metrics, document.body.dataset.section]),
    );
    assert.equal(
      await p.locator('body').getAttribute('data-section'),
      'library',
    );
    await p.close();
  }
} finally {
  await browser.close();
}
