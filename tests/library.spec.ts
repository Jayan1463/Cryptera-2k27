import { test, expect } from '@playwright/test';

test('panel backdrops and the full-width Pass return button lead back to the castle', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('cit:quality', 'Low'));
  await page.goto('/');
  await page.getByText('Skip intro').click();
  await page.locator('.sky nav').getByText('Events', { exact: true }).click();
  await page.locator('#library-heading').click();
  await expect(page.locator('.binding')).toHaveCount(4);
  await page.mouse.click(40, 400);
  await expect(page.locator('main')).toBeHidden();

  for (const name of [
    'Pass',
    'Workshop',
    'Team',
    'Sponsors',
    'Contacts',
    'Developers',
    'Register',
  ]) {
    await page.locator('.sky').getByText(name, { exact: true }).click();
    if (name === 'Developers') await page.locator('.commands .begin').click();
    await expect(page.locator('main')).toBeVisible();
    if (name === 'Pass') {
      await expect(page.locator('main[data-room="pass"]')).toBeVisible();
      await page.locator('.backworld').click();
    } else {
      await page.mouse.click(40, 400);
    }
    await expect(page.locator('main')).toBeHidden();
  }
});

test('3D library books and menu open the same event categories', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('cit:quality', 'Low'));
  await page.goto('/');
  await page.getByText('Skip intro').click();
  await page.locator('.commands button').nth(1).click();
  await expect(page.locator('.campus')).toContainText('Campus Schematic');
  await expect(page.locator('.academy-map')).not.toContainText('virtual rooms');
  await page.keyboard.press('Escape');
  await page.locator('.commands .begin').click();
  await expect(page.locator('main')).toBeHidden();
  const books = page.locator('.cover-labels > div');
  const menu = page.locator('.tomes button');
  const names = [
    'Technical Events',
    'Non-Technical Events',
    'Online Events',
    'Flagship Events',
  ];
  await expect(books.first()).toBeVisible({ timeout: 25000 });
  await page.screenshot({ path: info.outputPath('books-desktop.jpg') });
  for (const [i, name] of names.entries()) {
    await expect(menu.nth(i)).toContainText(name);
    await expect(books.nth(i).locator('strong span')).toHaveText(
      name.split(' '),
    );
    for (const source of ['book', 'menu']) {
      if (source === 'book') {
        const box = (await books.nth(i).boundingBox())!;
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      } else await menu.nth(i).click();
      await expect(page.locator('.open-volume h3')).toHaveText(name);
      const events = page.locator('.open-volume [data-event]');
      await expect(events).toHaveCount([10, 11, 5, 10][i]);
      await events.first().click();
      await expect(page.locator('#event-title')).toHaveText(
        (await events.first().textContent())!.split(' — ')[0],
      );
      await page.keyboard.press('Escape');
      await expect(page.locator('.open-volume h3')).toBeVisible();
      if (source === 'menu') await page.mouse.click(40, 400);
      else await page.locator('.backworld').click();
      await expect(page.locator('main[data-room]')).toHaveCount(0);
      await expect(books.first()).toBeVisible();
    }
  }
});

test('Navbar Home skips wizard travel from every section while scrolling and Explore Events still animate', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => localStorage.setItem('cit:quality', 'Low'));
  await page.goto('/');
  await page.getByText('Skip intro').click();
  const nav = page.locator('.sky nav');
  await page.locator('.inscription:not(.moving)').waitFor({ timeout: 25000 });
  for (const name of [
    'Events',
    'Pass',
    'Workshop',
    'Team',
    'Sponsors',
    'Contacts',
    'Developers',
    'Register',
  ]) {
    await page.locator('.sky').getByText(name, { exact: true }).click();
    if (name === 'Developers') {
      await expect(page.locator('main')).toBeHidden();
      await expect(page.locator('.directions')).toContainText('Skip travel');
      await page.locator('.inscription:not(.moving)').waitFor({ timeout: 30000 });
      await expect(page.locator('.crest-directory button')).toHaveCount(3);
      await page.locator('.crest-directory button').first().click();
      const cards = page.locator('#developers .architect');
      await expect(cards).toHaveCount(1);
      await expect(cards.locator('h3')).toHaveText('Sri Shankar N');
      await cards.first().hover();
      expect(await page.locator('#developers').evaluate(el =>
        el.getAnimations({ subtree: true }).map(a => a.id)
      )).toEqual([]);
    }
    await expect(page.locator('main[data-room]')).toBeVisible();
    await nav.getByText('Home', { exact: true }).click();
    await expect(page.locator('main')).toBeHidden();
    await expect(page.locator('.inscription')).not.toHaveClass(/moving/, {
      timeout: 500,
    });
    await expect(page.locator('.deck span')).toHaveText('Great Hall');
    await expect(page.locator('.directions')).not.toContainText('Skip travel');
  }

  await page.mouse.move(600, 410);
  for (const [delta, room] of [
    [600, 'Enchanted Library'],
    [-600, 'Great Hall'],
  ] as const) {
    await page.mouse.wheel(0, delta);
    await expect(page.locator('.directions')).toContainText('Skip travel');
    await expect(page.locator('.deck span')).toHaveText(room);
    await page.locator('.inscription:not(.moving)').waitFor({ timeout: 30000 });
  }
  await page.locator('.commands .begin').click();
  await expect(page.locator('.directions')).toContainText('Skip travel');
});
