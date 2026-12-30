import { webkit } from 'playwright';
import assert from 'node:assert/strict';

const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1512, height: 860 },
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(
    (process.env.BASE_URL || 'http://127.0.0.1:4173') + '/?autostart=1',
  );
  await page.locator('body[data-state=ready]').waitFor();
  const settled = page.locator('.inscription:not(.moving)');
  const check = async (name) => {
    await settled
      .locator('h1')
      .filter({ hasText: name })
      .waitFor({ timeout: 20000 });
    await page.waitForFunction(() => {
      const section = document.querySelector('.inscription');
      return (
        section &&
        getComputedStyle(section).opacity === '1' &&
        !/Skip travel|Lighting/.test(
          document.querySelector('.directions')?.textContent,
        )
      );
    });
    console.log('Reached', name);
    assert.deepEqual(errors, []);
  };
  await check('Cryptera');
  await page.mouse.move(860, 390);
  for (const name of ['Enchanted Library', 'Passes']) {
    await page.mouse.wheel(0, 132);
    await check(name);
    if (name === 'Passes' && process.env.QA_DIR)
      await page.screenshot({ path: process.env.QA_DIR + '/c7desk.jpg' });
  }
  const options = page.locator('.pass-options button');
  assert.equal(await options.count(), 3);
  const compare = async () => {
    const tickets = page.locator('#pass .ticket h3');
    await tickets.first().waitFor();
    assert.deepEqual(
      await tickets.allTextContents(),
      await options.locator('span').allTextContents(),
    );
    assert.equal(
      await page.locator('#main-content').evaluate((el) => el.offsetWidth),
      1512,
    );
    await tickets.first().evaluate((el) =>
      Promise.all(
        el
          .closest('main')
          .getAnimations({ subtree: true })
          .filter((a) => a.effect.getTiming().iterations === 1)
          .map((a) => a.finished),
      ),
    );
    if (process.env.QA_DIR)
      await page.screenshot({ path: process.env.QA_DIR + '/c7panel.jpg' });
    await page.locator('.backworld').click();
    await check('Passes');
  };
  // Hit the first parchment on the WebGL canvas at the desktop viewport.
  await page.mouse.click(660, 388);
  await compare();
  await options.last().click();
  await compare();
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByText('Pass', { exact: true })
    .click();
  await compare();
  for (const name of [
    'Duelling Arena',
    'Potions Laboratory',
    'Oracle Chamber',
    'Portrait Gallery',
    'Owl Post',
  ]) {
    await page.getByLabel('Next room').click();
    await check(name);
  }
  assert.ok(await page.getByLabel('Next room').isDisabled());
} finally {
  await browser.close();
}
