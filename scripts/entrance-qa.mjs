import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
const engine = process.argv[2] === 'webkit' ? webkit : chromium;
const browser = await engine.launch(
  engine === chromium ? { args: ['--enable-unsafe-swiftshader'] } : {},
);
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 700 },
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 180));
  });
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:4173');
  // Let the scene mount behind the modal. Immediate skips can hide a stalled frame loop.
  await page.waitForFunction(
    () =>
      document
        .querySelector('.directions')
        ?.textContent.includes('Skip travel'),
    null,
    { timeout: 15000 },
  );
  await page.locator('.letter .paper').waitFor();
  assert.equal(
    await page
      .locator('#summon-title')
      .evaluate((el) => getComputedStyle(el).clipPath),
    'none',
  );
  if (process.argv.includes('--skip'))
    await page.getByText('Skip intro').click();
  else await page.locator('.letter').click();
  await page.locator('body[data-state=ready]').waitFor();
  try {
    await page.waitForFunction(
      () =>
        document
          .querySelector('.directions')
          ?.textContent.includes('Scroll to travel'),
      null,
      { timeout: 12000 },
    );
    await page.waitForFunction(
      () =>
        getComputedStyle(document.querySelector('.inscription')).opacity ===
        '1',
      null,
      { timeout: 5000 },
    );
  } finally {
    console.log(
      engine.name(),
      await page.locator('.directions').textContent(),
      errors,
    );
    await page.screenshot({ path: '/tmp/entrance-' + engine.name() + '.jpg' });
  }
  await page.getByRole('button', { name: 'Next room' }).click();
  await page.locator('.deck span', { hasText: 'Enchanted Library' }).waitFor();
  await page.locator('.inscription:not(.moving)').waitFor({ timeout: 20000 });
  console.log(engine.name(), 'Library reached');
  await page.reload();
  await page
    .locator('dialog.summons[open] .letter')
    .waitFor({ timeout: 10000 });
  await page.getByText('The academy remembers you.').waitFor();
  await page.locator('.letter .paper').waitFor();
  assert.equal(
    await page
      .locator('#summon-title')
      .evaluate((el) => getComputedStyle(el).clipPath),
    'none',
  );
  if (process.argv.includes('--skip')) await page.locator('.letter').click();
  else await page.getByText('Skip intro').click();
  await page
    .locator('body[data-state=ready] .directions', {
      hasText: 'Scroll to travel',
    })
    .waitFor({ timeout: 20000 });
  console.log(engine.name(), 'Invitation and Great Hall restored after reload');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
