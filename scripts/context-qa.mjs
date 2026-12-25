import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(8500);
  p.on('pageerror', console.error);
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()))
      console.log(m.text().slice(0, 200));
  });
  await p.goto('http://127.0.0.1:4381');
  await p.waitForFunction(
    () => document.documentElement.dataset.pose === 'idle',
  );
  const click = (name) =>
    p.getByRole('button', { name, exact: true }).first().click();
  const esc = async () => {
    await p.keyboard.press('Escape');
    await p.waitForTimeout(450);
  };
  await p.waitForTimeout(2100);
  await p.mouse.click(1156, 623);
  await p.locator('.wizard-menu[open]').waitFor();
  await p.mouse.click(3, 3);
  assert.equal(await p.locator('dialog[open]').count(), 0);
  console.log('wizard mesh and outside click OK');
  for (const quality of ['Low', 'High', 'Ultra', 'Auto']) {
    await click('Experience settings');
    await p.locator('dialog[open] select').first().selectOption(quality);
    await esc();
    await p.waitForTimeout(350);
    console.log(
      quality,
      await p
        .locator('canvas')
        .first()
        .evaluate((c) => c.width),
    );
  }
  await click('Schedule');
  await p.getByRole('searchbox').fill('WebGL');
  await p.locator('dialog[open] .row').first().click();
  await click('Proceed to Registration');
  for (const [key, value] of Object.entries({
    fullname: 'Test Guest',
    email: Date.now() + '@example.invalid',
    phone: '9000000000',
    college: 'QA College',
  }))
    await p.locator('#reg-' + key).fill(value);
  await p.locator('#register input[type=checkbox]').last().check();
  await click('Submit registration');
  await p.locator('#grimoire-dialog-title').waitFor();
  await esc();
  assert.equal(await p.getByRole('searchbox').inputValue(), 'WebGL');
  console.log('filtered schedule return OK');
  await esc();
  await click('Events');
  await p.locator('body[data-section=library] .inscription:not(.moving)').waitFor();
  await p.locator('.tomes button').first().focus();
  await p.waitForTimeout(4200);
  assert.equal(await p.evaluate(() => document.documentElement.dataset.pose), 'idle');
  console.log('Library guide remains idle');
} finally {
  await browser.close();
}
