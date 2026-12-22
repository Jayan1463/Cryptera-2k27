import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const b = await chromium.launch({ channel: 'chrome' }),
  mode = process.argv[2] || 'final';
const dir = 'qa/branding/' + mode;
mkdirSync(dir, { recursive: true });
const errors = [];
const url = 'http://127.0.0.1:' + (process.env.PORT || 4381);
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  p.setDefaultTimeout(6000);
  const btn = (name) => p.getByRole('button', { name, exact: true }).first();
  const wait = (ms) => p.waitForTimeout(ms);
  const save = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await wait(180);
    await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 91 });
    const issues = await p.evaluate(() => {
      const visible = (n) =>
        n.offsetWidth && getComputedStyle(n).visibility !== 'hidden';
      const items = [
        ...document.querySelectorAll(
          '.sky button,.sky nav,.commands button,.inscription h1,.tomes button',
        ),
      ].filter(visible);
      return items
        .filter((n) => {
          const r = n.getBoundingClientRect();
          return (
            r.left < -1 ||
            r.right > innerWidth + 1 ||
            r.top < 0 ||
            r.bottom > innerHeight + 1
          );
        })
        .map((n) => n.outerHTML.slice(0, 100));
    });
    assert.deepEqual(issues, [], name);
  };
  await p.goto(url);
  await p.waitForFunction(
    () => document.documentElement.dataset.pose === 'idle',
  );
  await wait(2000);
  const metrics = await p.evaluate(() => {
    const requests = [
      ...performance.getEntriesByType('navigation'),
      ...performance.getEntriesByType('resource'),
    ];
    return {
      bytes: requests.reduce((a, r) => a + r.transferSize, 0),
      requests: requests.map((r) => [r.name, r.transferSize]),
      fonts: [...document.fonts].map((f) => [f.family, f.status]),
    };
  });
  writeFileSync(dir + '/transfer.json', JSON.stringify(metrics, null, 2));
  console.log(mode, metrics.bytes, metrics.fonts);
  await save('home1440');
  if (mode !== 'before') {
    for (const [width, height] of [
      [1920, 1080],
      [1366, 768],
      [1171, 720],
      [1024, 768],
      [768, 1024],
      [390, 844],
      [360, 800],
      [320, 568],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      await save('home' + width);
      const nav = await p.evaluate(() => [
        document.querySelector('.sky').offsetHeight,
        document.querySelector('.sky .brand').getBoundingClientRect().right,
        document.querySelector('.sky nav').getBoundingClientRect().left,
        document.querySelector('.sky .actions').getBoundingClientRect().left,
        document.querySelector('.sky nav').getBoundingClientRect().right,
      ]);
      console.log(width, nav);
      assert.equal(nav[0], width > 970 ? 66 : 56);
      assert(nav[1] < (nav[2] || nav[3]) && nav[4] < nav[3]);
    }
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      const esc = async () => {
        await p.keyboard.press('Escape');
        await wait(200);
      };
      const menu = async (label) => {
        if (width < 1171) await btn('Menu').click();
        await btn(label).click();
      };
      await btn('Menu').click();
      await save('menu' + width);
      await esc();
      for (const name of ['Schedule', 'Sponsors', 'Contact']) {
        await menu(name);
        await save(name + width);
        await esc();
      }
      await btn('Register').click();
      await p.locator('#reg-email').waitFor();
      await save('registration' + width);
      await p.locator('.backworld').click();
      for (let i = 1; i <= 6; i++) {
        await p.keyboard.press('ArrowDown');
        await p.waitForFunction(
          (i) =>
            document
              .querySelectorAll('.stops button')
              [i]?.hasAttribute('aria-current'),
          i,
        );
        await wait(360);
        await save(width + 'room' + i);
        if (i === 1) {
          await p.locator('.tomes button').first().click();
          await p.locator('#grimoire-dialog-title').waitFor();
          await save('event' + width);
          await esc();
        }
        await p.locator('.commands .begin').click();
        await p.locator('main[data-room]').waitFor();
        await save(width + 'panel' + i);
        await p.locator('.backworld').click();
      }
      await menu('Home');
      await wait(550);
      await btn('Experience settings').click();
      await btn('Open accessible programme').click();
      await p.locator('#hero-heading').waitFor();
      await wait(300);
      await save('programme' + width);
      await p.locator('footer').scrollIntoViewIfNeeded();
      await wait(280);
      await save('footer' + width);
      await p.locator('.backworld').click();
      await p.waitForFunction(
        () => document.documentElement.dataset.pose === 'idle',
      );
      await menu('Home');
      await wait(500);
    }
    assert.deepEqual(errors, []);
  }
} finally {
  await b.close();
}
