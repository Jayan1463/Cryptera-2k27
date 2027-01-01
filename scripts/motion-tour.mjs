import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome' });
const tag = process.argv[2];
try {
  await Promise.all(
    [1440, 390].map(async (w) => {
      const prefix = 'qa/motion/' + tag + w;
      const p = await b.newPage({
        viewport: { width: w, height: w === 390 ? 844 : 900 },
        hasTouch: w === 390,
        isMobile: w === 390,
        recordVideo: {
          dir: '/tmp/c7-motion',
          size: {
            width: w === 390 ? 390 : 1152,
            height: w === 390 ? 844 : 720,
          },
        },
      });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await p.addInitScript(() => {
        window.__THREE_DEVTOOLS__ = new EventTarget();
        window.rigs = [];
        __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: o }) => {
          if (o.clipAction) rigs.push(o);
        });
      });
      await p.goto((process.env.BASE_URL || 'http://127.0.0.1:3000') + '/?autostart=1');
      await p.waitForFunction(
        () => document.documentElement.dataset.pose === 'idle',
      );
      await p.locator('.inscription:not(.moving)').waitFor();
      await p.evaluate(() => {
        window.actor = rigs[0].getRoot();
        window.cloud = actor.parent.getObjectByName('wizard-smoke');
      });
      async function cross(key, i, delay) {
        const start = Date.now();
        await p.keyboard.press(key);
        await p.waitForFunction(() => cloud.visible && !actor.visible, null, {
          timeout: 2000,
        });
        await p.waitForFunction(() => !cloud.visible && !actor.visible);
        const time = await p.evaluate(() => rigs[0].time);
        await p.waitForTimeout(180);
        assert.equal(await p.evaluate(() => rigs[0].time), time);
        await p.waitForFunction(() => !cloud.visible && actor.visible, null, {
          timeout: 4000,
        });
        const pose = key === 'ArrowDown' ? 'idle' : i ? 'beckon' : 'wave';
        assert.equal(
          await p.evaluate(() => document.documentElement.dataset.pose),
          pose,
        );
        assert(
          await p.evaluate(
            () =>
              rigs.length === 1 &&
              actor.parent.children.filter((o) => o.name === 'wizard-smoke').length === 1 &&
              cloud === actor.parent.getObjectByName('wizard-smoke'),
          ),
        );
        console.log(w, key, i, pose, 'one plume, mixer paused and restored');
        await p.waitForTimeout(Math.max(280, delay - (Date.now() - start)));
      }
      for (let i = 0; i <= 6; i++) {
        if (i) {
          await cross('ArrowDown', i, 2850);
        }
        await p.screenshot({ path: prefix + '-' + i + '.jpg' });
      }
      for (let i = 5; i >= 0; i--) {
        await cross('ArrowUp', i, i === 1 || !i ? 3800 : 2950);
        if (i < 2) {
          await p.screenshot({
            path: prefix + (i ? '-beckon' : '-wave') + '.jpg',
          });
          await p.waitForTimeout(1900);
        }
      }
      assert.deepEqual(errors, []);
      const video = p.video();
      await p.close();
      await video.saveAs(prefix + '.webm');
    }),
  );
} finally {
  await b.close();
}
