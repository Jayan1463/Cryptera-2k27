import { test, expect, devices } from '@playwright/test';

test('Android phone tour keeps room controls reachable and loads compact artwork', async ({ browser }) => {
  const page = await browser.newPage({
    ...devices['Pixel 5'],
    reducedMotion: 'reduce',
    viewport: { width: 360, height: 740 },
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const art = new Set<string>();
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/\/(academy|vellum|invitation)\.(jpg|webp)$/.test(path)) art.add(path);
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { value: 4 });
  });
  try {
    await page.goto('/');
    await page.getByRole('button', { name: 'Break the seal' }).tap();
    await expect(page.locator('html')).toHaveAttribute('data-quality', 'Low');
    await expect(page.locator('.directions')).toHaveText('Scroll to travel', { timeout: 25000 });
    await page.locator('.wizard-welcome').tap();
    await expect(page.locator('.wizard-story')).toContainText('Cryptera 2K27');
    await page.locator('.wizard-menu .float-right').tap();
    for (let i = 0; i < 8; i++) {
      if (i) await page.getByRole('button', { name: 'Next room' }).tap();
      await page.locator('.inscription:not(.moving)').waitFor();
      for (const [width, height] of [[320, 568], [360, 740], [412, 915]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => document.fonts.ready);
        const blocked = await page.locator('.roam, .commands button, .deck button:visible').evaluateAll(nodes =>
          nodes.filter(node => {
            const r = node.getBoundingClientRect();
            const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || !node.contains(target);
          }).map(n => n.outerHTML.slice(0, 100)),
        );
        expect(blocked, 'Room ' + i + ' at ' + width).toEqual([]);
      }
    }
    expect([...art].sort()).toEqual(['/phone/academy.webp', '/phone/invitation.webp', '/phone/vellum.webp']);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
});
