import type { Page } from '@playwright/test';
import { tracks } from '../src/registration/api';
export function catalogue() {
  const forms = Object.fromEntries(
    Object.keys(tracks).map((key) => [key, 'open']),
  );
  const prices = {
    tech: 249,
    nontech: 149,
    general: 279,
    workshop_1: 150,
    workshop_2: 250,
    workshop_3: 350,
    workshop_4: 450,
    online: 99,
  };
  const status = {
    registrations_open: true,
    spot_booking_only: false,
    maintenance_mode: false,
  };
  const event = (id: number, title: string) => ({
    id,
    title,
    slug: 'event-' + id,
    fee: 80,
    fee_type: 'per_person',
    is_open: 1,
    min_team_size: 1,
    max_team_size: 1,
  });
  const events = {
    technical: [
      event(1, 'Prompt Engineering'),
      { ...event(2, 'Closed event'), is_open: 0 },
    ],
    non_technical: [event(3, 'Movie Mania')],
    workshops: [4, 5, 6, 7, 8].map((i) => event(i, 'Workshop ' + i)),
    online: [event(9, 'Music Mania')],
    flagship: [
      { ...event(10, 'Team event'), min_team_size: 2, max_team_size: 3 },
      {
        ...event(11, 'Pair event'),
        fee_type: 'per_team',
        min_team_size: 2,
        max_team_size: 2,
      },
    ],
  };
  const active_qr = {
    id: 1,
    version: 2,
    owner_name: 'Test account',
    phone: '0000000000',
    image_url: '/emblem.svg',
  };
  return { status, forms, prices, events, active_qr };
}

export async function mockRegistration(page: Page, meta = catalogue()) {
  await page.route('**/api/status', (route) =>
    route.fulfill({
      json: { ...meta.status, forms: meta.forms, prices: meta.prices },
    }),
  );
  await page.route('**/api/registrations/meta', (route) =>
    route.fulfill({ json: meta }),
  );
}
