import { createServer, get, type Server } from 'node:http';
import { once } from 'node:events';
import { test, expect, type Page } from '@playwright/test';
import { tracks, type Track } from '../src/registration/api';

import { catalogue, mockRegistration } from './registrationFixture';
const person = {
  name: 'Test Student',
  email: 'student@example.com',
  phone: '9876543210',
  college: 'Example',
  department: 'CSE',
  year_of_study: '2nd Year',
};
async function prepare(page: Page, meta: ReturnType<typeof catalogue>) {
  await mockRegistration(page, meta);
  await page.goto('/register');
}
async function fill(page: Page) {
  for (const [i, value] of Object.values(person).entries())
    await page
      .locator('.reg-fields')
      .first()
      .locator('input')
      .nth(i)
      .fill(value);
}
// WebKit's request interception omits the file bytes from multipart bodies.
// Receive the browser's actual upload on loopback, with synthetic order responses.
let receiver: Server | undefined;
test.afterEach(() => {
  receiver?.close();
  receiver?.closeAllConnections();
  receiver = undefined;
});
for (const track of Object.keys(tracks) as Track[]) {
  test('public registration · ' + track, async ({ page, baseURL }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.setViewportSize(
      track === 'tech'
        ? { width: 1280, height: 850 }
        : { width: 375, height: 812 },
    );
    const meta = catalogue();
    const team = track === 'flagship';
    const pass = ['tech', 'nontech', 'general'].includes(track);
    const expected = {
      tech: 249,
      nontech: 149,
      general: 279,
      workshop: 450,
      online: 99,
      flagship: 160,
    }[track];
    const order = {
      cryptera_id: 'CRY27-000100',
      order_code: 'ORD-000125',
      track,
      expected_amount: expected,
      payment_status: 'pending',
      team_members: team
        ? [
            { name: person.name, cryptera_id: 'CRY27-000100' },
            { name: 'Teammate', cryptera_id: 'CRY27-000101' },
          ]
        : undefined,
    };
    const received: FormData[] = [];
    const endpoint = '/api/registrations/' + (pass ? 'pass' : track);
    receiver = createServer(async (req, res) => {
      if (req.method === 'GET' && !req.url?.startsWith('/api/')) {
        const url = new URL(baseURL!);
        url.pathname = req.url!.split('?')[0];
        url.search = req.url!.split('?')[1] ?? '';
        get(url, (reply) => {
          res.writeHead(reply.statusCode!, reply.headers);
          reply.pipe(res);
        }).on('error', () => res.writeHead(502).end());
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/api/status')
        return res.end(
          JSON.stringify({
            ...meta.status,
            forms: meta.forms,
            prices: meta.prices,
          }),
        );
      if (req.url === '/api/registrations/meta')
        return res.end(JSON.stringify(meta));
      if (req.method !== 'POST' || req.url !== endpoint)
        return res.writeHead(404).end();
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk);
      const form = await new Response(new Uint8Array(Buffer.concat(chunks)), {
        headers: { 'Content-Type': req.headers['content-type']! },
      }).formData();
      received.push(form);
      if (track === 'online' && received.length === 1)
        return res
          .writeHead(403)
          .end(JSON.stringify({ error: 'Closed during checkout.' }));
      res.writeHead(201).end(JSON.stringify(order));
    });
    receiver.listen(0, '127.0.0.1');
    await once(receiver, 'listening');
    const address = receiver.address();
    if (!address || typeof address === 'string')
      throw Error('Missing test server port');
    await page.goto('http://127.0.0.1:' + address.port + '/register');
    await page.locator('[data-track=' + track + ']').click();
    const choices = page.locator('.reg-events input');
    if (team) {
      await choices.nth(1).check();
      await expect(page.locator('.reg-actions b')).toHaveText('₹80');
    }
    await choices.first().check();
    if (track === 'tech') await expect(choices.nth(1)).toBeDisabled();
    if (track === 'general') await choices.nth(2).check();
    if (track === 'workshop') {
      for (let i = 1; i < 4; i++) await choices.nth(i).check();
      await expect(choices.nth(4)).toBeDisabled();
    }
    await page.getByText('Continue', { exact: true }).click();
    await fill(page);
    if (team) {
      await page.getByText('Add teammate').click();
      await expect(page.locator('.reg-actions b')).toHaveText('₹240');
      await page.getByText('Remove teammate 2').click();
      const member = page.locator('fieldset.reg-team');
      await member.getByLabel('Full name').fill('Teammate');
      await member.getByLabel('Email address').fill(person.email.toUpperCase());
      await member.getByLabel('Phone number').fill('9876543211');
      await page.getByText('Review payment').click();
      await expect(page.getByRole('alert')).toContainText('different email');
      await member.getByLabel('Email address').fill('team@example.com');
    }
    await expect(page.locator('.reg-actions b')).toHaveText('₹' + expected);
    await page.screenshot({
      path: info.outputPath('details.jpg'),
      fullPage: true,
    });
    await page.getByText('Review payment').click();
    await expect(page.locator('.reg-payment img')).toHaveAttribute(
      'src',
      meta.active_qr.image_url,
    );
    await expect(page.locator('.reg-payment')).toContainText(
      meta.active_qr.owner_name,
    );
    await expect(page.locator('.reg-payment')).toContainText(
      meta.active_qr.phone,
    );
    await page.getByLabel('Transaction ID').fill('12--34');
    await page.locator('[type=file]').setInputFiles('public/invitation.webp');
    const submit = page.getByText('Submit registration');
    await submit.click();
    await expect(page.getByRole('alert')).toContainText('six');
    await page.getByLabel('Transaction ID').fill('UTR-123456');
    await page.screenshot({
      path: info.outputPath('payment.jpg'),
      fullPage: true,
    });
    await submit.click();
    if (track === 'online') {
      await expect(page.getByRole('alert')).toHaveText(
        'Closed during checkout.',
      );
      await submit.click();
    }
    await expect(page.locator('.reg-pass')).toContainText(order.cryptera_id);
    await expect(page.locator('.reg-order')).toContainText(order.order_code);
    const form = received[0];
    for (const [key, value] of Object.entries(person))
      expect(form.get(key)).toBe(value);
    expect(form.get('expected_amount')).toBeNull();
    expect(form.get('txn_id')).toBe('UTR-123456');
    const receipt = form.get('receipt') as File;
    expect(receipt.size).toBeGreaterThan(0);
    expect(receipt.size).toBeLessThanOrEqual(150 * 1024);
    expect(receipt.type).toMatch(/^image\/(webp|jpeg)$/);
    if (pass) expect(form.get('track')).toBe(track);
    if (team) {
      expect(form.get('event_slug')).toBe('event-10');
      expect(JSON.parse(String(form.get('teammates')))[0].email).toBe(
        'team@example.com',
      );
      await expect(page.locator('.reg-order')).toContainText('CRY27-000101');
    } else {
      const events = {
        tech: ['Prompt Engineering'],
        general: ['Prompt Engineering', 'Movie Mania'],
        nontech: ['Movie Mania'],
        workshop: ['event-4', 'event-5', 'event-6', 'event-7'],
        online: ['event-9'],
      };
      expect(JSON.parse(String(form.get('selected_events')))).toEqual(
        events[track],
      );
    }
    const download = page.waitForEvent('download');
    await page.getByText('Download ID pass').click();
    expect((await download).suggestedFilename()).toBe(
      order.cryptera_id + '.png',
    );
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('cryptera_participant')!),
    );
    expect(saved).toEqual({ ...person, cryptera_id: order.cryptera_id });
    expect(errors).toEqual([]);
  });
}
test('independent gates, missing QR, maintenance on focus and restore via cookie', async ({
  page,
}) => {
  const meta = catalogue();
  meta.forms.nontech = 'soon';
  meta.forms.general = 'closed';
  meta.status.registrations_open = false;
  meta.status.spot_booking_only = true;
  Object.assign(meta, { active_qr: null });
  await prepare(page, meta);
  await expect(page.locator('[data-track=nontech]')).toContainText(
    'Opening soon',
  );
  await expect(page.locator('[data-track=general]')).toBeDisabled();
  await expect(page.locator('[data-track=general]')).toContainText(
    'Registrations closed',
  );
  await page.locator('[data-track=tech]').click();
  await page.locator('.reg-events input').first().check();
  await page.getByText('Continue').click();
  await expect(page.getByText('Review payment')).toBeDisabled();
  await expect(page.locator('.reg-paper')).toContainText('Payment unavailable');
  meta.status.maintenance_mode = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('alert')).toContainText('Maintenance');
  await expect(page.locator('form')).toHaveCount(0);
  await page.getByText('All passes').click();
  await expect(page.locator('[data-track=tech]')).toBeDisabled();
  await page.route('**/api/participants/lookup', (route) =>
    route.fulfill({
      json: {
        participant: { ...person, cryptera_id: 'CRY27-000321' },
        registrations: [],
      },
    }),
  );
  await page.locator('.reg-restore').click();
  await page.getByLabel('Email address').fill(person.email);
  await page.getByLabel('Phone number').fill(person.phone);
  await page.getByText('Restore ID', { exact: true }).click();
  await expect(page.locator('.reg-pass')).toContainText('CRY27-000321');
  await page.evaluate(() => localStorage.clear());
  meta.status.maintenance_mode = false;
  await page.reload();
  await expect(page.locator('.reg-return')).toContainText('CRY27-000321');
  await page.locator('[data-track=tech]').click();
  await page.locator('.reg-events input').first().check();
  await page.getByText('Continue').click();
  await expect(page.getByLabel('Full name')).toHaveValue(person.name);
});
