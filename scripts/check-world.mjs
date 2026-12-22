import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
});
const url = process.env.URL || 'http://127.0.0.1:4173';
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  const click = (name) =>
    p.getByRole('button', { name, exact: true }).first().click();
  const wait = () =>
    p.waitForFunction(
      () =>
        document.querySelector('.directions')?.textContent ===
        'Scroll to travel',
    );
  await p.goto(url);
  await wait();
  await p.waitForTimeout(1000);
  const frames = await p.evaluate(async () => {
    let n = 0;
    const start = performance.now();
    while (performance.now() - start < 2200) {
      await new Promise(requestAnimationFrame);
      n++;
    }
    return [
      n,
      ((n * 1000) / (performance.now() - start)).toFixed(1),
      document.querySelector('canvas').width,
    ];
  });
  console.log('Home RAF samples, fps, drawing width', frames);
  await click('Look around');
  await p.keyboard.down('w');
  await p.waitForTimeout(690);
  await p.keyboard.up('w');
  await p.keyboard.press('Escape');
  await p.mouse.move(750, 410);
  await p.mouse.wheel(0, 750);
  await p.getByRole('heading', { name: 'Enchanted Library' }).waitFor();
  await p.locator('.speech').waitFor();
  console.log('dwell', await p.locator('.speech').textContent());
  await p.mouse.move(825, 390);
  await p.waitForTimeout(350);
  console.log('ray', await p.locator('.directions').innerText());
  await p.mouse.click(825, 390);
  await p.locator('#grimoire-dialog-title').waitFor();
  console.log(
    'picked',
    await p.locator('#grimoire-dialog-title').textContent(),
  );
  await click('Proceed to Registration');
  await p.waitForTimeout(900);
  assert.equal(await p.locator('#register input:checked').count(), 1);
  assert(
    await p
      .locator('#register')
      .evaluate((r) => r.getBoundingClientRect().top < 150),
  );
  await p.locator('.backworld').click();
  await p.locator('canvas').waitFor();
  await click('Home');
  await p.waitForTimeout(3800);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: 'qa/phone-home.jpg', quality: 90 });
  assert.deepEqual(errors, []);
  console.log('Selection, registration and re-entry OK');
  const alt = await browser.newPage();
  await alt.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (k, ...args) {
      return k.includes('webgl') ? null : original.call(this, k, ...args);
    };
  });
  await alt.goto(url);
  await alt.waitForSelector('body[data-webgl=fallback] #great-hall', {
    timeout: 7000,
  });
  await alt
    .getByRole('button', { name: 'Register', exact: true })
    .first()
    .click();
  await alt.waitForTimeout(1500);
  assert(
    await alt
      .locator('#register')
      .evaluate((r) => r.getBoundingClientRect().top < 150),
  );
  console.log('WebGL failure recovered');
} finally {
  await browser.close();
}
