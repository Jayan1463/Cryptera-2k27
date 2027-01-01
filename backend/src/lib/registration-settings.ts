import type { D1Database } from '@cloudflare/workers-types';

export const FORM_SETTING_KEYS = {
  tech: 'form_status_tech',
  nontech: 'form_status_nontech',
  general: 'form_status_general',
  workshop: 'form_status_workshop',
  online: 'form_status_online',
  flagship: 'form_status_flagship',
} as const;

export const PRICE_SETTING_KEYS = {
  tech: 'price_tech',
  nontech: 'price_nontech',
  general: 'price_general',
  workshop_1: 'price_workshop_1',
  workshop_2: 'price_workshop_2',
  workshop_3: 'price_workshop_3',
  workshop_4: 'price_workshop_4',
  online: 'price_online',
} as const;

export const BOOLEAN_SETTING_KEYS = [
  'registrations_open',
  'maintenance_mode',
  'spot_booking_only',
  'global_payment_verify_locked',
  'global_checkin_locked',
] as const;

export const REGISTRATION_SETTING_KEYS = [
  ...BOOLEAN_SETTING_KEYS,
  ...Object.values(FORM_SETTING_KEYS),
  ...Object.values(PRICE_SETTING_KEYS),
];

export type FormStatus = 'soon' | 'open' | 'closed';

export async function readRegistrationSettings(db: D1Database) {
  const placeholders = REGISTRATION_SETTING_KEYS.map(() => '?').join(', ');
  const result = await db
    .prepare(`SELECT key, value FROM settings WHERE key IN (${placeholders})`)
    .bind(...REGISTRATION_SETTING_KEYS)
    .all<{ key: string; value: string }>();
  const values = new Map(
    (result.results ?? []).map((row) => [row.key, row.value]),
  );
  const formStatus = (key: string): FormStatus => {
    const value = values.get(key);
    return value === 'open' || value === 'closed' ? value : 'soon';
  };
  const price = (key: string): number => {
    const value = values.get(key);
    if (!value || !/^\d+$/.test(value)) return 0;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
  };

  return {
    values,
    status: {
      registrations_open: values.get('registrations_open') === '1',
      maintenance_mode: values.get('maintenance_mode') === '1',
      spot_booking_only: values.get('spot_booking_only') === '1',
      global_payment_verify_locked:
        values.get('global_payment_verify_locked') === '1',
      global_checkin_locked:
        values.get('global_checkin_locked') === '1',
    },
    forms: {
      tech: formStatus(FORM_SETTING_KEYS.tech),
      nontech: formStatus(FORM_SETTING_KEYS.nontech),
      general: formStatus(FORM_SETTING_KEYS.general),
      workshop: formStatus(FORM_SETTING_KEYS.workshop),
      online: formStatus(FORM_SETTING_KEYS.online),
      flagship: formStatus(FORM_SETTING_KEYS.flagship),
    },
    prices: {
      tech: price(PRICE_SETTING_KEYS.tech),
      nontech: price(PRICE_SETTING_KEYS.nontech),
      general: price(PRICE_SETTING_KEYS.general),
      workshop_1: price(PRICE_SETTING_KEYS.workshop_1),
      workshop_2: price(PRICE_SETTING_KEYS.workshop_2),
      workshop_3: price(PRICE_SETTING_KEYS.workshop_3),
      workshop_4: price(PRICE_SETTING_KEYS.workshop_4),
      online: price(PRICE_SETTING_KEYS.online),
    },
  };
}
