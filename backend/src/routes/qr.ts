import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import type { Env, Variables } from '../types';
import { requireAuth } from '../lib/auth';
import { ImageUploadError, validateAndUploadImage } from '../lib/storage';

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

export const qrRoutes = new Hono<AppEnv>();

qrRoutes.get('/api/qr/active', async (c) => {
  const active = await c.env.DB.prepare(
    `SELECT id, owner_name, phone, label, image_url, version, updated_at
     FROM qr_accounts
     WHERE is_active = 1
     LIMIT 1`,
  ).first();

  c.header('Cache-Control', 'public, max-age=30');
  return c.json(active ?? null);
});

qrRoutes.get('/api/qr', requireAuth(['admin', 'su']), async (c) => {
  const result = await c.env.DB.prepare(
    `SELECT q.id, q.owner_name, q.phone, q.label, q.image_url, q.image_key,
            q.is_active, q.version, q.updated_by, q.created_at, q.updated_at,
            u.name AS updated_by_name, u.designation AS updated_by_designation
     FROM qr_accounts q
     LEFT JOIN users u ON u.id = q.updated_by
     ORDER BY q.is_active DESC, q.updated_at DESC, q.id DESC`,
  ).all();
  return c.json({ qr_accounts: result.results });
});

qrRoutes.get(
  '/api/qr/:id/history',
  requireAuth(['admin', 'su']),
  async (c) => {
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || id < 1) {
      return c.json({ error: 'Invalid QR account id' }, 400);
    }

    const result = await c.env.DB.prepare(
      `SELECT h.id, h.qr_account_id, h.version, h.owner_name, h.phone,
              h.image_url, h.image_key, h.action, h.changed_by, h.changed_at,
              u.name AS changer_name, u.designation AS changer_designation
       FROM qr_history h
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.qr_account_id = ?
       ORDER BY h.changed_at DESC, h.id DESC`,
    )
      .bind(id)
      .all();
    return c.json({ history: result.results });
  },
);

qrRoutes.put(
  '/api/qr/:id/image',
  requireAuth(['su']),
  async (c) => {
    const actor = c.get('user');
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || id < 1) {
      return c.json({ error: 'Invalid QR account id' }, 400);
    }

    let body: FormData;
    try {
      body = await c.req.formData();
    } catch {
      return c.json({ error: 'Invalid multipart/form-data body' }, 400);
    }
    const image = body.get('image');
    const expectedVersionRaw = body.get('expected_version');
    const expectedVersion =
      typeof expectedVersionRaw === 'string'
        ? Number(expectedVersionRaw)
        : NaN;
    if (
      !(image instanceof File) ||
      !Number.isInteger(expectedVersion) ||
      expectedVersion < 1
    ) {
      return c.json(
        { error: 'A QR image file and valid expected_version are required' },
        400,
      );
    }

    const latest = await c.env.DB.prepare(
      `SELECT q.*, u.name AS changed_by_name, u.designation AS changed_by_designation
       FROM qr_accounts q
       LEFT JOIN users u ON u.id = q.updated_by
       WHERE q.id = ?`,
    )
      .bind(id)
      .first();
    if (!latest) {
      return c.json({ error: 'QR account not found' }, 404);
    }
    if ((latest as { version: number }).version !== expectedVersion) {
      return c.json(
        { error: 'Conflict', latest, latest_changed_by: (latest as { changed_by_name: string }).changed_by_name ?? null },
        409,
      );
    }

    try {
      const uploaded = await validateAndUploadImage(c.env, image, 'qr');
      const newVersion = expectedVersion + 1;
      const updated = await c.env.DB.prepare(
        `UPDATE qr_accounts
         SET image_url = ?, image_key = ?, version = ?, updated_by = ?,
             updated_at = datetime('now')
         WHERE id = ? AND version = ?`,
      )
        .bind(uploaded.url, uploaded.key, newVersion, actor.id, id, expectedVersion)
        .run();

      if (updated.meta.changes === 0) {
        const conflict = await c.env.DB.prepare(
          `SELECT q.*, u.name AS changed_by_name, u.designation AS changed_by_designation
           FROM qr_accounts q
           LEFT JOIN users u ON u.id = q.updated_by
           WHERE q.id = ?`,
        )
          .bind(id)
          .first();
        return c.json(
          {
            error: 'Conflict',
            latest: conflict,
            latest_changed_by:
              (conflict as { changed_by_name?: string } | null)?.changed_by_name ??
              null,
          },
          409,
        );
      }

      const account = await c.env.DB.prepare(
        `SELECT owner_name, phone FROM qr_accounts WHERE id = ?`,
      )
        .bind(id)
        .first<{ owner_name: string; phone: string }>();
      if (!account) {
        return c.json({ error: 'QR account not found after update' }, 500);
      }

      await c.env.DB.prepare(
        `INSERT INTO qr_history
         (qr_account_id, version, owner_name, phone, image_url, image_key, action, changed_by)
         VALUES (?, ?, ?, ?, ?, ?, 'image_replaced', ?)`,
      )
        .bind(id, newVersion, account.owner_name, account.phone, uploaded.url, uploaded.key, actor.id)
        .run();
      await audit(c.env.DB, actor.id, 'replace_qr_image', 'qr_account', String(id), {
        version: newVersion,
      });

      const result = await c.env.DB.prepare(
        `SELECT q.*, u.name AS changed_by_name, u.designation AS changed_by_designation
         FROM qr_accounts q
         LEFT JOIN users u ON u.id = q.updated_by
         WHERE q.id = ?`,
      )
        .bind(id)
        .first();
      return c.json({ qr: result });
    } catch (error) {
      if (error instanceof ImageUploadError) {
        return c.json({ error: error.message }, 400);
      }
      throw error;
    }
  },
);

qrRoutes.post(
  '/api/qr/:id/activate',
  requireAuth(['admin', 'su']),
  async (c) => {
    const actor = c.get('user');
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || id < 1) {
      return c.json({ error: 'Invalid QR account id' }, 400);
    }

    let expectedActiveId: number | undefined;
    try {
      const body = await c.req.json<{ expected_active_id?: unknown }>();
      if (
        body.expected_active_id !== undefined &&
        typeof body.expected_active_id === 'number'
      ) {
        expectedActiveId = body.expected_active_id;
      }
    } catch {
      expectedActiveId = undefined;
    }

    const current = await c.env.DB.prepare(
      `SELECT q.*, u.name AS changed_by_name, u.designation AS changed_by_designation
       FROM qr_accounts q
       LEFT JOIN users u ON u.id = q.updated_by
       WHERE q.is_active = 1
       LIMIT 1`,
    ).first();
    if (
      expectedActiveId !== undefined &&
      (current as { id: number } | null)?.id !== expectedActiveId
    ) {
      return c.json(
        {
          error: 'Conflict',
          current_active: current,
          latest_changed_by:
            (current as { changed_by_name?: string } | null)?.changed_by_name ??
            null,
        },
        409,
      );
    }

    const target = await c.env.DB.prepare(
      `SELECT id, owner_name, phone, image_url, image_key, version
       FROM qr_accounts
       WHERE id = ?`,
    )
      .bind(id)
      .first<{ id: number; owner_name: string; phone: string; image_url: string; image_key: string; version: number }>();
    if (!target) {
      return c.json({ error: 'QR account not found' }, 404);
    }

    await c.env.DB.batch([
      c.env.DB.prepare('UPDATE qr_accounts SET is_active = 0'),
      c.env.DB.prepare(
        `UPDATE qr_accounts
         SET is_active = 1, updated_by = ?, updated_at = datetime('now')
         WHERE id = ?`,
      ).bind(actor.id, id),
      c.env.DB.prepare(
        `INSERT INTO qr_history
         (qr_account_id, version, owner_name, phone, image_url, image_key, action, changed_by)
         VALUES (?, ?, ?, ?, ?, ?, 'activated', ?)`,
      ).bind(id, target.version, target.owner_name, target.phone, target.image_url, target.image_key, actor.id),
    ]);
    await audit(c.env.DB, actor.id, 'activate_qr', 'qr_account', String(id), {
      previous_active_id: (current as { id?: number } | null)?.id ?? null,
    });

    const active = await c.env.DB.prepare(
      `SELECT q.*, u.name AS changed_by_name, u.designation AS changed_by_designation
       FROM qr_accounts q
       LEFT JOIN users u ON u.id = q.updated_by
       WHERE q.id = ?`,
    )
      .bind(id)
      .first();
    return c.json({ qr: active });
  },
);
