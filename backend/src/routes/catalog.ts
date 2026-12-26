import { Hono, type Context } from 'hono';
import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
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

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const catalogRoutes = new Hono<AppEnv>();

async function publicCatalog(c: Context<AppEnv>) {
  const [categories, events, packages, packageEvents] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, name, slug, sort_order, is_active
       FROM categories WHERE is_active = 1 ORDER BY sort_order, name`,
    ).all(),
    c.env.DB.prepare(
      `SELECT * FROM events WHERE is_archived = 0
       ORDER BY event_date, title`,
    ).all(),
    c.env.DB.prepare(
      `SELECT * FROM packages WHERE is_archived = 0
       ORDER BY name`,
    ).all(),
    c.env.DB.prepare(
      `SELECT pe.package_id, pe.event_id
       FROM package_events pe
       JOIN packages p ON p.id = pe.package_id
       WHERE p.is_archived = 0 AND p.is_open = 1`,
    ).all(),
  ]);
  const eventIdsByPackage = new Map<number, number[]>();
  for (const row of packageEvents.results ?? []) {
    const item = row as { package_id: number; event_id: number };
    const ids = eventIdsByPackage.get(item.package_id) ?? [];
    ids.push(item.event_id);
    eventIdsByPackage.set(item.package_id, ids);
  }
  c.header('Cache-Control', 'public, max-age=60');
  return c.json({
    categories: categories.results,
    events: events.results,
    packages: (packages.results ?? []).map((pkg) => {
      const item = pkg as { id: number; price: number; original_price: number };
      return {
        ...item,
        event_ids: eventIdsByPackage.get(item.id) ?? [],
        original_vs_discounted_price: {
          original_price: item.original_price,
          price: item.price,
        },
      };
    }),
  });
}

catalogRoutes.get('/api/catalog', (c) => publicCatalog(c));

catalogRoutes.get(
  '/api/admin/catalog',
  requireAuth(['admin', 'su']),
  async (c) => {
    const [categories, events, packages, packageEvents] = await Promise.all([
      c.env.DB.prepare(
        `SELECT * FROM categories ORDER BY sort_order, name`,
      ).all(),
      c.env.DB.prepare(
        `SELECT * FROM events ORDER BY is_archived, is_open DESC, title`,
      ).all(),
      c.env.DB.prepare(
        `SELECT * FROM packages ORDER BY is_archived, is_open DESC, name`,
      ).all(),
      c.env.DB.prepare(
        `SELECT package_id, event_id FROM package_events ORDER BY package_id, event_id`,
      ).all(),
    ]);
    const eventIdsByPackage = new Map<number, number[]>();
    for (const row of packageEvents.results ?? []) {
      const item = row as { package_id: number; event_id: number };
      const ids = eventIdsByPackage.get(item.package_id) ?? [];
      ids.push(item.event_id);
      eventIdsByPackage.set(item.package_id, ids);
    }
    return c.json({
      categories: categories.results,
      events: events.results,
      packages: (packages.results ?? []).map((pkg) => {
        const item = pkg as { id: number };
        return { ...item, event_ids: eventIdsByPackage.get(item.id) ?? [] };
      }),
    });
  },
);

catalogRoutes.post(
  '/api/admin/categories',
  requireAuth(['admin', 'su']),
  async (c) => {
    const actor = c.get('user');
    let body: {
      name?: unknown;
      slug?: unknown;
      sort_order?: unknown;
      is_active?: unknown;
    };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) return c.json({ error: 'Category name is required' }, 400);
    const slug =
      typeof body.slug === 'string' && body.slug.trim()
        ? slugify(body.slug)
        : slugify(name);
    const sortOrder =
      typeof body.sort_order === 'number' ? body.sort_order : 0;
    const isActive =
      typeof body.is_active === 'boolean'
        ? (body.is_active ? 1 : 0)
        : 1;
    try {
      const created = await c.env.DB.prepare(
        `INSERT INTO categories (name, slug, sort_order, is_active)
         VALUES (?, ?, ?, ?) RETURNING *`,
      )
        .bind(name, slug, sortOrder, isActive)
        .first();
      await audit(c.env.DB, actor.id, 'category_created', 'category', String(created?.id ?? ''), { name, slug });
      return c.json({ category: created }, 201);
    } catch (error) {
      if (error instanceof Error && /UNIQUE constraint failed/i.test(error.message)) {
        return c.json({ error: 'Category name or slug already exists' }, 409);
      }
      throw error;
    }
  },
);

function eventFields(body: Record<string, unknown>, creating = false) {
  const title =
    typeof body.title === 'string' ? body.title.trim() : '';
  const slug = slugify(
    typeof body.slug === 'string' && body.slug.trim()
      ? body.slug
      : title,
  );
  const categoryId =
    typeof body.category_id === 'number' ? body.category_id : Number(body.category_id);
  return {
    title,
    slug,
    categoryId,
    description: typeof body.description === 'string' ? body.description : '',
    rules: typeof body.rules === 'string' ? body.rules : '',
    fee: typeof body.fee === 'number' ? body.fee : Number(body.fee ?? 0),
    feeType:
      body.fee_type === 'per_team' ? 'per_team' : 'per_person',
    minTeam: typeof body.min_team_size === 'number' ? body.min_team_size : Number(body.min_team_size ?? 1),
    maxTeam: typeof body.max_team_size === 'number' ? body.max_team_size : Number(body.max_team_size ?? 1),
    capacity: body.capacity === null || body.capacity === undefined ? null : Number(body.capacity),
    waitlist: body.waitlist_enabled === true || body.waitlist_enabled === 1 ? 1 : 0,
    isOpen: body.is_open === false || body.is_open === 0 ? 0 : 1,
    isArchived: body.is_archived === true || body.is_archived === 1 ? 1 : 0,
    eventDate: typeof body.event_date === 'string' ? body.event_date : '',
    venue: typeof body.venue === 'string' ? body.venue : '',
  };
}

catalogRoutes.post(
  '/api/admin/events',
  requireAuth(['admin', 'su']),
  async (c) => {
    const actor = c.get('user');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }
    const f = eventFields(body, true);
    if (!f.title || !f.slug || !Number.isInteger(f.categoryId) || f.categoryId < 1) {
      return c.json({ error: 'title and valid category_id are required' }, 400);
    }
    try {
      const created = await c.env.DB.prepare(
        `INSERT INTO events
         (category_id, title, slug, description, rules, fee, fee_type,
          min_team_size, max_team_size, capacity, waitlist_enabled,
          is_open, is_archived, event_date, venue)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         RETURNING *`,
      )
        .bind(
          f.categoryId,
          f.title,
          f.slug,
          f.description,
          f.rules,
          f.fee,
          f.feeType,
          f.minTeam,
          f.maxTeam,
          f.capacity,
          f.waitlist,
          f.isOpen,
          f.isArchived,
          f.eventDate,
          f.venue,
        )
        .first();
      await audit(c.env.DB, actor.id, 'event_created', 'event', String(created?.id ?? ''), { title: f.title });
      return c.json({ event: created }, 201);
    } catch (error) {
      if (error instanceof Error && /UNIQUE constraint failed|FOREIGN KEY constraint failed/i.test(error.message)) {
        return c.json({ error: 'Event slug exists or category is invalid' }, 409);
      }
      throw error;
    }
  },
);

catalogRoutes.patch(
  '/api/admin/events/:id',
  requireAuth(['admin', 'su']),
  async (c) => {
    const actor = c.get('user');
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || id < 1) {
      return c.json({ error: 'Invalid event id' }, 400);
    }
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const allowed: Record<string, { column: string; transform?: (v: unknown) => unknown }> = {
      title: { column: 'title' },
      category_id: { column: 'category_id' },
      description: { column: 'description' },
      rules: { column: 'rules' },
      fee: { column: 'fee' },
      fee_type: { column: 'fee_type' },
      min_team_size: { column: 'min_team_size' },
      max_team_size: { column: 'max_team_size' },
      capacity: { column: 'capacity' },
      waitlist_enabled: { column: 'waitlist_enabled', transform: (v) => v === true || v === 1 ? 1 : 0 },
      is_open: { column: 'is_open', transform: (v) => v === false || v === 0 ? 0 : 1 },
      is_archived: { column: 'is_archived', transform: (v) => v === true || v === 1 ? 1 : 0 },
      event_date: { column: 'event_date' },
      venue: { column: 'venue' },
    };
    const set: string[] = [];
    const bind: unknown[] = [];
    for (const [key, spec] of Object.entries(allowed)) {
      if (body[key] !== undefined) {
        let value = spec.transform ? spec.transform(body[key]) : body[key];
        if (key === 'category_id' || key === 'fee' || key === 'min_team_size' || key === 'max_team_size' || key === 'capacity') {
          value = value === null ? null : Number(value);
        }
        set.push(`${spec.column} = ?`);
        bind.push(value);
      }
    }
    if (typeof body.slug === 'string') {
      set.push('slug = ?');
      bind.push(slugify(body.slug));
    }
    if (set.length === 0) {
      return c.json({ error: 'No supported event fields supplied' }, 400);
    }
    set.push(`updated_at = datetime('now')`);
    const updated = await c.env.DB.prepare(
      `UPDATE events SET ${set.join(', ')} WHERE id = ? RETURNING *`,
    )
      .bind(...bind, id)
      .first();
    if (!updated) return c.json({ error: 'Event not found' }, 404);
    await audit(c.env.DB, actor.id, 'event_updated', 'event', String(id), body);
    return c.json({ event: updated });
  },
);

catalogRoutes.post(
  '/api/admin/packages',
  requireAuth(['admin', 'su']),
  async (c) => {
    const actor = c.get('user');
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) return c.json({ error: 'Package name is required' }, 400);
    const slug =
      typeof body.slug === 'string' && body.slug.trim()
        ? slugify(body.slug)
        : slugify(name);
    const eventIds = Array.isArray(body.event_ids)
      ? [...new Set(body.event_ids.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
      : [];
    const fee = typeof body.price === 'number'
      ? body.price
      : Number(body.price ?? 0);
    let original =
      typeof body.original_price === 'number'
        ? body.original_price
        : Number(body.original_price ?? 0);
    if (body.original_price === undefined && eventIds.length > 0) {
      const sumPlaceholders = eventIds.map(() => '?').join(',');
      const sum = await c.env.DB.prepare(
        `SELECT COALESCE(SUM(fee), 0) AS total
         FROM events
         WHERE id IN (${sumPlaceholders})`,
      )
        .bind(...eventIds)
        .first<{ total: number }>();
      original = sum?.total ?? 0;
    }
    const description =
      typeof body.description === 'string' ? body.description : '';
    const isOpen =
      body.is_open === false || body.is_open === 0 ? 0 : 1;
    const isArchived =
      body.is_archived === true || body.is_archived === 1 ? 1 : 0;

    try {
      const created = await c.env.DB.prepare(
        `INSERT INTO packages
         (name, slug, description, price, original_price, is_open, is_archived)
         VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *`,
      )
        .bind(name, slug, description, fee, original, isOpen, isArchived)
        .first<{ id: number }>();
      if (!created) return c.json({ error: 'Could not create package' }, 500);
      const statements = eventIds.map((eventId) =>
        c.env.DB.prepare(
          `INSERT OR IGNORE INTO package_events (package_id, event_id)
           VALUES (?, ?)`,
        ).bind(created.id, eventId),
      );
      if (statements.length > 0) await c.env.DB.batch(statements);
      await audit(c.env.DB, actor.id, 'package_created', 'package', String(created.id), {
        name,
        event_ids: eventIds,
      });
      return c.json({
        package: { ...created, event_ids: eventIds, original_vs_discounted_price: { original_price: original, price: fee } },
      }, 201);
    } catch (error) {
      if (error instanceof Error && /UNIQUE constraint failed/i.test(error.message)) {
        return c.json({ error: 'Package name or slug already exists' }, 409);
      }
      throw error;
    }
  },
);

catalogRoutes.patch(
  '/api/admin/packages/:id',
  requireAuth(['admin', 'su']),
  async (c) => {
    const actor = c.get('user');
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || id < 1) {
      return c.json({ error: 'Invalid package id' }, 400);
    }
    let body: Record<string, unknown>;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const set: string[] = [];
    const bind: unknown[] = [];
    const scalarFields: Record<string, { column: string; transform?: (v: unknown) => unknown }> = {
      name: { column: 'name' },
      description: { column: 'description' },
      price: { column: 'price' },
      original_price: { column: 'original_price' },
      is_open: { column: 'is_open', transform: (v) => v === false || v === 0 ? 0 : 1 },
      is_archived: { column: 'is_archived', transform: (v) => v === true || v === 1 ? 1 : 0 },
    };
    for (const [key, spec] of Object.entries(scalarFields)) {
      if (body[key] !== undefined) {
        const value = spec.transform
          ? spec.transform(body[key])
          : key === 'price' || key === 'original_price'
            ? Number(body[key])
            : body[key];
        set.push(`${spec.column} = ?`);
        bind.push(value);
      }
    }
    if (typeof body.slug === 'string') {
      set.push('slug = ?');
      bind.push(slugify(body.slug));
    }

    let eventIds: number[] | null = null;
    if (Array.isArray(body.event_ids)) {
      eventIds = [...new Set(body.event_ids.map(Number).filter((eventId) => Number.isInteger(eventId) && eventId > 0))];
      if (body.original_price === undefined) {
        if (eventIds.length > 0) {
          const sumPlaceholders = eventIds.map(() => '?').join(',');
          const sum = await c.env.DB.prepare(
            `SELECT COALESCE(SUM(fee), 0) AS total
             FROM events
             WHERE id IN (${sumPlaceholders})`,
          )
            .bind(...eventIds)
            .first<{ total: number }>();
          set.push('original_price = ?');
          bind.push(sum?.total ?? 0);
        } else {
          set.push('original_price = 0');
        }
      }
    }
    set.push(`updated_at = datetime('now')`);

    const statements: D1PreparedStatement[] = [];
    if (set.length > 0) {
      statements.push(
        c.env.DB.prepare(
          `UPDATE packages SET ${set.join(', ')} WHERE id = ?`,
        ).bind(...bind, id),
      );
    }
    if (eventIds !== null) {
      statements.push(c.env.DB.prepare(`DELETE FROM package_events WHERE package_id = ?`).bind(id));
      for (const eventId of eventIds) {
        statements.push(
          c.env.DB.prepare(
            `INSERT INTO package_events (package_id, event_id) VALUES (?, ?)`,
          ).bind(id, eventId),
        );
      }
    }
    if (statements.length === 0) {
      return c.json({ error: 'No supported package fields supplied' }, 400);
    }
    await c.env.DB.batch(statements);
    await audit(c.env.DB, actor.id, 'package_updated', 'package', String(id), {
      fields: body,
      event_ids: eventIds,
    });
    const updated = await c.env.DB.prepare(
      `SELECT * FROM packages WHERE id = ?`,
    )
      .bind(id)
      .first();
    if (!updated) return c.json({ error: 'Package not found' }, 404);
    return c.json({
      package: {
        ...updated,
        event_ids: eventIds ?? (
          await c.env.DB.prepare(
            `SELECT event_id FROM package_events WHERE package_id = ?`,
          ).bind(id).all()
        ).results?.map((row) => (row as { event_id: number }).event_id) ?? [],
      },
    });
  },
);
