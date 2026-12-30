import { test, expect } from '@playwright/test';

const sizes = [
  [320, 568],
  [375, 667],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 1366],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
];

test('programme fits the supported viewports', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.programme-link').click();
  await page.locator('#library').waitFor();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page
      .locator(
        '.sky, .books, .binding, .volume-title, .leaders, .bearers, main',
      )
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => n.scrollWidth > n.clientWidth + 1)
          .map((n) => [n.className, n.scrollWidth, n.clientWidth]),
      );
    expect.soft(overflow, String(width)).toEqual([]);
    await page.locator('[data-volume="Non-Technical"]').click();
    const rounds = page.locator('#library [data-event="treasure-hunt"]');
    await expect(rounds).toHaveCount(2);
    await rounds.last().click();
    await expect(page.locator('.folio')).toContainText('Round 2');
    await page.keyboard.press('Escape');
    await page.locator('.open-volume > button').click();
  }
});

test('all four projected covers stay reachable across screen sizes', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('cit:quality', 'Low'));
  await page.goto('/');
  await page.getByText('Skip intro').click();
  await page.locator('.commands .begin').click();
  const covers = page.locator('.cover-labels > div');
  await expect(covers.first()).toBeVisible({ timeout: 25000 });
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect.configure({ soft: true })
      .poll(
        () =>
          covers.evaluateAll((nodes) =>
            nodes.map((n) => {
              const r = n.getBoundingClientRect();
              const hit = document.elementFromPoint(
                r.x + r.width / 2,
                r.y + r.height / 2,
              );
              return (
                r.width > 0 &&
                r.left >= 0 &&
                r.right <= innerWidth &&
                (hit?.tagName === 'CANVAS' || hit?.outerHTML.slice(0, 80))
              );
            }),
          ),
        { message: String(width), timeout: 5000 },
      )
      .toEqual([true, true, true, true]);
    if ([320, 390, 768].includes(width))
      await page.screenshot({ path: info.outputPath(width + '.jpg') });
  }
});
