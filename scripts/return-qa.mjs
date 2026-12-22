import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch({ channel: 'chrome' });
try {
  let p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(8000);
  const tap = (name) =>
    p.getByRole('button', { name, exact: true }).first().tap();
  await p.clock.setFixedTime(new Date('2027-02-19T08:14:58+05:30'));
  await p.goto('http://127.0.0.1:4381');
  await p.getByRole('timer').waitFor();
  assert((await p.getByRole('timer').innerText()).includes('02s'));
  await p.clock.setFixedTime(new Date('2027-02-19T08:15:00+05:30'));
  await p.getByText('The symposium has begun').waitFor();
  console.log('IST boundary OK');
  await p.close();
  p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(8000);
  await p.goto('http://127.0.0.1:4381');
  await p.waitForFunction(
    () => document.documentElement.dataset.pose === 'idle',
  );
  await p.waitForTimeout(2000);
  await p.touchscreen.tap(245, 335);
  await p.locator('.wizard-menu[open]').waitFor();
  await tap('Close');
  console.log('wizard touch OK');
  await tap('Explore events');
  await p.waitForTimeout(2800);
  await tap('Browse all books');
  await tap('Aether');
  await p.locator('main').evaluate((e) => (e.scrollTop = 155));
  await p.waitForTimeout(400);
  await p.locator('#library [data-tome] > button').first().tap();
  const top = () => p.locator('main').evaluate((e) => e.scrollTop);
  const saved = await top();
  assert(saved > 0);
  await tap('Proceed to Registration');
  for (const [key, value] of Object.entries({
    fullname: 'Test Participant',
    email: Date.now() + '@example.invalid',
    phone: '9000000000',
    college: 'Test College',
  }))
    await p.locator('#reg-' + key).fill(value);
  await p.locator('#register input[type=checkbox]').last().check();
  await tap('Submit registration');
  await p.locator('#grimoire-dialog-title').waitFor();
  await p.waitForTimeout(550);
  assert.equal(await top(), saved);
  assert.equal(
    await p.locator('#library [aria-pressed=true]').first().innerText(),
    'Aether',
  );
  console.log('Restored filter, event and panel scroll', saved);
} finally {
  await b.close();
}
