import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import type { Env, Variables } from '../types';
import {
  normalizeEmail,
  normalizePhone,
  normalizeTxnId,
  type ParticipantInput,
  upsertParticipant,
} from '../lib/participants';
import {
  FORM_SETTING_KEYS,
  PRICE_SETTING_KEYS,
  readRegistrationSettings,
} from '../lib/registration-settings';
import {
  deleteUploadedFile,
  ImageUploadError,
  validateAndUploadImage,
} from '../lib/storage';

type AppEnv = { Bindings: Env; Variables: Variables };
type PassTrack = 'tech' | 'nontech' | 'general';
type Upload = { url: string; key: string };

const PASS_NAME: Record<PassTrack, string> = {
  tech: 'Technical Pass',
  nontech: 'Non-Technical Pass',
  general: 'All Rounder Pass',
};

function textField(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function parseStringArray(
  value: string,
  field: string,
  required: boolean,
): { values?: string[]; error?: string } {
  if (!value) {
    return required
      ? { error: `${field} must be a JSON array.` }
      : { values: [] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return { error: `${field} must be a valid JSON array.` };
  }
  if (
    !Array.isArray(parsed) ||
    parsed.some((item) => typeof item !== 'string' || !item.trim())
  ) {
    return { error: `${field} must be an array of non-empty strings.` };
  }
  const values = parsed.map((item: string) => item.trim());
  if (required && values.length === 0) {
    return { error: `${field} must include at least one item.` };
  }
  return { values };
}

function registrationGateError(
  values: Map<string, string>,
  formStatusKey: string,
): string | undefined {
  if (values.get('maintenance_mode') !== '0') {
    return 'Registrations are temporarily unavailable during maintenance.';
  }
  const status = values.get(formStatusKey);
  if (status === 'open') return undefined;
  return status === 'closed'
    ? 'Registrations closed.'
    : 'Registrations opening soon.';
}

function parseParticipantFields(
  form: FormData,
): { participant: ParticipantInput } | { error: string } {
  const name = textField(form, 'name');
  const email = normalizeEmail(textField(form, 'email'));
  const phone = normalizePhone(textField(form, 'phone'));
  const college = textField(form, 'college');
  const department = textField(form, 'department');
  const yearOfStudy = textField(form, 'year_of_study');
  if (!name || !email || !phone || !college || !department || !yearOfStudy) {
    return {
      error:
        'Name, email, phone, college, department, and year_of_study are required.',
    };
  }
  if (!email.includes('@')) return { error: 'A valid email address is required.' };
  return {
    participant: {
      name,
      email,
      phone,
      college,
      department,
      year_of_study: yearOfStudy,
    },
  };
}

function parseTransactionId(
  form: FormData,
): { raw: string; normalized: string } | { error: string } {
  const raw = textField(form, 'txn_id');
  const normalized = normalizeTxnId(raw);
  if (!normalized || normalized.length < 6) {
    return {
      error: 'Transaction ID must be at least 6 characters after normalization.',
    };
  }
  return { raw, normalized };
}

function receiptError(value: FormDataEntryValue | null): string | undefined {
  if (!(value instanceof File) || value.size === 0) {
    return 'A receipt image file is required.';
  }
  if (!['image/webp', 'image/png', 'image/jpeg'].includes(value.type)) {
    return 'Receipt must be a WebP, PNG, or JPEG image.';
  }
  if (value.size > 150 * 1024) {
    return 'Receipt image must be 150 KB or smaller.';
  }
  return undefined;
}

function parseTeammates(
  value: string,
): { teammates: ParticipantInput[] } | { error: string } {
  if (!value) return { teammates: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return { error: 'teammates must be a valid JSON array.' };
  }
  if (!Array.isArray(parsed)) {
    return { error: 'teammates must be a JSON array.' };
  }

  const teammates: ParticipantInput[] = [];
  for (const [index, item] of parsed.entries()) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { error: `teammates[${index}] must be an object.` };
    }
    const record = item as Record<string, unknown>;
    if (
      typeof record.name !== 'string' ||
      typeof record.email !== 'string' ||
      typeof record.phone !== 'string'
    ) {
      return { error: `teammates[${index}] requires name, email, and phone.` };
    }
    const optional: (keyof Pick<
      ParticipantInput,
      'college' | 'department' | 'year_of_study'
    >)[] = ['college', 'department', 'year_of_study'];
    for (const key of optional) {
      if (record[key] !== undefined && typeof record[key] !== 'string') {
        return { error: `teammates[${index}].${key} must be a string.` };
      }
    }
    const teammate: ParticipantInput = {
      name: record.name.trim(),
      email: normalizeEmail(record.email),
      phone: normalizePhone(record.phone),
    };
    if (typeof record.college === 'string') teammate.college = record.college.trim();
    if (typeof record.department === 'string') teammate.department = record.department.trim();
    if (typeof record.year_of_study === 'string') {
      teammate.year_of_study = record.year_of_study.trim();
    }
    if (!teammate.name || !teammate.email || !teammate.phone) {
      return { error: `teammates[${index}] requires non-empty name, email, and phone.` };
    }
    if (!teammate.email.includes('@')) {
      return { error: `teammates[${index}].email must be valid.` };
    }
    teammates.push(teammate);
  }
  return { teammates };
}

interface RegistrationMember {
  participantId: number;
  isLeader: boolean;
}

interface CreateRegistrationInput {
  participantId: number;
  members: RegistrationMember[];
  track: string;
  passName: string;
  selectedEvents: string[];
  expectedAmount: number;
  transactionRaw: string;
  transactionNormalized: string;
  qrAccountId: number;
  uploaded: Upload;
  teamName?: string;
  teamMembersJson?: string;
  extraDataJson?: string;
}

async function createRegistration(
  db: D1Database,
  env: Env,
  input: CreateRegistrationInput,
): Promise<{ orderCode: string; isDuplicate: boolean }> {
  let registrationId: number | undefined;
  try {
    const priorTransaction = await db
      .prepare(
        `SELECT id FROM registrations WHERE txn_id_norm = ? LIMIT 1`,
      )
      .bind(input.transactionNormalized)
      .first<{ id: number }>();
    const inserted = await db
      .prepare(
        `INSERT INTO registrations
         (participant_id, track, pass_name, selected_events_json, team_name,
          team_members_json, expected_amount, txn_id_raw, txn_id_norm,
          is_duplicate_txn, qr_account_id, receipt_url, receipt_key,
          payment_status, extra_data_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
         RETURNING id`,
      )
      .bind(
        input.participantId,
        input.track,
        input.passName,
        JSON.stringify(input.selectedEvents),
        input.teamName ?? '',
        input.teamMembersJson ?? '[]',
        input.expectedAmount,
        input.transactionRaw,
        input.transactionNormalized,
        priorTransaction ? 1 : 0,
        input.qrAccountId,
        input.uploaded.url,
        input.uploaded.key,
        input.extraDataJson ?? '{}',
      )
      .first<{ id: number }>();
    if (!inserted) throw new Error('Registration insert returned no row.');
    registrationId = inserted.id;

    const orderCode = `ORD-${String(registrationId).padStart(6, '0')}`;
    const matchingTransactions = await db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM registrations
         WHERE txn_id_norm = ?`,
      )
      .bind(input.transactionNormalized)
      .first<{ count: number }>();
    const isDuplicate =
      Boolean(priorTransaction) || (matchingTransactions?.count ?? 0) > 1;
    const statements = [
      db
        .prepare(`UPDATE registrations SET order_code = ? WHERE id = ?`)
        .bind(orderCode, registrationId),
      ...input.members.map((member) =>
        db
          .prepare(
            `INSERT INTO registration_members
             (registration_id, participant_id, is_leader)
             VALUES (?, ?, ?)`,
          )
          .bind(
            registrationId,
            member.participantId,
            member.isLeader ? 1 : 0,
          ),
      ),
    ];
    if (isDuplicate) {
      statements.push(
        db
          .prepare(
            `UPDATE registrations SET is_duplicate_txn = 1
             WHERE txn_id_norm = ?`,
          )
          .bind(input.transactionNormalized),
      );
    }
    const batchResult = await db.batch(statements);
    if (batchResult[0]?.meta.changes === 0) {
      throw new Error('Registration order code could not be saved.');
    }
    return { orderCode, isDuplicate };
  } catch (error) {
    if (registrationId !== undefined) {
      await db
        .prepare(`DELETE FROM registrations WHERE id = ?`)
        .bind(registrationId)
        .run();
    }
    await deleteUploadedFile(env, input.uploaded.key);
    throw error;
  }
}

async function uploadReceipt(
  env: Env,
  file: File,
): Promise<{ uploaded: Upload } | { error: string }> {
  try {
    return {
      uploaded: await validateAndUploadImage(env, file, 'receipt'),
    };
  } catch (error) {
    if (error instanceof ImageUploadError) return { error: error.message };
    throw error;
  }
}

async function getActiveQrId(db: D1Database): Promise<number | null> {
  const activeQr = await db
    .prepare(`SELECT id FROM qr_accounts WHERE is_active = 1 LIMIT 1`)
    .first<{ id: number }>();
  return activeQr?.id ?? null;
}

async function getSelectedEventTitles(
  db: D1Database,
  categorySlug: 'workshops' | 'online',
  requested: string[],
): Promise<{ titles: string[] } | { error: string }> {
  const rows = await db
    .prepare(
      `SELECT e.slug, e.title
       FROM events e
       JOIN categories c ON c.id = e.category_id
       WHERE c.slug = ? AND e.is_archived = 0 AND e.is_open = 1`,
    )
    .bind(categorySlug)
    .all<{ slug: string; title: string }>();
  const lookup = new Map<string, { slug: string; title: string }>();
  for (const event of rows.results ?? []) {
    lookup.set(event.slug.toLowerCase(), event);
    lookup.set(event.title.toLowerCase(), event);
  }
  const titles: string[] = [];
  const selectedSlugs = new Set<string>();
  for (const value of requested) {
    const event = lookup.get(value.toLowerCase());
    if (!event) {
      return { error: `Selected event "${value}" is not open for registration.` };
    }
    if (selectedSlugs.has(event.slug)) {
      return { error: 'An event cannot be selected more than once.' };
    }
    selectedSlugs.add(event.slug);
    titles.push(event.title);
  }
  return { titles };
}

export const registrationRoutes = new Hono<AppEnv>();

registrationRoutes.get('/api/registrations/meta', async (c) => {
  const settings = await readRegistrationSettings(c.env.DB);
  const [activeQr, eventResult] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, owner_name, phone, label, image_url, version, updated_at
       FROM qr_accounts
       WHERE is_active = 1
       LIMIT 1`,
    ).first(),
    c.env.DB.prepare(
      `SELECT e.id, e.title, e.slug, e.fee, e.fee_type,
              e.min_team_size, e.max_team_size, e.capacity, e.is_open,
              e.event_date, e.venue, c.slug AS category_slug
       FROM events e
       JOIN categories c ON c.id = e.category_id
       WHERE e.is_archived = 0
         AND c.slug IN ('technical', 'non-technical', 'workshops', 'online', 'flagship')
       ORDER BY c.slug, e.event_date, e.title`,
    ).all<{
      id: number;
      title: string;
      slug: string;
      fee: number;
      fee_type: string;
      min_team_size: number;
      max_team_size: number;
      capacity: number | null;
      is_open: number;
      event_date: string;
      venue: string;
      category_slug: string;
    }>(),
  ]);
  type PublicEvent = Omit<
    NonNullable<typeof eventResult.results>[number],
    'category_slug'
  >;
  const events: Record<string, PublicEvent[]> = {
    technical: [],
    non_technical: [],
    workshops: [],
    online: [],
    flagship: [],
  };
  for (const { category_slug: category, ...event } of eventResult.results ?? []) {
    const group = category === 'non-technical' ? 'non_technical' : category;
    events[group]?.push(event);
  }

  c.header('Cache-Control', 'public, max-age=20');
  return c.json({
    status: settings.status,
    forms: settings.forms,
    prices: settings.prices,
    active_qr: activeQr ?? null,
    events,
  });
});

registrationRoutes.post('/api/participants/lookup', async (c) => {
  let body: { email?: unknown; phone?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }
  const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
  const phone = typeof body.phone === 'string' ? normalizePhone(body.phone) : '';
  if (!email || !phone) {
    return c.json({ error: 'Email and phone are required.' }, 400);
  }

  const participant = await c.env.DB.prepare(
    `SELECT id, cryptera_id, name, email, phone, college, department,
            year_of_study
     FROM participants
     WHERE email = ? AND phone = ?
     LIMIT 1`,
  )
    .bind(email, phone)
    .first<{
      id: number;
      cryptera_id: string | null;
      name: string;
      email: string;
      phone: string;
      college: string;
      department: string;
      year_of_study: string;
    }>();
  if (!participant) return c.json({ error: 'Participant not found.' }, 404);

  const registrations = await c.env.DB.prepare(
    `SELECT r.order_code, r.track, r.pass_name, r.expected_amount,
            r.payment_status, r.created_at
     FROM registration_members rm
     JOIN registrations r ON r.id = rm.registration_id
     WHERE rm.participant_id = ?
     ORDER BY r.created_at DESC, r.id DESC`,
  )
    .bind(participant.id)
    .all();

  return c.json({
    participant: {
      cryptera_id: participant.cryptera_id,
      name: participant.name,
      email: participant.email,
      phone: participant.phone,
      college: participant.college,
      department: participant.department,
      year_of_study: participant.year_of_study,
    },
    registrations: registrations.results ?? [],
  });
});

registrationRoutes.post('/api/registrations/pass', async (c) => {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: 'Invalid multipart/form-data body.' }, 400);
  }

  const trackValue = textField(form, 'track');
  if (trackValue !== 'tech' && trackValue !== 'nontech' && trackValue !== 'general') {
    return c.json({ error: 'Track must be tech, nontech, or general.' }, 400);
  }
  const track: PassTrack = trackValue;
  const settings = await readRegistrationSettings(c.env.DB);
  const gateError = registrationGateError(
    settings.values,
    FORM_SETTING_KEYS[track],
  );
  if (gateError) return c.json({ error: gateError }, 403);

  const participantFields = parseParticipantFields(form);
  if ('error' in participantFields) {
    return c.json({ error: participantFields.error }, 400);
  }
  const transaction = parseTransactionId(form);
  if ('error' in transaction) {
    return c.json({ error: transaction.error }, 400);
  }
  const selected = parseStringArray(
    textField(form, 'selected_events'),
    'selected_events',
    true,
  );
  const heardFrom = parseStringArray(
    textField(form, 'heard_from'),
    'heard_from',
    false,
  );
  const referralCode = textField(form, 'referral_code');
  const receipt = form.get('receipt');
  if (selected.error) return c.json({ error: selected.error }, 400);
  if (heardFrom.error) return c.json({ error: heardFrom.error }, 400);
  const invalidReceipt = receiptError(receipt);
  if (invalidReceipt) return c.json({ error: invalidReceipt }, 400);
  if (!(receipt instanceof File)) return c.json({ error: 'Receipt image is required.' }, 400);

  const expectedAmount = settings.prices[track];
  if (!Number.isSafeInteger(expectedAmount) || expectedAmount <= 0) {
    return c.json({ error: `Pass price for ${track} is not configured.` }, 503);
  }
  const activeQr = await c.env.DB.prepare(
    `SELECT id FROM qr_accounts WHERE is_active = 1 LIMIT 1`,
  ).first<{ id: number }>();
  if (!activeQr) {
    return c.json({ error: 'Payment is temporarily unavailable; no active QR account is configured.' }, 503);
  }

  const participant = await upsertParticipant(c.env.DB, {
    ...participantFields.participant,
    heard_from: heardFrom.values,
    referral_code: referralCode,
  });
  const uploadResult = await uploadReceipt(c.env, receipt);
  if ('error' in uploadResult) {
    return c.json({ error: uploadResult.error }, 400);
  }
  const saved = await createRegistration(c.env.DB, c.env, {
    participantId: participant.id,
    members: [{ participantId: participant.id, isLeader: true }],
    track,
    passName: PASS_NAME[track],
    selectedEvents: selected.values ?? [],
    expectedAmount,
    transactionRaw: transaction.raw,
    transactionNormalized: transaction.normalized,
    qrAccountId: activeQr.id,
    uploaded: uploadResult.uploaded,
  });

  return c.json(
    {
      ok: true,
      cryptera_id: participant.cryptera_id,
      is_new_participant: participant.is_new,
      order_code: saved.orderCode,
      track,
      pass_name: PASS_NAME[track],
      expected_amount: expectedAmount,
      payment_status: 'pending',
    },
    201,
  );
});

registrationRoutes.post('/api/registrations/workshop', async (c) => {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: 'Invalid multipart/form-data body.' }, 400);
  }
  const settings = await readRegistrationSettings(c.env.DB);
  const gateError = registrationGateError(
    settings.values,
    FORM_SETTING_KEYS.workshop,
  );
  if (gateError) return c.json({ error: gateError }, 403);

  const participantFields = parseParticipantFields(form);
  if ('error' in participantFields) {
    return c.json({ error: participantFields.error }, 400);
  }
  const transaction = parseTransactionId(form);
  if ('error' in transaction) {
    return c.json({ error: transaction.error }, 400);
  }
  const selected = parseStringArray(
    textField(form, 'selected_events'),
    'selected_events',
    true,
  );
  if (selected.error) return c.json({ error: selected.error }, 400);
  const requestedEvents = selected.values ?? [];
  if (requestedEvents.length < 1 || requestedEvents.length > 4) {
    return c.json(
      { error: 'Select between 1 and 4 workshops.' },
      400,
    );
  }
  const events = await getSelectedEventTitles(
    c.env.DB,
    'workshops',
    requestedEvents,
  );
  if ('error' in events) return c.json({ error: events.error }, 400);

  const expectedAmount =
    [
      settings.prices.workshop_1,
      settings.prices.workshop_2,
      settings.prices.workshop_3,
      settings.prices.workshop_4,
    ][events.titles.length - 1];
  if (!Number.isSafeInteger(expectedAmount) || expectedAmount <= 0) {
    return c.json({ error: 'Workshop combo price is not configured.' }, 503);
  }
  const qrAccountId = await getActiveQrId(c.env.DB);
  if (qrAccountId === null) {
    return c.json(
      { error: 'Payment is temporarily unavailable; no active QR account is configured.' },
      503,
    );
  }
  const receipt = form.get('receipt');
  const invalidReceipt = receiptError(receipt);
  if (invalidReceipt) return c.json({ error: invalidReceipt }, 400);
  if (!(receipt instanceof File)) {
    return c.json({ error: 'Receipt image is required.' }, 400);
  }

  const expectationsRaw = textField(form, 'expectations');
  let expectations: unknown = expectationsRaw;
  if (expectationsRaw) {
    try {
      expectations = JSON.parse(expectationsRaw);
    } catch {
      expectations = expectationsRaw;
    }
  }
  const participant = await upsertParticipant(c.env.DB, {
    ...participantFields.participant,
    referral_code: textField(form, 'referral_code'),
  });
  const uploadResult = await uploadReceipt(c.env, receipt);
  if ('error' in uploadResult) {
    return c.json({ error: uploadResult.error }, 400);
  }
  const saved = await createRegistration(c.env.DB, c.env, {
    participantId: participant.id,
    members: [{ participantId: participant.id, isLeader: true }],
    track: 'workshop',
    passName: `Workshop Combo (${events.titles.length})`,
    selectedEvents: events.titles,
    expectedAmount,
    transactionRaw: transaction.raw,
    transactionNormalized: transaction.normalized,
    qrAccountId,
    uploaded: uploadResult.uploaded,
    extraDataJson: JSON.stringify(
      expectationsRaw ? { expectations } : {},
    ),
  });
  return c.json(
    {
      ok: true,
      cryptera_id: participant.cryptera_id,
      is_new_participant: participant.is_new,
      order_code: saved.orderCode,
      track: 'workshop',
      expected_amount: expectedAmount,
      payment_status: 'pending',
    },
    201,
  );
});

registrationRoutes.post('/api/registrations/online', async (c) => {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: 'Invalid multipart/form-data body.' }, 400);
  }
  const settings = await readRegistrationSettings(c.env.DB);
  const gateError = registrationGateError(
    settings.values,
    FORM_SETTING_KEYS.online,
  );
  if (gateError) return c.json({ error: gateError }, 403);

  const participantFields = parseParticipantFields(form);
  if ('error' in participantFields) {
    return c.json({ error: participantFields.error }, 400);
  }
  const transaction = parseTransactionId(form);
  if ('error' in transaction) {
    return c.json({ error: transaction.error }, 400);
  }
  const selected = parseStringArray(
    textField(form, 'selected_events'),
    'selected_events',
    true,
  );
  if (selected.error) return c.json({ error: selected.error }, 400);
  const events = await getSelectedEventTitles(
    c.env.DB,
    'online',
    selected.values ?? [],
  );
  if ('error' in events) return c.json({ error: events.error }, 400);

  const expectedAmount = settings.prices.online;
  if (!Number.isSafeInteger(expectedAmount) || expectedAmount <= 0) {
    return c.json({ error: 'Online registration price is not configured.' }, 503);
  }
  const qrAccountId = await getActiveQrId(c.env.DB);
  if (qrAccountId === null) {
    return c.json(
      { error: 'Payment is temporarily unavailable; no active QR account is configured.' },
      503,
    );
  }
  const receipt = form.get('receipt');
  const invalidReceipt = receiptError(receipt);
  if (invalidReceipt) return c.json({ error: invalidReceipt }, 400);
  if (!(receipt instanceof File)) {
    return c.json({ error: 'Receipt image is required.' }, 400);
  }
  const heardFrom = parseStringArray(
    textField(form, 'heard_from'),
    'heard_from',
    false,
  );
  if (heardFrom.error) return c.json({ error: heardFrom.error }, 400);

  const participant = await upsertParticipant(c.env.DB, {
    ...participantFields.participant,
    heard_from: heardFrom.values,
    referral_code: textField(form, 'referral_code'),
  });
  const uploadResult = await uploadReceipt(c.env, receipt);
  if ('error' in uploadResult) {
    return c.json({ error: uploadResult.error }, 400);
  }
  const saved = await createRegistration(c.env.DB, c.env, {
    participantId: participant.id,
    members: [{ participantId: participant.id, isLeader: true }],
    track: 'online',
    passName: 'Online Events Pass',
    selectedEvents: events.titles,
    expectedAmount,
    transactionRaw: transaction.raw,
    transactionNormalized: transaction.normalized,
    qrAccountId,
    uploaded: uploadResult.uploaded,
  });
  return c.json(
    {
      ok: true,
      cryptera_id: participant.cryptera_id,
      is_new_participant: participant.is_new,
      order_code: saved.orderCode,
      track: 'online',
      expected_amount: expectedAmount,
      payment_status: 'pending',
    },
    201,
  );
});

registrationRoutes.post('/api/registrations/flagship', async (c) => {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: 'Invalid multipart/form-data body.' }, 400);
  }
  const settings = await readRegistrationSettings(c.env.DB);
  const gateError = registrationGateError(
    settings.values,
    FORM_SETTING_KEYS.flagship,
  );
  if (gateError) return c.json({ error: gateError }, 403);

  const participantFields = parseParticipantFields(form);
  if ('error' in participantFields) {
    return c.json({ error: participantFields.error }, 400);
  }
  const eventSlug = textField(form, 'event_slug').toLowerCase();
  if (!eventSlug) return c.json({ error: 'event_slug is required.' }, 400);
  const event = await c.env.DB.prepare(
    `SELECT e.id, e.title, e.slug, e.fee, e.fee_type,
            e.min_team_size, e.max_team_size, e.is_open
     FROM events e
     JOIN categories c ON c.id = e.category_id
     WHERE e.slug = ? AND c.slug = 'flagship' AND e.is_archived = 0
     LIMIT 1`,
  )
    .bind(eventSlug)
    .first<{
      id: number;
      title: string;
      slug: string;
      fee: number;
      fee_type: 'per_person' | 'per_team';
      min_team_size: number;
      max_team_size: number;
      is_open: number;
    }>();
  if (!event) return c.json({ error: 'Flagship event not found.' }, 404);
  if (event.is_open !== 1) {
    return c.json({ error: 'This flagship event is closed for registration.' }, 403);
  }

  const parsedTeammates = parseTeammates(textField(form, 'teammates'));
  if ('error' in parsedTeammates) {
    return c.json({ error: parsedTeammates.error }, 400);
  }
  const leader = participantFields.participant;
  const members = [leader, ...parsedTeammates.teammates];
  const totalTeamSize = members.length;
  if (
    totalTeamSize < event.min_team_size ||
    totalTeamSize > event.max_team_size
  ) {
    return c.json(
      {
        error: `Team size for ${event.title} must be between ${event.min_team_size} and ${event.max_team_size}.`,
      },
      400,
    );
  }
  const uniqueEmails = new Set(members.map((member) => normalizeEmail(member.email)));
  if (uniqueEmails.size !== members.length) {
    return c.json(
      { error: 'A participant email cannot appear more than once in this team.' },
      400,
    );
  }
  const transaction = parseTransactionId(form);
  if ('error' in transaction) {
    return c.json({ error: transaction.error }, 400);
  }
  const receipt = form.get('receipt');
  const invalidReceipt = receiptError(receipt);
  if (invalidReceipt) return c.json({ error: invalidReceipt }, 400);
  if (!(receipt instanceof File)) {
    return c.json({ error: 'Receipt image is required.' }, 400);
  }
  if (
    !Number.isSafeInteger(event.fee) ||
    event.fee < 0 ||
    (event.fee_type !== 'per_person' && event.fee_type !== 'per_team')
  ) {
    return c.json({ error: 'Flagship event fee is not configured correctly.' }, 503);
  }
  const expectedAmount =
    event.fee_type === 'per_person'
      ? event.fee * totalTeamSize
      : event.fee;
  if (!Number.isSafeInteger(expectedAmount)) {
    return c.json({ error: 'Flagship event fee is outside the supported range.' }, 503);
  }
  const qrAccountId = await getActiveQrId(c.env.DB);
  if (qrAccountId === null) {
    return c.json(
      { error: 'Payment is temporarily unavailable; no active QR account is configured.' },
      503,
    );
  }

  const heardFrom = parseStringArray(
    textField(form, 'heard_from'),
    'heard_from',
    false,
  );
  if (heardFrom.error) return c.json({ error: heardFrom.error }, 400);
  const referralCode = textField(form, 'referral_code');
  const teamName = textField(form, 'team_name');
  const extraNotes = textField(form, 'extra_notes');

  const participantResults: Array<{
    participant: Awaited<ReturnType<typeof upsertParticipant>>;
    input: ParticipantInput;
    isLeader: boolean;
  }> = [];
  for (const [index, member] of members.entries()) {
    const saved = await upsertParticipant(c.env.DB, {
      ...member,
      ...(index === 0
        ? { heard_from: heardFrom.values, referral_code: referralCode }
        : {}),
    });
    participantResults.push({
      participant: saved,
      input: member,
      isLeader: index === 0,
    });
  }
  const uploadResult = await uploadReceipt(c.env, receipt);
  if ('error' in uploadResult) {
    return c.json({ error: uploadResult.error }, 400);
  }
  const leaderResult = participantResults[0];
  if (!leaderResult) throw new Error('Flagship registration has no team leader.');
  const responseMembers = participantResults.map((item) => ({
    name: item.input.name,
    email: normalizeEmail(item.input.email),
    cryptera_id: item.participant.cryptera_id,
    is_new: item.participant.is_new,
    is_leader: item.isLeader,
  }));
  const saved = await createRegistration(c.env.DB, c.env, {
    participantId: leaderResult.participant.id,
    members: participantResults.map((item) => ({
      participantId: item.participant.id,
      isLeader: item.isLeader,
    })),
    track: 'flagship',
    passName: event.title,
    selectedEvents: [event.title],
    expectedAmount,
    transactionRaw: transaction.raw,
    transactionNormalized: transaction.normalized,
    qrAccountId,
    uploaded: uploadResult.uploaded,
    teamName,
    teamMembersJson: JSON.stringify(
      responseMembers.map(({ cryptera_id, name, email, is_leader }) => ({
        cryptera_id,
        name,
        email,
        is_leader,
      })),
    ),
    extraDataJson: JSON.stringify(extraNotes ? { extra_notes: extraNotes } : {}),
  });
  return c.json(
    {
      ok: true,
      cryptera_id: leaderResult.participant.cryptera_id,
      order_code: saved.orderCode,
      event_title: event.title,
      team_name: teamName,
      team_members: responseMembers,
      expected_amount: expectedAmount,
      payment_status: 'pending',
    },
    201,
  );
});
