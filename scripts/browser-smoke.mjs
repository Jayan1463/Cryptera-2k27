import { chromium, webkit, firefox } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import assert from 'node:assert/strict';
const browser = await { chrome: chromium, chromium, webkit, firefox }[
  process.argv[2] || 'chromium'
].launch(process.argv[2] === 'chrome' ? { channel: 'chrome' } : {});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(12000);
  await page.goto(process.env.URL || 'http://127.0.0.1:3000');
  await page.addScriptTag({
    path: 'node_modules/web-vitals/dist/web-vitals.iife.js',
  });
  await page.evaluate(() => {
    window.metrics = {};
    for (const fn of ['onINP', 'onCLS', 'onLCP'])
      window.webVitals[fn]((m) => (window.metrics[m.name] = m.value), {
        reportAllChanges: true,
      });
  });
  await page.waitForTimeout(2700);
  for (const [name, width, height] of [
    ['desktop', 1440, 900],
    ['mobile', 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    await page.screenshot({ path: '/tmp/' + name + '.png' });
    console.log(
      name,
      errors,
      await page.evaluate(() => [
        document.documentElement.dataset.quality,
        document.querySelector('canvas')?.width,
        window.metrics,
      ]),
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const btn = (name) => page.getByRole('button', { name, exact: true }).first();
  await btn('Academy Map').click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  await btn('Menu').click();
  await btn('Schedule').click();
  await page.getByRole('searchbox').fill('WebGL');
  await page.locator('dialog[open] .row').first().click();
  await page.locator('#grimoire-dialog-title').waitFor();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  if (await page.locator('dialog[open]').count())
    await page.keyboard.press('Escape');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  console.log(
    results.violations.map((v) => [
      v.id,
      v.nodes.length,
      v.nodes[0].target,
      v.nodes[0].failureSummary,
    ]),
  );
  console.log('vitals', await page.evaluate(() => window.metrics));
  if (process.env.URL === 'http://127.0.0.1:4279') {
    await btn('Register').click();
    await page.waitForTimeout(1300);
    const api = '/api/registration';
    assert.equal(
      (
        await page.request.post(new URL(api, page.url()).href, {
          data: { consent: true },
        })
      ).status(),
      400,
    );
    await page.locator('form input[type=checkbox]').last().check();
    await btn('Submit registration').click();
    assert((await page.locator('form [role=alert]').count()) > 0);
    for (const [key, value] of Object.entries({
      fullname: 'Testing Only',
      email: Date.now() + '@example.org',
      phone: '9000000000',
      college: 'Testing',
    }))
      await page.fill('#reg-' + key, value);
    await page.locator('form input[type=checkbox]').first().check();
    const response = page.waitForResponse((r) => r.url().endsWith(api));
    await btn('Submit registration').click();
    const r = await response;
    assert.equal(r.status(), 201);
    await page.getByText('Registration recorded', { exact: true }).waitFor();
    await btn('Register').click();
    await page.getByText('Download receipt').waitFor();
    assert.equal(
      (
        await page.request.post(r.url(), { data: r.request().postDataJSON() })
      ).status(),
      409,
    );
    console.log('registration validation, insert, receipt and duplicate OK');
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.locator('html.still').waitFor();
  assert.equal(await page.locator('.skipintro').count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
