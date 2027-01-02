import { catalogue, mockRegistration } from './registrationFixture';
import { test, expect } from '@playwright/test';

test.use({
  hasTouch: true,
  viewport: { width: 390, height: 844 },
});

test('legacy link, separate entry, touch dismissal and daily schedule', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('cit:quality', 'Low'));
  const meta = catalogue();
  meta.events.flagship[0].title = 'Carrom Clash';
  meta.forms.flagship = 'soon';
  await mockRegistration(page, meta);
  await page.goto('/#arena');
  await page.getByText('Skip intro').tap();
  const book = page.locator('.open-volume');
  await expect(book.locator('h3')).toHaveText('Flagship Events');
  await expect(book.locator('.book-day h4')).toHaveText([
    '✦ Day 1 (29/01/2027) ✦',
    '✦ Day 2 (30/01/2027) ✦',
    '✦ Schedule to Be Announced ✦',
  ]);
  await book.locator('[data-event=carrom-clash]').tap();
  const modal = page.locator('.folio');
  await expect(modal).toContainText('9:15 AM – 12:15 PM');
  await expect(modal.getByRole('button', {name:'Opening soon'})).toBeDisabled();
  await page.touchscreen.tap(2, 5);
  await expect(modal).toHaveCount(0);
  await expect(book).toBeVisible();
  await page.touchscreen.tap(355, 828);
  await expect(book).toHaveCount(0);
  await page.locator('.all-events').tap();
  const list = page.locator('dialog[open]');
  await expect(list.locator('.event-link')).toHaveCount(36);
  await expect(list.getByText(/Lunch Break/)).toHaveCount(2);
  await list.getByRole('searchbox').fill('Treasure Hunt');
  const rounds = list.locator('.event-link');
  await expect(rounds).toHaveCount(2);
  await rounds.last().tap();
  await expect(modal).toContainText('Round 1 · 9:00 AM – 1:00 PM');
  await expect(modal).toContainText('Round 2 · 2:00 PM – 3:00 PM');
  await page.keyboard.press('Escape');
  await expect(rounds.last()).toBeFocused();
});
