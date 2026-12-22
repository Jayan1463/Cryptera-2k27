import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const b = await chromium.launch({ channel: 'chrome' });
try {
  for (const quiet of [false, true]) {
    const p = await b.newPage({
      viewport: { width: 1366, height: 768 },
      reducedMotion: quiet ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    p.setDefaultTimeout(9000);
    await p.addInitScript(() => {
      localStorage.setItem('cit:quality', 'Ultra');
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: o }) => {
        if (o.clipAction) window.mixer = o;
        if (o.isWebGLRenderer) window.renderer = o;
      });
    });
    await p.goto('http://127.0.0.1:4381');
    await p.waitForFunction(
      () => document.documentElement.dataset.pose === 'idle',
    );
    await p.evaluate(() => {
      window.mage = mixer.getRoot();
      window.stream = mage.parent.children.find((o) => o.isPoints);
      window.buffer = stream.geometry.attributes.position.array;
    });
    const btn = (n) => p.getByRole('button', { name: n, exact: true }).first();
    const clear = async () => {
      await p.waitForFunction(
        () =>
          !stream.visible &&
          mage.visible &&
          !document.querySelector('.inscription.moving'),
      );
      assert(
        await p.evaluate(
          () =>
            buffer === stream.geometry.attributes.position.array &&
            mage.parent.children.filter((o) => o.isPoints).length === 1,
        ),
      );
    };
    await p.mouse.wheel(0, 8);
    await p.waitForTimeout(250);
    assert(await p.evaluate(() => !stream.visible));
    await btn('Events').click();
    await p.waitForFunction(() => stream.visible);
    if (quiet) {
      assert(
        await p.evaluate(
          () =>
            stream.geometry.drawRange.count === 640 &&
            mage.visible &&
            stream.material.uniforms.phase.value === 0,
        ),
      );
      await clear();
      console.log('Stationary shimmer cleared in reduced motion');
    } else {
      await p.waitForFunction(() => !mage.visible);
      assert(await p.evaluate(() => stream.geometry.drawRange.count === 8192));
      await p.screenshot({ path: 'qa/motion/ultra.jpg' });
      await btn('Skip travel').click();
      await clear();
      console.log('Ultra skip restored the guide');
      for (const [key, ms] of [
        ['ArrowDown', 240],
        ['ArrowUp', 850],
        ['ArrowDown', 2070],
        ['ArrowUp', 820],
      ]) {
        await p.keyboard.press(key);
        await p.waitForTimeout(ms);
        assert(await p.evaluate(() => stream.visible));
      }
      await btn('Home').click();
      await clear();
      assert.equal(
        await p.evaluate(() => document.documentElement.dataset.pose),
        'wave',
      );
      console.log(
        'Reversed during dissolve, transit and reveal. Same buffer on return Home.',
      );
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
