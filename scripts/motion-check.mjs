import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('requestfailed', (r) => errors.push(r.url()));
    p.on('console', (m) => {
      if (['error', 'warning'].includes(m.type()))
        console.log(m.text().slice(0, 150));
    });
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.poses = [];
      window.extremes = [1, -1, 1, -1];
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: o }) => {
        if (o.clipAction) window.guide = o.getRoot();
        if (o.isWebGLRenderer) {
          const render = o.render.bind(o);
          o.render = (scene, cam) => {
            render(scene, cam);
            if (!window.guide) return;
            const pose = document.documentElement.dataset.pose;
            if (poses.at(-1) !== pose) poses.push(pose);
            const world = guide.position.clone();
            const projection = (y) =>
              world
                .clone()
                .setY(world.y + y * guide.scale.y)
                .project(cam);
            const centre = projection(1.08);
            window.hit = [
              (innerWidth * (centre.x + 1)) / 2,
              (innerHeight * (1 - centre.y)) / 2,
            ];
            extremes[0] = Math.min(extremes[0], centre.x);
            extremes[1] = Math.max(extremes[1], centre.x);
            extremes[2] = Math.min(extremes[2], projection(0).y);
            extremes[3] = Math.max(extremes[3], projection(2.28).y);
            if (
              (pose === 'wave' || pose === 'beckon') &&
              guide.getObjectByName('RightHand')
            ) {
              const hand = guide.getObjectByName('RightHand');
              const normal = world
                .clone()
                .set(1, 0, 0)
                .transformDirection(hand.matrixWorld);
              window[pose] = Math.max(
                window[pose] ?? -1,
                pose === 'wave' ? normal.z : normal.y,
              );
            }
          };
        }
      });
    });
    const wait = (ms) => p.waitForTimeout(ms),
      btn = (name) => p.getByRole('button', { name, exact: true }).first(),
      pose = (name) =>
        p.waitForFunction(
          (n) => document.documentElement.dataset.pose === n,
          name,
        );
    const stop = async (n) => {
      await p.waitForFunction(
        (i) =>
          document
            .querySelectorAll('.stops button')
            [i].hasAttribute('aria-current') &&
          !document.querySelector('.inscription.moving'),
        n,
      );
    };
    const shot = (name) => p.screenshot({ path: 'qa/motion/' + name + '.jpg' });
    const c = await p.context().newCDPSession(p);
    const swipe = async (dir) => {
      const emit = (type, y) =>
        c.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: 157, y }],
        });
      await emit('touchStart', 360);
      for (let i = 1; i <= 6; i++) await emit('touchMove', 360 - i * 24 * dir);
      await emit('touchEnd');
    };
    await p.goto('http://127.0.0.1:4381');
    await pose('idle');
    await wait(300);
    if (mobile) {
      await swipe(1);
      await stop(1);
      await swipe(-1);
      await pose('wave');
      await wait(1200);
      await shot('touch-home');
      console.log('Touch down and back OK');
    } else {
      const wheel = (n) => p.mouse.wheel(0, n);
      const slow = async (n) => {
        for (let i = 0; i < 5; i++) {
          await wheel(n * 13);
          await wait(45);
        }
      };
      await slow(1);
      await pose('fly');
      await wait(740);
      await shot('doorway');
      await stop(1);
      for (let i = 0; i < 6; i++) await wheel(600);
      await stop(2);
      const log = await p.evaluate(() => poses);
      console.log('Slow and fast down, release', log);
      assert(!log.includes('wave') && !log.includes('beckon'));
      await slow(-1);
      await pose('beckon');
      await wait(1240);
      await shot('call');
      await btn('Home').click();
      await pose('wave');
      await wait(1280);
      await shot('greet');
      const hands = await p.evaluate(() => [wave, beckon]);
      console.log('Peak palm alignment, forward and upward', hands);
      assert(hands.every((x) => x > 0.9));
      await p.evaluate(() => {
        window.poses = [document.documentElement.dataset.pose];
      });
      await wheel(600);
      await pose('fly');
      for (let n of [-600, 600, -600, 600]) {
        await wait(380);
        await wheel(n);
      }
      await stop(1);
      const changes = await p.evaluate(() => poses.slice(poses.indexOf('fly')));
      console.log('Rapid reversal', changes);
      assert(!changes.includes('beckon') && !changes.includes('wave'));
      await btn('Workshops').click();
      await pose('fly');
      await wait(720);
      const hit = await p.evaluate(() => window.hit);
      await p.mouse.click(...hit);
      await p.locator('.wizard-menu[open]').waitFor();
      await wait(300);
      const z = await p.evaluate(() => guide.position.z);
      await wait(420);
      assert.equal(await p.evaluate(() => guide.position.z), z);
      await p.keyboard.press('Escape');
      await wait(210);
      await btn('Events').click();
      await wait(420);
      await p.setViewportSize({ width: 768, height: 1024 });
      await wait(440);
      await shot('resize');
      await stop(1);
      await wait(300);
      await shot('tablet');
      console.log('Mesh click and pause, navigation retarget and resize OK');
    }
    const [log, extremes] = await p.evaluate(() => [poses, extremes]);
    console.log('Pose changes and projected limits', log, extremes);
    assert(extremes.every((n) => Math.abs(n) < 1));
    await p.close();
  }
  const still = await browser.newPage({ reducedMotion: 'reduce' });
  still.on('pageerror', (e) => errors.push(e.message));
  await still.goto('http://127.0.0.1:4381');
  await still.waitForFunction(
    () => document.documentElement.dataset.pose === 'idle',
  );
  for (const index of [1, 0]) {
    await still.keyboard.press(index ? 'ArrowDown' : 'ArrowUp');
    await still.waitForFunction(
      (i) =>
        document
          .querySelectorAll('.stops button')
          [i].hasAttribute('aria-current'),
      index,
    );
    await still.waitForTimeout(240);
    assert.equal(
      await still.evaluate(() => document.documentElement.dataset.pose),
      'idle',
    );
    assert.equal(await still.locator('.inscription.moving').count(), 0);
    await still.screenshot({ path: 'qa/motion/reduced-' + index + '.jpg' });
  }
  await still.close();
  console.log('Reduced motion to Events and Home OK');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
