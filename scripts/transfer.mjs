import { chromium, devices } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const port = Number(process.argv[2] || '4173');
const base = 'http://127.0.0.1:' + port;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
await mkdir('qa/transfer', { recursive: true });
try {
  for (const phone of [false, true]) {
    const mode = phone ? 'phone' : 'desktop';
    const page = await browser.newPage({
      ...(phone ? devices['Pixel 5'] : { viewport: { width: 1440, height: 900 } }),
      reducedMotion: 'reduce',
    });
    page.on('pageerror', console.error);
    const snapshots = {};
    const snapshot = async key => {
      await page.waitForLoadState('networkidle');
      const entries = await page.evaluate(() =>
        ['navigation', 'resource'].flatMap(type => performance.getEntriesByType(type))
          .filter(item => item.name.startsWith(location.origin + '/'))
          .map(item => [new URL(item.name).pathname, item.transferSize]));
      snapshots[key] = entries;
      console.log(mode, key, entries.filter(([, bytes]) => bytes).length, 'requests',
        (entries.reduce((sum, [, bytes]) => sum + bytes, 0) / 1e6).toFixed(3), 'MB cumulative');
    };
    for (const visit of ['first', 'repeat']) {
      await page.goto(base);
      await page.locator('.letter .paper').waitFor();
      await snapshot(visit + '-invite');
      await page.locator('.letter').click();
      await page.waitForFunction(() => document.documentElement.dataset.pose === 'idle');
      await page.waitForFunction(() => performance.getEntriesByType('resource')
        .some(entry => entry.name.includes('academy-theme-cut')));
      await snapshot(visit + '-hall');
      for (let i = 0; i < 8; i++) {
        await page.getByRole('button', { name: 'Next room' }).click();
        if (i === 6) await page.waitForFunction(() => performance.getEntriesByType('resource')
          .filter(e => e.name.includes('/portraits/')).length >= 3);
      }
      await page.waitForLoadState('networkidle');
      await snapshot(visit + '-tour');
    }
    await writeFile('qa/transfer/' + port + '-' + mode + '.json', JSON.stringify(snapshots, null, 2));
    await page.close();
  }
} finally {
  await browser.close();
}
