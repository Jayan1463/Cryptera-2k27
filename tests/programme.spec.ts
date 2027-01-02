import { mockRegistration } from './registrationFixture';
import { heads, officeBearers } from '../src/data/programme';
import { test, expect } from '@playwright/test';
import guide from '../src/data/events.json' with { type: 'json' };
import { readFileSync } from 'node:fs';
const labels = [
  'Home',
  'Events',
  'Pass',
  'Workshop',
  'Team',
  'Sponsors',
  'Contacts',
  'Developers',
  'Register',
];
const ids = [
  'great-hall',
  'library',
  'pass',
  'lab',
  'owl-tower',
  'sponsors',
  'contact',
  'developers',
  'register',
];
if (process.env.EVENT_GUIDE)
  test('source fidelity', () => {
    const html = readFileSync(process.env.EVENT_GUIDE!, 'utf8');
    const source = JSON.parse(html.match(/const EVENTS = (\[.*\]);/)![1]);
    for (const original of source) {
      const updated = guide.find((e) => e.id === original.id);
      // The published programme supersedes the guide's names and scheduling metadata.
      const { name, venue, duration, reg_tip, rounds, ...details } = original;
      expect(updated).toMatchObject(details);
      if (original.id !== 'treasure-hunt')
        expect(updated?.rounds).toEqual(rounds);
    }
  });
for (const width of [1440, 820, 390]) {
  test('programme ' + width, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('cit:quality', 'Low'));
    await mockRegistration(page);
    await page.goto('/');
    const $ = (s: string) => page.locator(s);
    await page.getByText('Skip intro').click();
    await $('body[data-state=ready]').waitFor();
    await expect($('.journey3d')).toBeAttached({ timeout: 15000 });
    await expect($('.commands .begin')).toBeVisible();
    const a = (await $('.commands .begin').boundingBox())!,
      b = (await $('.roam').boundingBox())!;
    if (b)
      expect(
        a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y,
      ).toBeTruthy();
    const snap = async (name: string) =>
      page.screenshot({ path: info.outputPath(name + '.jpg') });
    if (width === 1440)
      expect(
        (await $('.sky nav button,.sky .goldline').allTextContents()).map((t) =>
          t.trim(),
        ),
      ).toEqual(labels);
    async function visit(i: number) {
      if (width < 1171) {
        await $('.mobilemenu').click();
        expect(await $('.menu-link').allTextContents()).toEqual(labels);
        await $('.menu-link').nth(i).click();
      } else await $('.sky nav button,.sky .goldline').nth(i).click();
      if (i === 0) {
        await expect($('main')).toBeHidden();
        return;
      }
      if (ids[i] === 'developers') {
        await expect($('.crest-directory button')).toHaveCount(3);
        await $('.commands .begin').click();
      }
      const section = $('#' + ids[i]);
      await expect(section).toBeVisible();
      await expect($('main')).toHaveAttribute('data-room', ids[i]);

      await snap(ids[i]);
      expect(
        await page.evaluate(() =>
          [document.documentElement, document.querySelector('main')!].every(
            (el) => el.scrollWidth <= el.clientWidth + 1,
          ),
        ),
      ).toBeTruthy();
    }
    for (let i = 1; i < ids.length; i++) {
      await visit(i);
      const section = $('#' + ids[i]);
      if (i === 1) {
        const list = guide;
        await expect(section.locator('[data-event]')).toHaveCount(0);
        let last = '';
        await expect(section.locator('.binding')).toHaveCount(4);
        for (const e of width === 1440
          ? list
          : list.filter(
              (e, j) =>
                e.category !== list[j - 1]?.category || j === list.length - 1,
            )) {
          if (last !== e.category) {
            if (last) await section.getByText('Back to books').click();
            await section.locator('[data-volume="' + e.category + '"]').click();
            await expect(section.locator('[data-event]')).toHaveCount(
              e.category === 'Online'
                ? 5
                : e.category === 'Non-Technical'
                  ? 11
                  : 10,
            );
            last = e.category;
          }
          const btn = section.locator('[data-event="' + e.id + '"]').first();
          await btn.scrollIntoViewIfNeeded();
          await btn.click();
          const top = await $('main').evaluate((el) => el.scrollTop);
          const modal = $('.folio');
          await expect(modal).toBeVisible();
          await expect($('#event-title')).toHaveText(e.name);
          const text = await modal.textContent();
          for (const field of [
            e.venue,
            e.summary,
            e.duration,
            e.reg_tip,
            e.participation,
            ...e.rounds.flatMap((r) => [r.title, r.details]),
            ...e.judging,
          ])
            expect(text).toContain(field);
          if (e === list[0]) {
            await snap('modal' + i);
            await page.keyboard.press('Shift+Tab');
            expect(
              await modal.evaluate((d) => d.contains(document.activeElement)),
            ).toBeTruthy();
          }
          await page.mouse.click(2, 5);
          await expect(modal).toHaveCount(0);
          expect(await $('main').evaluate((el) => el.scrollTop)).toBe(top);
        }
      }
      if (i === 2) {
        await expect(section.locator('.ticket strong')).toHaveText(['₹249', '₹149', '₹279']);
        for (const [j, n] of [10, 10, 20].entries())
          await expect($('.ticket').nth(j).locator('[data-event]')).toHaveCount(
            n,
          );
        await section.locator('[data-event]').first().click();
        await expect($('.folio')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect($('.folio')).toHaveCount(0);
      }
      if (i === 3) await expect(section.getByRole('button', {name: 'Register'})).toBeEnabled();
      if (i === 5)
        await expect(section).toContainText('To Be Announced');
      if (i === 4) {
        await expect(section.locator('.leaders .profile')).toHaveCount(2);
        await expect(section.locator('.bearers .profile')).toHaveCount(
          officeBearers.length - 2,
        );
        await expect(section.locator('h2')).toHaveText([
          'Office Bearers',
          'Other Office Bearers',
        ]);
        await expect(section.locator('.profile img')).toHaveCount(
          officeBearers.filter((p) => p.image).length,
        );
        await expect(section.locator('.directory')).toHaveCount(0);
        if (width === 1440) {
          for (const [i, person] of officeBearers.entries()) {
            if (person.image)
              await expect(
                section.locator('.profile').nth(i).locator('img'),
              ).toHaveAttribute('src', person.image);
          }
        }
      }
      if (i === 7) {
        const cards = section.getByRole('article');
        await expect(cards).toHaveCount(3);
        await expect(cards.getByRole('button', { name: /View Profile/ })).toHaveCount(3);
        await expect(section.getByRole('heading', { name: 'Sanjay R' })).toBeVisible();
      }
      if (i === 6) {
        await expect(section.locator('.profile .ribbon')).toHaveText([
          'President',
          'Vice President',
          'Secretary',
          'Joint Secretary',
          'Joint Secretary',
        ]);
        for (const [index, person] of heads.entries()) {
          const card = section.locator('.profile').nth(index);
          await expect(card.locator('h3')).toHaveText(person.name);
          await expect(card.locator('img')).toHaveAttribute(
            'src',
            person.image,
          );
          await expect(card.locator('a[href^="tel:"]')).toHaveAttribute(
            'href',
            'tel:+91' + person.phone,
          );
          await expect(
            card.getByRole('link', { name: /LinkedIn/ }),
          ).toHaveAttribute('href', person.linkedin);
        }
        await expect(section.locator('article')).toHaveCount(5);
        await expect(section.getByRole('searchbox')).toHaveCount(0);
        await expect(section).not.toContainText('Event Coordinators');
      }
      if (i === 8) {
        await expect(section.getByText('Choose your pass')).toBeVisible();
        await expect(section.locator('[data-track]:enabled')).toHaveCount(6);
      }
    }
    await visit(0);
    expect(errors).toEqual([]);
  });
}
