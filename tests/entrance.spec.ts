import { officeBearers } from '../src/data/programme';
import { test, expect } from '@playwright/test';

test('invitation, castle, soundtrack and reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.setViewportSize({ width: 1024, height: 690 });
  await page.addInitScript(() => {
    localStorage.setItem('cit:quality', 'Low');
    const original = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) (window as any).loopTrack = this;
      original.apply(this, args);
    };
  });
  const track = () =>
    page.evaluate(() => (window as any).loopTrack?.context.state);
  await page.goto('/');
  await page.locator('.letter .paper').waitFor();
  await page.locator('.letter').click();
  await page
    .locator('body[data-state=ready] .directions', {
      hasText: 'Scroll to travel',
    })
    .waitFor({ timeout: 45000 });
  await expect.poll(track, { timeout: 15000 }).toBe('running');
  await page.getByRole('button', { name: 'Next room' }).click();
  await page
    .locator('.deck span', { hasText: 'Enchanted Library' })
    .waitFor({ timeout: 20000 });
  await page.locator('.directions').evaluate((button) => {
    if (button.textContent?.includes('Skip travel'))
      (button as HTMLButtonElement).click();
  });
  await page.locator('.inscription:not(.moving)').waitFor({ timeout: 20000 });
  await page.locator('.mobilemenu').click();
  await page.locator('.menu-link').nth(1).click();
  await page.locator('[data-volume=Technical]').click();
  await page.locator('#library [data-event]').first().click();
  await page.locator('.dismiss').click();
  expect(await track()).toBe('running');
  await page.reload();
  await page.locator('.letter .paper').waitFor();
  await page.getByText('Skip intro').click();
  await page
    .locator('body[data-state=ready] .directions')
    .waitFor({ timeout: 25000 });
  await page.locator('.mobilemenu').click();
  await page.locator('.menu-link').nth(4).click();
  await expect(page.locator('#owl-tower .profile')).toHaveCount(officeBearers.length);
  await expect.poll(track, { timeout: 15000 }).toBe('running');
  expect(errors).toEqual([]);
});
test('accessible programme, search and bookmarks', async ({ page }) => {
  const castleRequests: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (/\/world\/|\/assets\/World-/.test(path)) castleRequests.push(path);
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.programme-link').click();
  await expect(page.locator('#library')).toBeVisible();
  await page.locator('.sky nav').getByText('Contacts').click();
  await expect(page.locator('#contact-heading')).toBeInViewport();
  await page.locator('.mobilemenu').click();
  await page.getByText('Search events', { exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search schedule' }).fill('Chess');
  await page.locator('.event-link').first().click();
  await expect(page.locator('#event-title')).toHaveText('Chess');
  await page.getByRole('button', { name: 'Bookmark', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open] .event-link')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.locator('.sky nav').getByText('Events', { exact: true }).click();
  await page.locator('[data-volume=Flagship]').click();
  await page.locator('#library [data-event=chess]').click();
  await expect(page.getByRole('button', { name: 'Bookmarked' })).toBeVisible();
  expect(castleRequests).toEqual([]);
});
