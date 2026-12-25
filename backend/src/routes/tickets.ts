import { Hono, type Context } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import type { Env, Variables } from '../types';
import { requireAuth } from '../lib/auth';

type AppEnv = { Bindings: Env; Variables: Variables };

async function audit(
  db: D1Database,
  actorId: number,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown>,
) {
  await db.prepare(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?)`,
  )
    .bind(actorId, action, targetType, targetId, JSON.stringify(details))
    .run();
}

function boundedPagination(c: Context<AppEnv>, defaultLimit: number, maxLimit: number) {
  const pageRaw = c.req.query('page');
  const limitRaw = c.req.query('limit');
  const page = Math.max(1, Number.parseInt(pageRaw ?? '1', 10) || 1);
  const requested = Number.parseInt(limitRaw ?? String(defaultLimit), 10);
  const limit = Math.min(maxLimit, Math.max(1, requested || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export const ticketRoutes = new Hono<AppEnv>();

ticketRoutes.post(
  '/api/tickets',
  requireAuth(['admin', 'su']),
  async (c) => {
    const actor = c.get('user');
    let body: {
      category?: unknown;
      subject?: unknown;
      description?: unknown;
      cryptera_id?: unknown;
      related_ref?: unknown;
    };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }
    const allowedCategories = new Set([
      'duplicate_txn',
      'uncheck_payment',
      'uncheck_checkin',
      'edit_txn',
      'general',
    ]);
    const category = typeof body.category === 'string' ? body.category : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';
    const crypteraId =
      typeof body.cryptera_id === 'string' ? body.cryptera_id.trim() : '';
    const relatedRef =
      typeof body.related_ref === 'string' ? body.related_ref.trim() : '';
    if (!allowedCategories.has(category) || !subject || !description) {
      return c.json(
        { error: 'Valid category, subject, and description are required' },
        400,
      );
    }

    const random = crypto.getRandomValues(new Uint8Array(4));
    const suffix = Array.from(random, (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
    const ticketCode = `TKT-${Date.now().toString(36).toUpperCase()}-${suffix.toUpperCase()}`;
    const created = await c.env.DB.prepare(
      `INSERT INTO support_tickets
       (ticket_code, raised_by_type, raised_by_user_id, cryptera_id, category,
        subject, description, related_ref, status, is_seen_by_su)
       VALUES (?, 'admin', ?, ?, ?, ?, ?, ?, 'open', 0)
       RETURNING *`,
    )
      .bind(
        ticketCode,
        actor.id,
        crypteraId,
        category,
        subject,
        description,
        relatedRef,
      )
      .first();
    await audit(
      c.env.DB,
      actor.id,
      'ticket_created',
      'support_ticket',
      String(created?.id ?? ticketCode),
      { ticket_code: ticketCode, category },
    );
    return c.json({ ticket: created }, 201);
  },
);

ticketRoutes.get(
  '/api/tickets/mine',
  requireAuth(['admin', 'su']),
  async (c) => {
    const actor = c.get('user');
    const { page, limit, offset } = boundedPagination(c, 20, 50);
    const result = await c.env.DB.prepare(
      `SELECT * FROM support_tickets
       WHERE raised_by_user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
      .bind(actor.id, limit, offset)
      .all();
    return c.json({ tickets: result.results, page, limit });
  },
);

ticketRoutes.get(
  '/api/su/tickets/unread-count',
  requireAuth(['su']),
  async (c) => {
    const result = await c.env.DB.prepare(
      `SELECT
         SUM(CASE WHEN is_seen_by_su = 0 THEN 1 ELSE 0 END) AS unread_count,
         SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_count
       FROM support_tickets`,
    ).first<{ unread_count: number; open_count: number }>();
    return c.json({
      unread_count: result?.unread_count ?? 0,
      open_count: result?.open_count ?? 0,
    });
  },
);

ticketRoutes.get('/api/su/tickets', requireAuth(['su']), async (c) => {
  const { page, limit, offset } = boundedPagination(c, 25, 100);
  const status = c.req.query('status');
  const category = c.req.query('category');
  const allowedStatuses = new Set(['open', 'in_progress', 'resolved', 'rejected']);
  const allowedCategories = new Set([
    'duplicate_txn',
    'uncheck_payment',
    'uncheck_checkin',
    'edit_txn',
    'general',
  ]);
  const where: string[] = [];
  const binds: unknown[] = [];
  if (status && allowedStatuses.has(status)) {
    where.push('t.status = ?');
    binds.push(status);
  }
  if (category && allowedCategories.has(category)) {
    where.push('t.category = ?');
    binds.push(category);
  }
  const sql =
    `SELECT t.*, u.name AS raised_by_name, u.designation AS raised_by_designation
     FROM support_tickets t
     LEFT JOIN users u ON u.id = t.raised_by_user_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY t.created_at DESC, t.id DESC
     LIMIT ? OFFSET ?`;
  const result = await c.env.DB.prepare(sql)
    .bind(...binds, limit, offset)
    .all();
  return c.json({ tickets: result.results, page, limit });
});

ticketRoutes.patch(
  '/api/su/tickets/:id',
  requireAuth(['su']),
  async (c) => {
    const actor = c.get('user');
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || id < 1) {
      return c.json({ error: 'Invalid ticket id' }, 400);
    }
    let body: {
      status?: unknown;
      resolution_note?: unknown;
      is_seen_by_su?: unknown;
    };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }
    const allowedStatuses = new Set([
      'open',
      'in_progress',
      'resolved',
      'rejected',
    ]);
    const status =
      typeof body.status === 'string' && allowedStatuses.has(body.status)
        ? body.status
        : undefined;
    const resolutionNote =
      typeof body.resolution_note === 'string'
        ? body.resolution_note.trim()
        : undefined;
    const seen =
      body.is_seen_by_su === 0 || body.is_seen_by_su === false
        ? 0
        : 1;

    if (!status && resolutionNote === undefined && body.is_seen_by_su === undefined) {
      return c.json({ error: 'No ticket changes supplied' }, 400);
    }
    const terminal = status === 'resolved' || status === 'rejected';
    await c.env.DB.prepare(
      `UPDATE support_tickets
       SET status = COALESCE(?, status),
           resolution_note = COALESCE(?, resolution_note),
           is_seen_by_su = ?,
           resolved_by = CASE WHEN ? = 1 THEN ? ELSE resolved_by END,
           resolved_at = CASE WHEN ? = 1 THEN datetime('now') ELSE resolved_at END,
           updated_at = datetime('now')
       WHERE id = ?`,
    )
      .bind(
        status ?? null,
        resolutionNote ?? null,
        seen,
        terminal ? 1 : 0,
        actor.id,
        terminal ? 1 : 0,
        id,
      )
      .run();
    await audit(
      c.env.DB,
      actor.id,
      'ticket_updated',
      'support_ticket',
      String(id),
      { status, resolution_note: resolutionNote, is_seen_by_su: seen },
    );
    const updated = await c.env.DB.prepare(
      `SELECT * FROM support_tickets WHERE id = ?`,
    )
      .bind(id)
      .first();
    if (!updated) return c.json({ error: 'Ticket not found' }, 404);
    return c.json({ ticket: updated });
  },
);
