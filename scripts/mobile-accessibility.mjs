import { webkit, chromium } from 'playwright';
import assert from 'node:assert/strict';

const engine = process.argv.includes('--chromium') ? chromium : webkit;
const browser = await engine.launch(
  engine === chromium ? { args: ['--enable-unsafe-swiftshader'] } : {},
);
const url = process.env.BASE_URL || 'http://127.0.0.1:3000';
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(12000);
  for (const [width, height] of [
    [320, 480],
    [393, 695],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(url);
    await page.locator('.programme-link').tap();
    await page.waitForFunction(() => document.activeElement.id === 'library');
    assert.equal(await page.locator('.journey3d').count(), 0);
    await page.locator('.backworld').tap();
    await page.locator('.inscription:not(.moving)').waitFor();
    const home = page.locator('.stops button').first();
    if (await home.isVisible()) await home.tap();
    else await page.locator('.sky .brand').tap();
    const directory = page.locator('.all-events');
    if (width < 768 || (width <= 970 && height <= 540)) {
      await directory.tap();
      const entries = page.locator('.event-link');
      const category = page.getByLabel('Event category');
      assert.equal(await entries.count(), 9);
      if (width === 393) {
        for (const type of ['technical', 'competition', 'workshop']) {
          await category.selectOption(type);
          assert.equal(await entries.count(), 3);
          for (let i = 0; i < 3; i++) {
            const entry = entries.nth(i);
            const title = (await entry.innerText()).split('\n')[0];
            await entry.tap();
            const heading = page.locator('#grimoire-dialog-title');
            await heading.waitFor();
            assert.equal(await heading.innerText(), title);
            await page
              .getByText('Proceed to Registration')
              .scrollIntoViewIfNeeded();
            await page
              .getByRole('button', { name: 'Back to previous view' })
              .tap();
            await heading.waitFor({ state: 'hidden' });
            assert.equal(await category.inputValue(), type);
          }
        }
        const search = page.getByRole('searchbox');
        await search.fill('Rust');
        assert.equal(await entries.count(), 1);
        await search.fill('no-match');
        await page.getByText('Clear filters').tap();
        assert.equal(await entries.count(), 9);
      }
      await page.locator('dialog[open] .float-right').tap();
    } else {
      assert.equal(await directory.count(), 0);
    }
    await page.locator('.commands button:last-child').tap();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Library/ })
      .first()
      .tap();
    await page.locator('.tomes button').first().tap();
    await page.getByRole('button', { name: 'Proceed to Registration' }).tap();
    await page.locator('main[data-room="register"] #reg-fullname').waitFor();
    assert.equal(await page.locator('#register input:checked').count(), 1);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (width === 393) {
      await page.locator('.mobilemenu').tap();
      await page.locator('.menu-link').filter({ hasText: 'Team' }).tap();
      await page.locator('main[data-room="owl-tower"] #tower-heading').waitFor();
    }
    await page.locator('.backworld').tap();
    console.log(engine.name(), width, height, 'passed');
  }
  assert.deepEqual(errors, []);
  // A new context prevents a cached module from bypassing the failed request.
  await page.close();
  const fallback = await browser.newPage();
  let blocked = false;
  await fallback.route('**/World-*.js', (route) => {
    blocked = true;
    return route.abort();
  });
  await fallback.route('**/World.tsx*', (route) => {
    blocked = true;
    return route.abort();
  });
  await fallback.goto(url + '/?autostart=1');
  await fallback.locator('body[data-webgl=fallback] #library').waitFor();
  assert(blocked, 'Expected a failed 3D module request');
  console.log('3D module failure recovered');
} finally {
  await browser.close();
}
