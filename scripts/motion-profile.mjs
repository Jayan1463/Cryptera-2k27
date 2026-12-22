import { chromium } from 'playwright';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const tag = process.argv[2],
  dir = 'qa/motion/' + tag;
const b = await chromium.launch({ channel: 'chrome' });
const report = {};
const bytes = (path, ext) =>
  readdirSync(path)
    .filter((f) => f.endsWith(ext))
    .map((f) => readFileSync(path + '/' + f));
const root = process.argv[3] || 'dist';
const js = bytes(root + '/assets', '.js');
report.js = js.reduce((n, f) => n + f.length, 0);
report.gz = js.reduce((n, f) => n + gzipSync(f).length, 0);
report.glb = bytes(root + '/world', '.glb').reduce((n, f) => n + f.length, 0);
try {
  for (const [quality, rate] of [
    ['Medium', 1],
    ['Low', 4],
  ]) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    const c = await p.context().newCDPSession(p);
    await c.send('Performance.enable');
    await c.send('Emulation.setCPUThrottlingRate', { rate });
    await p.addInitScript((q) => {
      localStorage.setItem('cit:quality', q);
      window.commits = 0;
      window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        supportsFiber: true,
        inject: () => 1,
        onCommitFiberRoot: () => window.commits++,
        onCommitFiberUnmount() {},
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.mixers = [];
      __THREE_DEVTOOLS__.addEventListener('observe', ({ detail: o }) => {
        if (o.isWebGLRenderer) window.renderer = o;
        if (o.clipAction) mixers.push(o);
      });
    }, quality);
    p.on('pageerror', console.error);
    await p.goto(process.argv[4] || 'http://127.0.0.1:4381');
    await p.waitForFunction(
      () => window.renderer && document.documentElement.dataset.pose === 'idle',
      null,
      { timeout: 10000 },
    );
    await p.waitForTimeout(3200);
    const metrics = async () =>
      Object.fromEntries(
        (await c.send('Performance.getMetrics')).metrics.map((x) => [
          x.name,
          x.value,
        ]),
      );
    await p.evaluate(() => {
      const gl = renderer.getContext(),
        ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      window.gpuTimes = [];
      if (!ext) return;
      const render = renderer.render.bind(renderer);
      let query,
        skip = 0;
      renderer.render = (...args) => {
        if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
          if (!gl.getParameter(ext.GPU_DISJOINT_EXT))
            gpuTimes.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
          gl.deleteQuery(query);
          query = null;
        }
        if (query || skip++ % 6) return render(...args);
        query = gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
        render(...args);
        gl.endQuery(ext.TIME_ELAPSED_EXT);
      };
    });
    const results = (report[quality] = await p.evaluate(() => {
      const gl = renderer.getContext();
      return {
        rate: document.documentElement.dataset.quality,
        transfer: [
          ...performance.getEntriesByType('navigation'),
          ...performance.getEntriesByType('resource'),
        ].reduce((n, x) => n + x.transferSize, 0),
        gpu: gl.getParameter(
          gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL,
        ),
        timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
        mixers: mixers.length,
        commits,
        ...renderer.info.memory,
      };
    }));
    for (const stage of ['idle', 'down', 'up']) {
      const a = await metrics();
      const data = await p.evaluate(async (stage) => {
        gpuTimes.length = 0;
        let times = [],
          draws = 0,
          triangles = 0,
          frames = 0,
          last = performance.now(),
          start = last,
          prev = renderer.info.render.frame,
          react = commits;
        if (stage !== 'idle')
          window.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: stage === 'down' ? 'ArrowDown' : 'ArrowUp',
            }),
          );
        while (last - start < 3350) {
          await new Promise(requestAnimationFrame);
          const now = performance.now(),
            r = renderer.info.render;
          if (prev === r.frame) continue;
          prev = r.frame;
          frames++;
          draws += r.calls;
          triangles += r.triangles;
          times.push(now - last);
          last = now;
        }
        times.sort((a, b) => a - b);
        gpuTimes.sort((a, b) => a - b);
        return {
          gpuSamples: gpuTimes.length,
          gpuMedianMs: gpuTimes[Math.floor(gpuTimes.length / 2)],
          fps: (1000 * frames) / (last - start),
          p95: times[Math.floor(frames * 0.95)],
          over25: times.filter((n) => n > 25).length,
          draws: draws / frames,
          triangles: triangles / frames,
          commits: commits - react,
          activeMixers: mixers.filter((m) => m.stats.actions.inUse > 0).length,
        };
      }, stage);
      const z = await metrics();
      results[stage] = {
        ...data,
        heap: z.JSHeapUsedSize,
        main: (z.TaskDuration - a.TaskDuration) / (z.Timestamp - a.Timestamp),
      };
      console.log(quality, stage, results[stage]);
    }
    await p.close();
    writeFileSync(dir + '.json', JSON.stringify(report, null, 2));
  }
} finally {
  await b.close();
}
