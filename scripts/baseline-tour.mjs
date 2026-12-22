import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({
  build: { outDir: '/private/tmp/c7baseline' },
  preview: { host: '127.0.0.1', port: 4379, strictPort: true },
});
const b = await chromium.launch({ channel: 'chrome' });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: '/tmp/c7-record', size: { width: 960, height: 600 } },
  });
  await p.goto('http://127.0.0.1:4379');
  await p.waitForTimeout(3800);
  await p.mouse.wheel(0, 700);
  await p.waitForTimeout(5300);
  await p.getByRole('button', { name: 'Home', exact: true }).first().click();
  await p.waitForTimeout(6000);
  const video = p.video();
  await p.close();
  await video.saveAs('qa/refinement/before.webm');
} finally {
  await b.close();
  await server.close();
}
