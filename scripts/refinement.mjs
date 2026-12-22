import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch({ channel: 'chrome' });
const dir = process.env.QA_DIR || 'qa/refinement/';
try {
  for (const width of process.argv[2]
    ? [Number(process.argv[2])]
    : [1440, 390]) {
    const mobile = width === 390;
    const p = await b.newPage({
      recordVideo: { dir: '/tmp/c7-record', size: { width: 960, height: 600 } },
      viewport: { width, height: mobile ? 844 : 900 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.setDefaultTimeout(7500);
    p.on('pageerror', (e) => console.log('error', e.message));
    p.on('console', (m) => {
      if (['warning', 'error'].includes(m.type()))
        console.log(m.text().slice(0, 180));
    });
    p.on('requestfailed', (r) => console.log('failed', r.url()));
    const tap = async (l) => (mobile ? l.tap() : l.click()),
      btn = (name) => p.getByRole('button', { name, exact: true }).first(),
      click = (name) => tap(btn(name)),
      wait = (n) => p.waitForTimeout(n),
      shot = (name) => p.screenshot({ path: dir + name + '.jpg' }),
      esc = async () => {
        await p.keyboard.press('Escape');
        await wait(350);
      };
    const pose = (name) =>
      p.waitForFunction(
        (n) => document.documentElement.dataset.pose === n,
        name,
      );
    const nav = async (name) => {
      if (mobile) await click('Menu');
      await click(name);
    };
    await p.goto('http://127.0.0.1:4381');
    await pose('idle');
    await wait(1700);
    for (let [w, h] of mobile
      ? [
          [360, 800],
          [390, 844],
        ]
      : [
          [1920, 1080],
          [1366, 768],
          [768, 1024],
          [1440, 900],
        ]) {
      await p.setViewportSize({ width: w, height: h });
      await wait(550);
      await shot('home' + w);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      console.log('viewport', w, h);
    }
    const timer = p.locator('[role=timer]:visible');
    const start = await timer.innerText();
    await wait(1100);
    assert.notEqual(start, await timer.innerText());
    assert.equal(
      (await p.request.get('http://127.0.0.1:4381/hood.png')).status(),
      200,
    );
    await click('Academy Map');
    for (let j = 0; j < 6; j++) {
      const marker = p.locator('.campus button').nth(j);
      await tap(marker);
      assert.equal(await marker.getAttribute('aria-pressed'), 'true');
    }
    await shot('map' + width);
    await esc();
    for (let name of ['Contact', 'Sponsors', 'Schedule']) {
      await nav(name);
      await p.locator('dialog[open]').waitFor();
      await wait(350);
      console.log(
        name,
        await p.locator('dialog[open] h2').first().textContent(),
      );
      if (name === 'Sponsors') await shot('patrons' + width);
      await esc();
    }
    await click('Sound off');
    await click('Experience settings');
    await p.locator('[aria-label=music]').fill('42');
    await esc();
    await click('Sound on');
    await nav('Team & Announcements');
    for (let j = 0; j < 3; j++) {
      const card = p.locator('.tomes button').nth(j);
      await tap(card);
      await wait(410);
      if (!j) await shot('portrait' + width);
      if (!j) await click('Close portrait');
      else if (j === 1) await esc();
      else await p.mouse.click(2, 2);
      await wait(320);
      assert.equal(await p.locator('dialog[open]').count(), 0);
      if (!mobile)
        assert(await card.evaluate((e) => e === document.activeElement));
    }
    console.log('portraits', width);
    await nav('Workshops');
    await wait(3500);
    await pose('idle');
    if (!mobile) {
      await p.mouse.wheel(0, -550);
      await pose('fly');
      await pose('beckon');
      await wait(1000);
      await shot('beckon');
      await wait(2400);
      await p.mouse.wheel(0, -550);
      await pose('fly');
      await pose('beckon');
      await wait(600);
      await nav('Home');
      await pose('wave');
      await wait(1200);
      await shot('greeting');
      await p.mouse.wheel(0, 600);
      await pose('fly');
      await shot('flight');
      await pose('idle');
      await wait(950);
      for (let [name, state] of [
        ['Dance', 'dance'],
        ['Laugh', 'laugh'],
        ['Wave', 'wave'],
        ['Cast a Spell', 'cast'],
      ]) {
        await click('Wizard menu');
        await click('Interact with Wizard');
        await click(name);
        await pose(state);
        await wait(1000);
        await shot(state);
        await pose('idle');
        console.log(state);
      }
    } else await nav('Events');
    await wait(2600);
    await click('Wizard menu');
    await click('Register Now');
    await p.locator('#reg-fullname').waitFor();
    await tap(p.locator('.backworld'));
    const card = p.locator('.tomes button').first();
    await tap(card);
    const title = await p.locator('#grimoire-dialog-title').innerText();
    await click('Proceed to Registration');
    await wait(600);
    const consent = p.locator('#register input[type=checkbox]').last();
    await tap(consent);
    await click('Submit registration');
    await p
      .getByText(/Please enter your full name/)
      .first()
      .waitFor();
    const email = Date.now() + '@example.invalid';
    for (let [key, value] of Object.entries({
      fullname: 'QA Participant',
      email,
      college: 'Test College',
      phone: '9000000000',
      team: 'Test Team',
    })) {
      const field = p.locator('#reg-' + key);
      await tap(field);
      await field.pressSequentially(value);
      assert.equal(await field.inputValue(), value);
      await p.keyboard.press('Tab');
    }
    await p.locator('#reg-year').selectOption('2nd Year');
    await shot('form' + width);
    const post = () =>
      p.waitForResponse(
        (r) =>
          r.url().endsWith('/api/registration') &&
          r.request().method() === 'POST',
      );
    const submitted = post();
    await click('Submit registration');
    assert.equal((await submitted).status(), 201);
    assert.equal(await p.locator('#grimoire-dialog-title').innerText(), title);
    await esc();
    await click('Register');
    await wait(650);
    for (let [key, value] of Object.entries({
      fullname: 'QA Participant',
      email,
      college: 'Test College',
      phone: '9000000000',
    }))
      await p.locator('#reg-' + key).fill(value);
    await tap(consent);
    await shot('retry' + width);
    assert(await consent.isChecked());
    const [duplicate] = await Promise.all([
      post(),
      click('Submit registration'),
    ]);
    assert.equal(duplicate.status(), 409);
    assert.equal(await p.locator('#reg-email').inputValue(), email);
    console.log('registration OK', width);
    const video = p.video();
    await p.close();
    await video.saveAs(dir + 'tour' + width + '.webm');
  }
} finally {
  await b.close();
}
