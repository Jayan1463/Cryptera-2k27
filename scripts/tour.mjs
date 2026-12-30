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
  await page.getByText('Skip intro').click();
  await page.waitForSelector('canvas');
  const steps = [
    ['home', 'Great Hall', 'Home'],
    ['library', 'Enchanted Library', 'Events'],
    ['pass', 'Passes', 'Pass'],
    ['lab', 'Workshop', 'Workshop'],
    ['team', 'Team', 'Team'],
    ['sponsors', 'Sponsors', 'Sponsors'],
    ['contacts', 'Contacts', 'Contacts'],
    ['developers', 'Developers', 'Developers'],
    ['register', 'Registration', 'Register'],
  ];
  for (const [i, [name, room, link]] of steps.entries()) {
    if (i) await page.keyboard.press('ArrowDown');
    await page.waitForFunction(title =>
      document.querySelector('.deck span')?.textContent === title &&
      document.querySelector('.inscription:not(.moving)') &&
      !/Lighting|Skip travel/.test(document.querySelector('.directions')?.textContent),
      room,
    );
    assert.equal(
      await page.locator('.stops button[aria-current]').getAttribute('aria-label'),
      'Travel to ' + room,
    );
    assert.equal((await page.locator('.sky button[aria-current]').innerText()).trim(), link);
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
