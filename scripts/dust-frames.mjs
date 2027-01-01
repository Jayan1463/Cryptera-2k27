import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const b = await chromium.launch({ channel: 'chrome' });
const dir = process.argv[2] || 'qa/motion/smoke';
mkdirSync(dir, { recursive: true });
try {
  for (const w of [1440, 390]) {
    const p = await b.newPage({
      viewport: { width: w, height: w === 390 ? 844 : 900 },
      isMobile: w === 390,
      hasTouch: w === 390,
    });
    const errors = [];
    p.on('pageerror', (e) => {
      console.log(e);
      errors.push(e);
    });
    p.on('console', (m) => {
      if (m.type() === 'error') {
        console.log(m.text());
        errors.push(m.text());
      }
    });
    await p.addInitScript((w) => {
      localStorage.setItem('cit:quality', w === 390 ? 'Low' : 'Medium');
      window.__THREE_DEVTOOLS__ = new EventTarget();
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: o }) => {
        if (o.clipAction) window.actor = o.getRoot();
        if (o.isWebGLRenderer) window.r = o;
      });
    }, w);
    await p.goto((process.env.BASE_URL || 'http://127.0.0.1:3000') + '/?autostart=1');
    await p.waitForFunction(
      () => document.documentElement.dataset.pose === 'idle',
      null,
      { timeout: 7000 },
    );
    await p.locator('.inscription:not(.moving)').waitFor();
    console.log(
      w,
      await p.evaluate(() => {
        window.stream = actor.parent.getObjectByName('wizard-smoke');
        stream.geometry.computeBoundingBox();
        return [
          stream.geometry.boundingBox,
          stream.geometry.attributes.position.count,
        ];
      }),
    );
    for (const key of ['ArrowDown', 'ArrowUp']) {
      await p.keyboard.press(key);
      await p.waitForFunction(() => stream.visible);
      const start = Date.now();
      for (const ms of [
        170, 290, 425, 555, 745, 1020, 1260, 1530, 1780, 1960, 2100, 2240, 2400,
        2670, 3160,
      ]) {
        await p.waitForTimeout(Math.max(0, start + ms - Date.now()));
        const state = await p.evaluate(() => [
          stream.material.uniforms.phase.value.toFixed(2),
          actor.visible,
          stream.visible,
          actor.position.z.toFixed(1),
        ]);
        console.log(w, key, ms, ...state);
        await p.screenshot({ path: dir + '/' + w + key + ms + '.jpg' });
      }
      await p.locator('.inscription:not(.moving)').waitFor();
      assert(await p.evaluate(() => actor.visible && !stream.visible));
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
