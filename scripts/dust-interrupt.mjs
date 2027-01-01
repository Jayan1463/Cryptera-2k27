import { webkit } from 'playwright';
import assert from 'node:assert/strict';

const b = await webkit.launch();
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
    await p.goto((process.env.BASE_URL || 'http://127.0.0.1:3000') + '/?autostart=1');
    await p.waitForFunction(
      () => document.documentElement.dataset.pose === 'idle',
    );
    await p.evaluate(() => {
      window.mage = mixer.getRoot();
      window.stream = mage.parent.getObjectByName('wizard-smoke');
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
            mage.parent.children.filter((o) => o.name === 'wizard-smoke').length === 1,
        ),
      );
    };
    await p.mouse.wheel(0, 8);
    await p.waitForTimeout(250);
    assert(await p.evaluate(() => !stream.visible));
    await p.keyboard.press('ArrowDown');
    if (quiet) {
      await p.locator('.deck span', { hasText: 'Enchanted Library' }).waitFor();
      await clear();
    } else {
      await p.waitForFunction(() => stream.visible);
      await p.waitForFunction(() => !mage.visible && !stream.visible);
      await btn('Skip travel').click();
      await clear();
      // Turn back first in the departure cloud, then in the corridor,
      // then after the cloud reappears in the destination.
      for (const phase of ['departure', 'corridor', 'arrival']) {
        await p.keyboard.press('ArrowDown');
        await p.waitForFunction(() => stream.visible);
        if (phase !== 'departure')
          await p.waitForFunction(() => !mage.visible && !stream.visible);
        if (phase === 'arrival')
          await p.waitForFunction(() => stream.visible && mage.visible);
        await p.keyboard.press('ArrowUp');
        await p.locator('.deck span', { hasText: 'Enchanted Library' }).waitFor();
        await clear();
      }
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
