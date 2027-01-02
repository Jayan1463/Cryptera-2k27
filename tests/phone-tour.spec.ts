import { mockRegistration } from './registrationFixture';
import { test, expect, devices } from '@playwright/test';

test('Android phone tour keeps room controls reachable and loads compact artwork', async ({ browser }) => {
  const page = await browser.newPage({
    ...devices['Pixel 5'],
    reducedMotion: 'reduce',
    viewport: { width: 360, height: 740 },
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const world = new Set<string>();
  const art = new Set<string>();
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/world/') && /\.(glb|webp)$/.test(path)) world.add(path);
    if (/\/(academy|vellum|invitation)\.(jpg|webp)$/.test(path)) art.add(path);
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { value: 4 });
  });
  try {
    await mockRegistration(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Break the seal' }).tap();
    await expect(page.locator('html')).toHaveAttribute('data-quality', 'Low');
    await expect(page.locator('.directions')).toHaveText('Scroll to travel', { timeout: 25000 });
    await page.locator('.wizard-welcome').tap();
    await expect(page.locator('.wizard-story')).toContainText('Cryptera 2K27');
    await page.locator('.wizard-menu .float-right').tap();
    const rooms = ['Great Hall', 'Enchanted Library', 'Passes', 'Workshop', 'Team',
      'Sponsors', 'Contacts', 'Developers', 'Registration'];
    for (let i = 0; i < rooms.length; i++) {
      if (i) await page.getByRole('button', { name: 'Next room' }).tap();
      await page.locator('.inscription:not(.moving)').waitFor();
      await expect(page.locator('.deck span')).toHaveText(rooms[i]);
      for (const [width, height] of [[320, 568], [568, 320], [740, 360], [360, 740], [412, 915]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => document.fonts.ready);
        if (width < height) {
          const clipped = await page.locator('.deck span').evaluate(label =>
            label.scrollWidth > label.clientWidth + 1 || label.scrollHeight > label.clientHeight + 1,
          );
          expect(clipped, rooms[i] + ' at ' + width).toBe(false);
        }
        const blocked = await page.locator('.roam:visible, .inscription button:visible, .deck button:visible').evaluateAll(nodes =>
          nodes.filter(node => {
            const r = node.getBoundingClientRect();
            const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || !node.contains(target);
          }).map(n => n.outerHTML.slice(0, 100)),
        );
        expect(blocked, 'Room ' + i + ' at ' + width).toEqual([]);
      }
    }
    await expect(page.getByRole('button', { name: 'Next room' })).toBeDisabled();
    await page.locator('.commands .begin').tap();
    await expect(page.locator('#register [data-track]:enabled')).toHaveCount(6);
    expect([...world].sort()).toEqual([
      'books.glb', 'candle.glb', 'desk.glb', 'door.glb', 'floor-diff.webp',
      'floor-nor_gl.webp', 'shelf.glb', 'statue.glb', 'stone-diff.webp',
      'stone-nor_gl.webp', 'wizard.glb',
    ].map(file => '/phone/world/' + file));
    expect([...art].sort()).toEqual(['/phone/academy.webp', '/phone/invitation.webp', '/phone/vellum.webp']);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
});

test.use({ hasTouch: true });

test('each boxed portrait opens its developer on a short touch screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?autostart=1');
  await expect(page.locator('.directions')).toHaveText('Scroll to travel', { timeout: 25000 });
  await page.locator('.mobilemenu').click();
  await page.locator('.menu-link').filter({ hasText: 'Developers' }).click();
  await expect(page.locator('.crest-directory button')).toHaveCount(3);
  const photos = page.locator('.portrait-photo canvas:first-child');
  for (const [width, height] of [[402, 716], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => photos.nth(1).evaluate(photo => {
      const card = photo.getBoundingClientRect();
      const top = document.querySelector('header.sky')!.getBoundingClientRect().bottom;
      const bottom = document.querySelector('.inscription')!.getBoundingClientRect().top;
      return Math.abs((card.top - top) - (bottom - card.bottom));
    })).toBeLessThan(4);
  }
  await expect(page.locator('main')).toBeHidden();
  for (const [x, y, name] of [
    [64, 136, 'Sri Shankar N'],
    [160, 122, 'Mrithyunjayan M'],
    [252, 138, 'Sanjay R'],
  ] as const) {
    if (x !== 64) await page.locator('.backworld').click();
    await expect(page.locator('.crest-directory')).toBeVisible();
    await expect(photos).toHaveCount(3);
    await expect(photos.first()).toBeVisible();
    await expect(photos.first()).toHaveAttribute('width', '700');
    await page.locator('.journey3d canvas[data-engine]').tap({ position: { x, y } });
    await expect(page.locator('.architect h3')).toHaveText(name);
    await expect(page.locator('.architect .channels a')).toHaveCount(2);
  }
  await page.getByLabel('Next developer').click();
  await expect(page.locator('.architect h3')).toHaveText('Sri Shankar N');
  await page.getByText('All developers', { exact: true }).click();
  await expect(page.locator('.architect')).toHaveCount(3);
});
