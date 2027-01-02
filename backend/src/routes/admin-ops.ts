import { Hono, type Context } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import type { Env, Variables } from '../types';
import { requireAuth, requireVaultPermission } from '../lib/auth';
import { csvResponse, toCsv } from '../lib/export';
import { normalizeTxnId } from '../lib/participants';

type AppEnv = { Bindings: Env; Variables: Variables };
type QueryBind = string | number;

const TRACKS = [
  'tech',
  'nontech',
  'general',
  'workshop',
  'online',
  'flagship',
] as const;
const PAYMENT_STATUSES = ['pending', 'verified', 'rejected'] as const;
const EMAIL_STATUSES = ['not_responded', 'exported', 'sent', 'failed'] as const;

const EXPORT_COLUMNS = {
  cryptera_id: 'p.cryptera_id',
  order_code: 'r.order_code',
  name: 'p.name',
  email: 'p.email',
  phone: 'p.phone',
  college: 'p.college',
  department: 'p.department',
  year_of_study: 'p.year_of_study',
  track: 'r.track',
  pass_name: 'r.pass_name',
  selected_events: 'r.selected_events_json',
  team_name: 'r.team_name',
  team_members: 'r.team_members_json',
  expected_amount: 'r.expected_amount',
  txn_id_raw: 'r.txn_id_raw',
  is_duplicate_txn: 'r.is_duplicate_txn',
  payment_status: 'r.payment_status',
  verified_by: 'verifier.name',
  payment_verified_at: 'r.payment_verified_at',
  payment_review_note: 'r.payment_review_note',
  checked_in: 'p.checked_in',
  checked_in_by: 'checkin_user.name',
  checked_in_at: 'p.checked_in_at',
  checkin_note: 'p.checkin_note',
  email_status: 'r.email_status',
  created_at: 'r.created_at',
} as const;

const REGISTRATION_FROM = `
  FROM registrations r
  JOIN participants p ON p.id = r.participant_id
  LEFT JOIN users verifier ON verifier.id = r.payment_verified_by
  LEFT JOIN users email_marker ON email_marker.id = r.email_marked_by
  LEFT JOIN users checkin_user ON checkin_user.id = p.checked_in_by
`;

async function audit(
  db: D1Database,
  actorId: number,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown>,
) {
  await db
    .prepare(
      `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(actorId, action, targetType, targetId, JSON.stringify(details))
    .run();
}

function pagination(
  c: Context<AppEnv>,
  defaultLimit: number,
  maxLimit: number,
): { page: number; limit: number; offset: number } | null {
  const rawPage = c.req.query('page');
  const rawLimit = c.req.query('limit');
  const parsedPage = rawPage === undefined ? 1 : Number(rawPage);
  const parsedLimit = rawLimit === undefined ? defaultLimit : Number(rawLimit);
  if (
    !Number.isSafeInteger(parsedPage) ||
    !Number.isSafeInteger(parsedLimit) ||
    parsedPage < 1 ||
    parsedLimit < 1
  ) {
    return null;
  }
  const limit = Math.min(maxLimit, parsedLimit);
  const offset = (parsedPage - 1) * limit;
  if (!Number.isSafeInteger(offset)) return null;
  return { page: parsedPage, limit, offset };
}

function registrationFilters(
  c: Context<AppEnv>,
  includeCheckedIn: boolean,
): {
  where: string;
  binds: QueryBind[];
  sort: 'ASC' | 'DESC';
  error?: string;
} {
  const clauses: string[] = [];
  const binds: QueryBind[] = [];
  const track = c.req.query('track');
  const paymentStatus = c.req.query('payment_status');
  const emailStatus = c.req.query('email_status');
  const event = c.req.query('event')?.trim();
  const query = c.req.query('q')?.trim();
  const sortValue = c.req.query('sort') ?? 'newest';

  if (track) {
    if (!(TRACKS as readonly string[]).includes(track)) {
      return { where: '', binds, sort: 'DESC', error: 'Invalid track filter.' };
    }
    clauses.push('r.track = ?');
    binds.push(track);
  }
  if (paymentStatus) {
    if (!(PAYMENT_STATUSES as readonly string[]).includes(paymentStatus)) {
      return {
        where: '',
        binds,
        sort: 'DESC',
        error: 'Invalid payment_status filter.',
      };
    }
    clauses.push('r.payment_status = ?');
    binds.push(paymentStatus);
  }
  if (emailStatus) {
    if (!(EMAIL_STATUSES as readonly string[]).includes(emailStatus)) {
      return {
        where: '',
        binds,
        sort: 'DESC',
        error: 'Invalid email_status filter.',
      };
    }
    clauses.push('r.email_status = ?');
    binds.push(emailStatus);
  }
  if (c.req.query('duplicate_only') === '1') {
    clauses.push('r.is_duplicate_txn = 1');
  }
  if (event) {
    clauses.push(
      `(r.pass_name LIKE ? OR r.selected_events_json LIKE ?)`,
    );
    binds.push(`%${event}%`, `%${event}%`);
  }
  if (query) {
    const pattern = `%${query}%`;
    const normalizedTxn = normalizeTxnId(query);
    const fields = [
      'p.cryptera_id LIKE ?',
      'r.order_code LIKE ?',
      'p.name LIKE ?',
      'p.email LIKE ?',
      'p.phone LIKE ?',
    ];
    binds.push(pattern, pattern, pattern, pattern, pattern);
    if (normalizedTxn) {
      fields.push('r.txn_id_norm LIKE ?');
      binds.push(`%${normalizedTxn}%`);
    }
    clauses.push(`(${fields.join(' OR ')})`);
  }
  if (includeCheckedIn) {
    const checkedIn = c.req.query('checked_in');
    if (checkedIn !== undefined) {
      if (checkedIn !== '0' && checkedIn !== '1') {
        return {
          where: '',
          binds,
          sort: 'DESC',
          error: 'checked_in must be 0 or 1.',
        };
      }
      clauses.push('p.checked_in = ?');
      binds.push(Number(checkedIn));
    }
  }
  if (sortValue !== 'newest' && sortValue !== 'oldest') {
    return { where: '', binds, sort: 'DESC', error: 'sort must be newest or oldest.' };
  }
  return {
    where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    binds,
    sort: sortValue === 'oldest' ? 'ASC' : 'DESC',
  };
}

async function jsonBody(
  c: Context<AppEnv>,
): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await c.req.json();
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export const adminOpsRoutes = new Hono<AppEnv>();

adminOpsRoutes.use('/api/admin/*', requireAuth(['admin', 'su']));

adminOpsRoutes.get('/api/admin/stats', async (c) => {
  const [participants, registrations] = await Promise.all([
    c.env.DB.prepare(
      `SELECT COUNT(*) AS total_participants,
              COALESCE(SUM(CASE WHEN checked_in = 1 THEN 1 ELSE 0 END), 0)
                AS checked_in_participants
       FROM participants`,
    ).first<{
      total_participants: number;
      checked_in_participants: number;
    }>(),
    c.env.DB.prepare(
      `SELECT COUNT(*) AS total_registrations,
              COALESCE(SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END), 0)
                AS pending_payments,
              COALESCE(SUM(CASE WHEN payment_status = 'verified' THEN 1 ELSE 0 END), 0)
                AS verified_payments,
              COALESCE(SUM(CASE WHEN payment_status = 'rejected' THEN 1 ELSE 0 END), 0)
                AS rejected_payments,
              COALESCE(SUM(CASE WHEN is_duplicate_txn = 1 THEN 1 ELSE 0 END), 0)
                AS duplicate_txn_rows,
              COALESCE(SUM(CASE WHEN payment_status = 'verified' THEN expected_amount ELSE 0 END), 0)
                AS total_verified_amount,
              COALESCE(SUM(CASE WHEN track = 'tech' THEN 1 ELSE 0 END), 0) AS tech,
              COALESCE(SUM(CASE WHEN track = 'nontech' THEN 1 ELSE 0 END), 0) AS nontech,
              COALESCE(SUM(CASE WHEN track = 'general' THEN 1 ELSE 0 END), 0) AS general,
              COALESCE(SUM(CASE WHEN track = 'workshop' THEN 1 ELSE 0 END), 0) AS workshop,
              COALESCE(SUM(CASE WHEN track = 'online' THEN 1 ELSE 0 END), 0) AS online,
              COALESCE(SUM(CASE WHEN track = 'flagship' THEN 1 ELSE 0 END), 0) AS flagship
       FROM registrations`,
    ).first<{
      total_registrations: number;
      pending_payments: number;
      verified_payments: number;
      rejected_payments: number;
      duplicate_txn_rows: number;
      total_verified_amount: number;
      tech: number;
      nontech: number;
      general: number;
      workshop: number;
      online: number;
      flagship: number;
    }>(),
  ]);
  return c.json({
    total_participants: participants?.total_participants ?? 0,
    checked_in_participants: participants?.checked_in_participants ?? 0,
    total_registrations: registrations?.total_registrations ?? 0,
    pending_payments: registrations?.pending_payments ?? 0,
    verified_payments: registrations?.verified_payments ?? 0,
    rejected_payments: registrations?.rejected_payments ?? 0,
    duplicate_txn_rows: registrations?.duplicate_txn_rows ?? 0,
    total_verified_amount: registrations?.total_verified_amount ?? 0,
    by_track: {
      tech: registrations?.tech ?? 0,
      nontech: registrations?.nontech ?? 0,
      general: registrations?.general ?? 0,
      workshop: registrations?.workshop ?? 0,
      online: registrations?.online ?? 0,
      flagship: registrations?.flagship ?? 0,
    },
  });
});

adminOpsRoutes.get('/api/admin/registrations', async (c) => {
  const pageInfo = pagination(c, 50, 100);
  if (!pageInfo) return c.json({ error: 'Invalid page or limit.' }, 400);
  const filters = registrationFilters(c, false);
  if (filters.error) return c.json({ error: filters.error }, 400);
  const [count, rows] = await Promise.all([
    c.env.DB.prepare(
      `SELECT COUNT(*) AS total ${REGISTRATION_FROM} ${filters.where}`,
    )
      .bind(...filters.binds)
      .first<{ total: number }>(),
    c.env.DB.prepare(
      `SELECT r.id, r.order_code, r.participant_id, r.track, r.pass_name,
              r.selected_events_json, r.team_name, r.team_members_json,
              r.expected_amount, r.txn_id_raw, r.txn_id_norm,
              r.is_duplicate_txn, r.qr_account_id, r.receipt_url,
              r.payment_status, r.payment_verified_by, r.payment_verified_at,
              r.payment_review_note, r.email_status, r.email_marked_by,
              r.email_marked_at, r.version, r.created_at, r.updated_at,
              r.extra_data_json, p.cryptera_id, p.name, p.email, p.phone,
              p.college, p.department, p.year_of_study, p.checked_in,
              verifier.name AS verified_by_name,
              verifier.designation AS verified_by_designation,
              email_marker.name AS email_marked_by_name
       ${REGISTRATION_FROM}
       ${filters.where}
       ORDER BY r.created_at ${filters.sort}, r.id ${filters.sort}
       LIMIT ? OFFSET ?`,
    )
      .bind(...filters.binds, pageInfo.limit, pageInfo.offset)
      .all(),
  ]);
  return c.json({
    items: rows.results ?? [],
    page: pageInfo.page,
    limit: pageInfo.limit,
    total: count?.total ?? 0,
  });
});

adminOpsRoutes.get('/api/admin/registrations/:id/history', async (c) => {
  const id = Number(c.req.param('id'));
  if (!Number.isSafeInteger(id) || id < 1) {
    return c.json({ error: 'Invalid registration id.' }, 400);
  }
  const pageInfo = pagination(c, 50, 100);
  if (!pageInfo) return c.json({ error: 'Invalid page or limit.' }, 400);
  const targetId = String(id);
  const [count, logs] = await Promise.all([
    c.env.DB.prepare(
      `SELECT COUNT(*) AS total FROM audit_logs
       WHERE target_type = 'registration' AND target_id = ?`,
    )
      .bind(targetId)
      .first<{ total: number }>(),
    c.env.DB.prepare(
      `SELECT a.id, a.actor_id, a.action, a.target_type, a.target_id,
              a.details, a.created_at, u.name AS actor_name,
              u.designation AS actor_designation
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       WHERE a.target_type = 'registration' AND a.target_id = ?
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT ? OFFSET ?`,
    )
      .bind(targetId, pageInfo.limit, pageInfo.offset)
      .all(),
  ]);
  return c.json({
    items: logs.results ?? [],
    page: pageInfo.page,
    limit: pageInfo.limit,
    total: count?.total ?? 0,
  });
});

adminOpsRoutes.post(
  '/api/admin/payments/:id/review',
  requireVaultPermission('payment'),
  async (c) => {
    const id = Number(c.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
      return c.json({ error: 'Invalid registration id.' }, 400);
    }
    const body = await jsonBody(c);
    if (!body) return c.json({ error: 'Invalid JSON body.' }, 400);
    if (body.action !== 'verify' && body.action !== 'reject') {
      return c.json({ error: 'action must be verify or reject.' }, 400);
    }
    if (
      typeof body.expected_version !== 'number' ||
      !Number.isSafeInteger(body.expected_version) ||
      body.expected_version < 1
    ) {
      return c.json({ error: 'expected_version must be a positive integer.' }, 400);
    }
    if (
      body.review_note !== undefined &&
      typeof body.review_note !== 'string'
    ) {
      return c.json({ error: 'review_note must be a string.' }, 400);
    }
    const actor = c.get('user');
    const status = body.action === 'verify' ? 'verified' : 'rejected';
    const reviewNote =
      typeof body.review_note === 'string' ? body.review_note.trim() : '';
    let updateChanges = 0;
    try {
      const update = await c.env.DB.prepare(
        `UPDATE registrations
         SET payment_status = ?, payment_verified_by = ?,
             payment_verified_at = datetime('now'), payment_review_note = ?,
             version = version + 1, updated_at = datetime('now')
         WHERE id = ? AND version = ? AND payment_status = 'pending'`,
      )
        .bind(status, actor.id, reviewNote, id, body.expected_version)
        .run();
      updateChanges = update.meta.changes;
    } catch (error) {
      if (
        body.action === 'verify' &&
        error instanceof Error &&
        /uq_reg_verified_txn|UNIQUE constraint failed/i.test(error.message)
      ) {
        return c.json(
          {
            error:
              'Duplicate Transaction ID: another registration with this UTR is already verified. Raise a Support Ticket for SU to resolve.',
          },
          409,
        );
      }
      throw error;
    }
    if (updateChanges === 0) {
      const current = await c.env.DB.prepare(
        `SELECT r.payment_status, r.payment_verified_at, r.version,
                r.payment_verified_by, u.name AS verifier_name
         FROM registrations r
         LEFT JOIN users u ON u.id = r.payment_verified_by
         WHERE r.id = ?`,
      )
        .bind(id)
        .first<{
          payment_status: string;
          payment_verified_at: string | null;
          version: number;
          payment_verified_by: number | null;
          verifier_name: string | null;
        }>();
      if (!current) return c.json({ error: 'Registration not found.' }, 404);
      if (current.payment_status !== 'pending') {
        return c.json(
          {
            error: `Already reviewed by ${current.verifier_name ?? 'an admin'} at ${current.payment_verified_at ?? 'an unknown time'}. Admins cannot overwrite a reviewed payment; only SU can undo it.`,
            payment_status: current.payment_status,
            payment_verified_by: current.payment_verified_by,
            payment_verified_at: current.payment_verified_at,
          },
          409,
        );
      }
      return c.json(
        {
          error: 'Registration changed since it was loaded. Refresh and retry.',
          current_version: current.version,
        },
        409,
      );
    }

    const current = await c.env.DB.prepare(
      `SELECT txn_id_norm, version FROM registrations WHERE id = ?`,
    )
      .bind(id)
      .first<{ txn_id_norm: string; version: number }>();
    await audit(
      c.env.DB,
      actor.id,
      body.action === 'verify' ? 'payment_verified' : 'payment_rejected',
      'registration',
      String(id),
      { review_note: reviewNote, txn_id_norm: current?.txn_id_norm ?? '' },
    );
    return c.json({
      ok: true,
      payment_status: status,
      version: current?.version,
    });
  },
);

adminOpsRoutes.patch(
  '/api/admin/payments/:id/note',
  requireVaultPermission('payment'),
  async (c) => {
    const id = Number(c.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
      return c.json({ error: 'Invalid registration id.' }, 400);
    }
    const body = await jsonBody(c);
    if (!body) return c.json({ error: 'Invalid JSON body.' }, 400);
    const note =
      typeof body.payment_review_note === 'string'
        ? body.payment_review_note.trim()
        : typeof body.review_note === 'string'
          ? body.review_note.trim()
          : undefined;
    if (note === undefined) {
      return c.json({ error: 'payment_review_note must be a string.' }, 400);
    }
    const updated = await c.env.DB.prepare(
      `UPDATE registrations
       SET payment_review_note = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
      .bind(note, id)
      .run();
    if (updated.meta.changes === 0) {
      const exists = await c.env.DB.prepare(
        `SELECT id FROM registrations WHERE id = ?`,
      )
        .bind(id)
        .first();
      if (!exists) return c.json({ error: 'Registration not found.' }, 404);
    }
    await audit(
      c.env.DB,
      c.get('user').id,
      'payment_review_note_updated',
      'registration',
      String(id),
      { payment_review_note: note },
    );
    return c.json({ ok: true, payment_review_note: note });
  },
);

adminOpsRoutes.get(
  '/api/admin/checkin',
  requireVaultPermission('checkin'),
  async (c) => {
    const pageInfo = pagination(c, 50, 100);
    if (!pageInfo) return c.json({ error: 'Invalid page or limit.' }, 400);
    const clauses: string[] = [];
    const binds: QueryBind[] = [];
    const query = c.req.query('q')?.trim();
    const status = c.req.query('status') ?? 'all';
    const verifiedOnly = c.req.query('verified_only');
    if (status !== 'all' && status !== 'checked_in' && status !== 'not_checked_in') {
      return c.json(
        { error: 'status must be all, checked_in, or not_checked_in.' },
        400,
      );
    }
    if (verifiedOnly !== undefined && verifiedOnly !== '1' && verifiedOnly !== '0') {
      return c.json({ error: 'verified_only must be 1 or 0.' }, 400);
    }
    if (status === 'checked_in') clauses.push('p.checked_in = 1');
    if (status === 'not_checked_in') clauses.push('p.checked_in = 0');
    if (verifiedOnly === '1') {
      clauses.push(
        `EXISTS (
           SELECT 1
           FROM registration_members rm
           JOIN registrations vr ON vr.id = rm.registration_id
           WHERE rm.participant_id = p.id AND vr.payment_status = 'verified'
         )`,
      );
    }
    if (query) {
      clauses.push(
        `(p.cryptera_id LIKE ? OR p.name LIKE ? OR p.email LIKE ? OR p.phone LIKE ?)`,
      );
      const pattern = `%${query}%`;
      binds.push(pattern, pattern, pattern, pattern);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [count, participants] = await Promise.all([
      c.env.DB.prepare(
        `SELECT COUNT(*) AS total FROM participants p ${where}`,
      )
        .bind(...binds)
        .first<{ total: number }>(),
      c.env.DB.prepare(
        `SELECT p.id, p.cryptera_id, p.name, p.email, p.phone, p.college,
                p.department, p.year_of_study, p.checked_in,
                checkin_user.name AS checked_in_by_name,
                checkin_user.designation AS checked_in_by_designation,
                p.checked_in_at, p.checkin_note
         FROM participants p
         LEFT JOIN users checkin_user ON checkin_user.id = p.checked_in_by
         ${where}
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT ? OFFSET ?`,
      )
        .bind(...binds, pageInfo.limit, pageInfo.offset)
        .all<{
          id: number;
          cryptera_id: string;
          name: string;
          email: string;
          phone: string;
          college: string;
          department: string;
          year_of_study: string;
          checked_in: number;
          checked_in_by_name: string | null;
          checked_in_by_designation: string | null;
          checked_in_at: string | null;
          checkin_note: string;
        }>(),
    ]);
    const pageParticipants = participants.results ?? [];
    let registrationRows: {
      participant_id: number;
      order_code: string | null;
      track: string;
      pass_name: string;
      selected_events_json: string;
      payment_status: string;
    }[] = [];
    if (pageParticipants.length > 0) {
      const ids = pageParticipants.map((participant) => participant.id);
      registrationRows = (
        await c.env.DB.prepare(
          `SELECT rm.participant_id, r.order_code, r.track, r.pass_name,
                  r.selected_events_json, r.payment_status
           FROM registration_members rm
           JOIN registrations r ON r.id = rm.registration_id
           WHERE rm.participant_id IN (${ids.map(() => '?').join(', ')})
           ORDER BY r.created_at DESC, r.id DESC`,
        )
          .bind(...ids)
          .all<{
            participant_id: number;
            order_code: string | null;
            track: string;
            pass_name: string;
            selected_events_json: string;
            payment_status: string;
          }>()
      ).results ?? [];
    }
    const registrationsByParticipant = new Map<number, typeof registrationRows>();
    for (const registration of registrationRows) {
      const rows = registrationsByParticipant.get(registration.participant_id) ?? [];
      rows.push(registration);
      registrationsByParticipant.set(registration.participant_id, rows);
    }
    return c.json({
      items: pageParticipants.map((participant) => ({
        ...participant,
        registrations: (registrationsByParticipant.get(participant.id) ?? []).map(
          (registration) => ({
            order_code: registration.order_code,
            track: registration.track,
            pass_name: registration.pass_name,
            selected_events_json: registration.selected_events_json,
            payment_status: registration.payment_status,
          }),
        ),
      })),
      page: pageInfo.page,
      limit: pageInfo.limit,
      total: count?.total ?? 0,
    });
  },
);

adminOpsRoutes.post(
  '/api/admin/checkin/:participantId',
  requireVaultPermission('checkin'),
  async (c) => {
    const participantId = Number(c.req.param('participantId'));
    if (!Number.isSafeInteger(participantId) || participantId < 1) {
      return c.json({ error: 'Invalid participant id.' }, 400);
    }
    const raw = await c.req.text();
    let body: Record<string, unknown> = {};
    if (raw.trim()) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return c.json({ error: 'Request body must be an object.' }, 400);
        }
        body = parsed as Record<string, unknown>;
      } catch {
        return c.json({ error: 'Invalid JSON body.' }, 400);
      }
    }
    if (
      body.checkin_note !== undefined &&
      typeof body.checkin_note !== 'string'
    ) {
      return c.json({ error: 'checkin_note must be a string.' }, 400);
    }
    const note =
      typeof body.checkin_note === 'string' ? body.checkin_note.trim() : '';
    const actor = c.get('user');
    const update = await c.env.DB.prepare(
      `UPDATE participants
       SET checked_in = 1, checked_in_by = ?,
           checked_in_at = datetime('now'), checkin_note = ?,
           updated_at = datetime('now')
       WHERE id = ? AND checked_in = 0`,
    )
      .bind(actor.id, note, participantId)
      .run();
    if (update.meta.changes === 0) {
      const current = await c.env.DB.prepare(
        `SELECT p.id, p.checked_in, p.checked_in_at,
                u.name AS checked_in_by_name
         FROM participants p
         LEFT JOIN users u ON u.id = p.checked_in_by
         WHERE p.id = ?`,
      )
        .bind(participantId)
        .first<{
          id: number;
          checked_in: number;
          checked_in_at: string | null;
          checked_in_by_name: string | null;
        }>();
      if (!current) return c.json({ error: 'Participant not found.' }, 404);
      return c.json(
        {
          error: `Already checked in by ${current.checked_in_by_name ?? 'an admin'} at ${current.checked_in_at ?? 'an unknown time'}. Only SU can undo a check-in.`,
          already_checked_in: true,
          checked_in_by: current.checked_in_by_name,
          checked_in_at: current.checked_in_at,
        },
        409,
      );
    }
    await audit(
      c.env.DB,
      actor.id,
      'participant_checked_in',
      'participant',
      String(participantId),
      { checkin_note: note },
    );
    return c.json({ ok: true, checked_in: true, participant_id: participantId });
  },
);

adminOpsRoutes.patch(
  '/api/admin/checkin/:participantId/note',
  requireVaultPermission('checkin'),
  async (c) => {
    const participantId = Number(c.req.param('participantId'));
    if (!Number.isSafeInteger(participantId) || participantId < 1) {
      return c.json({ error: 'Invalid participant id.' }, 400);
    }
    const body = await jsonBody(c);
    if (!body || typeof body.checkin_note !== 'string') {
      return c.json({ error: 'checkin_note is required.' }, 400);
    }
    const note = body.checkin_note.trim();
    const update = await c.env.DB.prepare(
      `UPDATE participants
       SET checkin_note = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
      .bind(note, participantId)
      .run();
    if (update.meta.changes === 0) {
      const exists = await c.env.DB.prepare(
        `SELECT id FROM participants WHERE id = ?`,
      )
        .bind(participantId)
        .first();
      if (!exists) return c.json({ error: 'Participant not found.' }, 404);
    }
    await audit(
      c.env.DB,
      c.get('user').id,
      'participant_checkin_note_updated',
      'participant',
      String(participantId),
      { checkin_note: note },
    );
    return c.json({ ok: true, checkin_note: note });
  },
);

adminOpsRoutes.post('/api/admin/registrations/email-status', async (c) => {
  const body = await jsonBody(c);
  if (!body) return c.json({ error: 'Invalid JSON body.' }, 400);
  if (
    !Array.isArray(body.registration_ids) ||
    body.registration_ids.length < 1 ||
    body.registration_ids.length > 100 ||
    body.registration_ids.some(
      (id) => typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1,
    )
  ) {
    return c.json(
      { error: 'registration_ids must contain 1 to 100 positive integer IDs.' },
      400,
    );
  }
  if (
    typeof body.status !== 'string' ||
    !(EMAIL_STATUSES as readonly string[]).includes(body.status)
  ) {
    return c.json({ error: 'Invalid email status.' }, 400);
  }
  const ids = [...new Set(body.registration_ids as number[])];
  const placeholders = ids.map(() => '?').join(', ');
  const result = await c.env.DB.prepare(
    `UPDATE registrations
     SET email_status = ?, email_marked_by = ?,
         email_marked_at = datetime('now'), updated_at = datetime('now')
     WHERE id IN (${placeholders})`,
  )
    .bind(body.status, c.get('user').id, ...ids)
    .run();
  await audit(
    c.env.DB,
    c.get('user').id,
    'registration_email_status_updated',
    'registration',
    'batch',
    { registration_ids: ids, status: body.status, updated_count: result.meta.changes },
  );
  return c.json({ ok: true, updated_count: result.meta.changes });
});

adminOpsRoutes.get('/api/admin/export', async (c) => {
  const format = c.req.query('format') ?? 'csv';
  if (format !== 'csv' && format !== 'json') {
    return c.json({ error: 'format must be csv or json.' }, 400);
  }
  const limitRaw = c.req.query('limit');
  const offsetRaw = c.req.query('offset');
  const parsedLimit = limitRaw === undefined ? 100 : Number(limitRaw);
  const offset = offsetRaw === undefined ? 0 : Number(offsetRaw);
  if (
    !Number.isSafeInteger(parsedLimit) ||
    parsedLimit < 1 ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) {
    return c.json({ error: 'limit and offset must be valid non-negative integers.' }, 400);
  }
  const limit = Math.min(1000, parsedLimit);
  const filters = registrationFilters(c, true);
  if (filters.error) return c.json({ error: filters.error }, 400);
  const requestedColumns = c.req.query('columns');
  const allColumns = Object.keys(EXPORT_COLUMNS) as (keyof typeof EXPORT_COLUMNS)[];
  let columns = allColumns;
  if (requestedColumns !== undefined) {
    columns = requestedColumns
      .split(',')
      .map((column) => column.trim())
      .filter(Boolean) as (keyof typeof EXPORT_COLUMNS)[];
    if (
      columns.length === 0 ||
      columns.some(
        (column) =>
          !Object.prototype.hasOwnProperty.call(EXPORT_COLUMNS, column),
      )
    ) {
      return c.json({ error: 'columns contains no valid export columns.' }, 400);
    }
    columns = [...new Set(columns)];
  }
  const projection = columns
    .map((column) => `${EXPORT_COLUMNS[column]} AS "${column}"`)
    .join(', ');
  const [count, rows] = await Promise.all([
    c.env.DB.prepare(
      `SELECT COUNT(*) AS total ${REGISTRATION_FROM} ${filters.where}`,
    )
      .bind(...filters.binds)
      .first<{ total: number }>(),
    c.env.DB.prepare(
      `SELECT ${projection}
       ${REGISTRATION_FROM}
       ${filters.where}
       ORDER BY r.created_at ${filters.sort}, r.id ${filters.sort}
       LIMIT ? OFFSET ?`,
    )
      .bind(...filters.binds, limit, offset)
      .all<Record<string, unknown>>(),
  ]);
  const resultRows = rows.results ?? [];
  const total = count?.total ?? 0;
  if (format === 'json') return c.json({ columns, rows: resultRows, total });
  const csvColumns = columns.map((key) => ({ key }));
  return csvResponse(
    toCsv(resultRows, csvColumns),
    `cryptera-registrations-${new Date().toISOString().slice(0, 10)}.csv`,
  );
});
