import { chromium } from 'playwright';
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', console.error);
  const c = await p.context().newCDPSession(p);
  await c.send('Performance.enable');
  await p.addInitScript(() => {
    let gl = WebGL2RenderingContext.prototype;
    window.calls = 0;
    for (let k of [
      'drawElements',
      'drawArrays',
      'drawElementsInstanced',
      'drawArraysInstanced',
    ]) {
      let fn = gl[k];
      gl[k] = function (...args) {
        window.calls++;
        return fn.apply(this, args);
      };
    }
  });
  await p.goto('http://127.0.0.1:4381');
  await p.waitForFunction(() => window.calls > 100);
  await p.waitForTimeout(4000);
  const metrics = async () =>
    Object.fromEntries(
      (await c.send('Performance.getMetrics')).metrics.map((x) => [
        x.name,
        x.value,
      ]),
    );
  for (let rate of [1, 4]) {
    await c.send('Emulation.setCPUThrottlingRate', { rate });
    const a = await metrics();
    let sample = await p.evaluate(async () => {
      let gl = document.querySelector('canvas').getContext('webgl2'),
        start = performance.now(),
        frames = 0,
        draws = 0,
        last = calls;
      while (performance.now() - start < 4000) {
        await new Promise(requestAnimationFrame);
        if (calls > last) frames++;
        draws += calls - last;
        last = calls;
      }
      return {
        gpu: gl.getParameter(
          gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL,
        ),
        width: gl.drawingBufferWidth,
        tier: document.documentElement.dataset.quality,
        fps: (frames * 1000) / (performance.now() - start),
        calls: draws / frames,
      };
    });
    const z = await metrics();
    console.log(
      JSON.stringify({
        rate,
        ...sample,
        heapMB: z.JSHeapUsedSize / 1e6,
        mainBusy:
          (z.TaskDuration - a.TaskDuration) / (z.Timestamp - a.Timestamp),
      }),
    );
    if (rate === 1)
      await p.screenshot({ path: 'qa/refinement/' + process.argv[2] + '.jpg' });
  }
} finally {
  await b.close();
}
