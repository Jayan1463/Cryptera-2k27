import { Hono } from 'hono';
import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types';
import type { Env, Variables } from '../types';
import { requireAuth } from '../lib/auth';
import { hashPassword } from '../lib/crypto';
import { ImageUploadError, validateAndUploadImage } from '../lib/storage';
import { csvResponse, toCsv, type CsvColumn } from '../lib/export';
import {
  BOOLEAN_SETTING_KEYS,
  FORM_SETTING_KEYS,
  PRICE_SETTING_KEYS,
  REGISTRATION_SETTING_KEYS,
  readRegistrationSettings,
} from '../lib/registration-settings';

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

export const suRoutes = new Hono<AppEnv>();

suRoutes.get('/api/status', async (c) => {
  const { status, forms, prices } = await readRegistrationSettings(c.env.DB);
  c.header('Cache-Control', 'public, max-age=15');
  return c.json({ ...status, forms, prices });
});

suRoutes.use('/api/su/*', requireAuth(['su']));

suRoutes.get('/api/su/settings', async (c) => {
  const placeholders = REGISTRATION_SETTING_KEYS.map(() => '?').join(', ');
  const result = await c.env.DB.prepare(
    `SELECT key, value, updated_at
     FROM settings
     WHERE key IN (${placeholders})`,
  )
    .bind(...REGISTRATION_SETTING_KEYS)
    .all();
  return c.json({ settings: result.results });
});

suRoutes.patch('/api/su/settings', async (c) => {
  const actor = c.get('user');
  let body: Record<string, unknown>;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const statements: D1PreparedStatement[] = [];
  const changes: Record<string, string> = {};
  for (const key of BOOLEAN_SETTING_KEYS) {
    const value = body[key];
    if (value !== undefined) {
      if (typeof value !== 'boolean' && value !== 0 && value !== 1) {
        return c.json({ error: `${key} must be true/false or 0/1` }, 400);
      }
      const normalized =
        value === true || value === 1 ? '1' : '0';
      changes[key] = normalized;
      statements.push(
        c.env.DB.prepare(
          `INSERT INTO settings (key, value, updated_by, updated_at)
           VALUES (?, ?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET
             value = excluded.value,
             updated_by = excluded.updated_by,
             updated_at = datetime('now')`,
        ).bind(key, normalized, actor.id),
      );
    }
  }
  for (const key of Object.values(FORM_SETTING_KEYS)) {
    const value = body[key];
    if (value !== undefined) {
      if (value !== 'soon' && value !== 'open' && value !== 'closed') {
        return c.json({ error: `${key} must be soon, open, or closed` }, 400);
      }
      changes[key] = value;
      statements.push(
        c.env.DB.prepare(
          `INSERT INTO settings (key, value, updated_by, updated_at)
           VALUES (?, ?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET
             value = excluded.value,
             updated_by = excluded.updated_by,
             updated_at = datetime('now')`,
        ).bind(key, value, actor.id),
      );
    }
  }
  for (const key of Object.values(PRICE_SETTING_KEYS)) {
    const value = body[key];
    if (value !== undefined) {
      if (
        typeof value !== 'string' ||
        !/^\d+$/.test(value) ||
        !Number.isSafeInteger(Number(value)) ||
        Number(value) <= 0
      ) {
        return c.json({ error: `${key} must be a positive integer string` }, 400);
      }
      changes[key] = value;
      statements.push(
        c.env.DB.prepare(
          `INSERT INTO settings (key, value, updated_by, updated_at)
           VALUES (?, ?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET
             value = excluded.value,
             updated_by = excluded.updated_by,
             updated_at = datetime('now')`,
        ).bind(key, value, actor.id),
      );
    }
  }
  if (statements.length === 0) {
    return c.json({ error: 'No supported settings supplied' }, 400);
  }
  await c.env.DB.batch(statements);
  await audit(
    c.env.DB,
    actor.id,
    'operational_settings_updated',
    'settings',
    'bulk',
    changes,
  );
  return c.json({ ok: true, settings: changes });
});

suRoutes.get('/api/su/audit-logs', async (c) => {
  const page = Math.max(
    1,
    Number.parseInt(c.req.query('page') ?? '1', 10) || 1,
  );
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(c.req.query('limit') ?? '50', 10) || 50),
  );
  const action = c.req.query('action');
  const actorIdRaw = c.req.query('actor_id');
  const actorId =
    actorIdRaw && Number.isInteger(Number(actorIdRaw))
      ? Number(actorIdRaw)
      : undefined;
  const where: string[] = [];
  const binds: unknown[] = [];
  if (action) {
    where.push('a.action LIKE ?');
    binds.push(`%${action}%`);
  }
  if (actorId !== undefined) {
    where.push('a.actor_id = ?');
    binds.push(actorId);
  }
  const sql =
    `SELECT a.*, u.name AS actor_name, u.designation AS actor_designation
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ? OFFSET ?`;
  const result = await c.env.DB.prepare(sql)
    .bind(...binds, limit, (page - 1) * limit)
    .all();
  return c.json({ audit_logs: result.results, page, limit });
});

suRoutes.get('/api/su/export/csv', async (c) => {
  const actor = c.get('user');
  const dataset = c.req.query('dataset');
  const limit = Math.min(
    1000,
    Math.max(1, Number.parseInt(c.req.query('limit') ?? '100', 10) || 100),
  );
  if (!dataset || !['admins', 'tickets', 'events', 'packages', 'audit_logs'].includes(dataset)) {
    return c.json({ error: 'Invalid dataset' }, 400);
  }

  let sql = '';
  if (dataset === 'admins') {
    sql = `SELECT id, email, name, designation, role, is_active,
                  can_access_vault, can_verify_payment, can_checkin,
                  created_at, updated_at
           FROM users WHERE role = 'admin' LIMIT ?`;
  } else if (dataset === 'tickets') {
    sql = `SELECT id, ticket_code, raised_by_type, raised_by_user_id,
                  cryptera_id, category, subject, description, related_ref,
                  status, resolution_note, resolved_by, resolved_at,
                  is_seen_by_su, created_at, updated_at
           FROM support_tickets ORDER BY created_at DESC LIMIT ?`;
  } else if (dataset === 'events') {
    sql = `SELECT * FROM events ORDER BY id DESC LIMIT ?`;
  } else if (dataset === 'packages') {
    sql = `SELECT * FROM packages ORDER BY id DESC LIMIT ?`;
  } else {
    sql = `SELECT id, actor_id, action, target_type, target_id, details, created_at
           FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT ?`;
  }
  const result = await c.env.DB.prepare(sql).bind(limit).all();
  const rows = (result.results ?? []) as Record<string, unknown>[];
  const forbidden = new Set([
    'password_hash',
    'vault_password_hash',
    'value',
  ]);
  const requestedColumns =
    c.req.query('columns')?.split(',').map((item) => item.trim()).filter(Boolean) ?? [];
  let keys = Object.keys(rows[0] ?? {}).filter((key) => !forbidden.has(key));
  if (dataset === 'events' || dataset === 'packages') {
    keys = keys.filter((key) => key !== 'metadata_json');
  }
  if (requestedColumns.length > 0) {
    keys = requestedColumns.filter((key) => keys.includes(key));
  }
  if (keys.length === 0) {
    return c.json({ error: 'No exportable columns selected' }, 400);
  }
  const columns: CsvColumn[] = keys.map((key) => ({ key }));
  await audit(
    c.env.DB,
    actor.id,
    'csv_exported',
    'dataset',
    dataset,
    { limit, columns: keys },
  );
  return csvResponse(
    toCsv(rows, columns),
    `cryptera-${dataset}-${new Date().toISOString().slice(0, 10)}.csv`,
  );
});

suRoutes.get('/api/su/backup', async (c) => {
  const actor = c.get('user');
  const [
    users,
    qrAccounts,
    qrHistory,
    categories,
    events,
    packages,
    packageEvents,
    tickets,
    settings,
    auditLogs,
  ] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, email, name, designation, role, is_active,
              can_access_vault, can_verify_payment, can_checkin,
              created_at, updated_at
       FROM users`,
    ).all(),
    c.env.DB.prepare(`SELECT * FROM qr_accounts`).all(),
    c.env.DB.prepare(`SELECT * FROM qr_history`).all(),
    c.env.DB.prepare(`SELECT * FROM categories`).all(),
    c.env.DB.prepare(`SELECT * FROM events`).all(),
    c.env.DB.prepare(`SELECT * FROM packages`).all(),
    c.env.DB.prepare(`SELECT * FROM package_events`).all(),
    c.env.DB.prepare(`SELECT * FROM support_tickets`).all(),
    c.env.DB.prepare(
      `SELECT key,
              CASE
                WHEN key LIKE '%password%' OR key LIKE '%hash%' THEN '[REDACTED]'
                ELSE value
              END AS value,
              updated_by, updated_at
       FROM settings`,
    ).all(),
    c.env.DB.prepare(`SELECT * FROM audit_logs`).all(),
  ]);
  await audit(
    c.env.DB,
    actor.id,
    'db_backup_exported',
    'database',
    'full',
    {},
  );
  const backup = {
    exported_at: new Date().toISOString(),
    users: users.results,
    qr_accounts: qrAccounts.results,
    qr_history: qrHistory.results,
    categories: categories.results,
    events: events.results,
    packages: packages.results,
    package_events: packageEvents.results,
    support_tickets: tickets.results,
    settings: settings.results,
    audit_logs: auditLogs.results,
  };
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="cryptera-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json"`,
      'Cache-Control': 'no-store',
    },
  });
});

suRoutes.get('/api/su/admins', async (c) => {
  const result = await c.env.DB.prepare(
    `SELECT id, email, name, designation, is_active, can_access_vault,
            can_verify_payment, can_checkin, created_at, updated_at
     FROM users
     WHERE role = 'admin'
     ORDER BY created_at DESC`,
  ).all();
  return c.json({ admins: result.results });
});

suRoutes.post('/api/su/admins', async (c) => {
  const actor = c.get('user');
  let body: {
    email?: unknown;
    name?: unknown;
    designation?: unknown;
    password?: unknown;
    can_access_vault?: unknown;
    can_verify_payment?: unknown;
    can_checkin?: unknown;
    vault_password?: unknown;
  };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const designation =
    typeof body.designation === 'string' ? body.designation.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const canAccessVault =
    typeof body.can_access_vault === 'boolean'
      ? body.can_access_vault
      : false;
  const canVerifyPayment =
    typeof body.can_verify_payment === 'boolean'
      ? body.can_verify_payment
      : false;
  const canCheckin =
    typeof body.can_checkin === 'boolean'
      ? body.can_checkin
      : false;
  const vaultPassword =
    typeof body.vault_password === 'string' && body.vault_password.length >= 8
      ? body.vault_password
      : undefined;
  if (
    typeof body.vault_password === 'string' &&
    body.vault_password.length > 0 &&
    body.vault_password.length < 8
  ) {
    return c.json(
      { error: 'Vault password must be at least 8 characters' },
      400,
    );
  }
  if (!email || !name || !designation) {
    return c.json({ error: 'Email, name, and designation are required' }, 400);
  }
  if (password.length < 6) {
    return c.json({ error: 'Password must be at least 6 characters' }, 400);
  }

  const passwordHash = await hashPassword(password);
  let vaultPasswordHash: string;
  if (vaultPassword) {
    vaultPasswordHash = await hashPassword(vaultPassword);
  } else {
    const defaultVault = await c.env.DB.prepare(
      `SELECT value FROM settings WHERE key = 'payment_verify_pw'`,
    ).first<{ value: string }>();
    if (!defaultVault) {
      return c.json(
        { error: 'Default Private Space password is not configured' },
        500,
      );
    }
    vaultPasswordHash = defaultVault.value;
  }
  try {
    const created = await c.env.DB.prepare(
      `INSERT INTO users
       (email, name, designation, role, password_hash, vault_password_hash,
        can_access_vault, can_verify_payment, can_checkin)
       VALUES (?, ?, ?, 'admin', ?, ?, ?, ?, ?)
       RETURNING id, email, name, designation, is_active, can_access_vault,
                 can_verify_payment, can_checkin, created_at, updated_at`,
    )
      .bind(
        email,
        name,
        designation,
        passwordHash,
        vaultPasswordHash,
        canAccessVault ? 1 : 0,
        canVerifyPayment ? 1 : 0,
        canCheckin ? 1 : 0,
      )
      .first();
    if (!created) {
      return c.json({ error: 'Could not create admin' }, 500);
    }
    await audit(c.env.DB, actor.id, 'create_admin', 'user', String(created.id), {
      email,
      name,
      designation,
      can_access_vault: canAccessVault,
      can_verify_payment: canVerifyPayment,
      can_checkin: canCheckin,
    });
    return c.json({ admin: created }, 201);
  } catch (error) {
    if (
      error instanceof Error &&
      /UNIQUE constraint failed|duplicate/i.test(error.message)
    ) {
      return c.json({ error: 'An account with this email already exists' }, 409);
    }
    throw error;
  }
});

suRoutes.patch('/api/su/admins/:id', async (c) => {
  const actor = c.get('user');
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id < 1) {
    return c.json({ error: 'Invalid admin id' }, 400);
  }

  let body: {
    is_active?: unknown;
    password?: unknown;
    can_access_vault?: unknown;
    can_verify_payment?: unknown;
    can_checkin?: unknown;
    vault_password?: unknown;
  };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }
  const isActive =
    body.is_active === 0 || body.is_active === 1 ? body.is_active : undefined;
  const password =
    typeof body.password === 'string' && body.password.length > 0
      ? body.password
      : undefined;
  const canAccessVault =
    typeof body.can_access_vault === 'boolean'
      ? (body.can_access_vault ? 1 : 0)
      : undefined;
  const canVerifyPayment =
    typeof body.can_verify_payment === 'boolean'
      ? (body.can_verify_payment ? 1 : 0)
      : undefined;
  const canCheckin =
    typeof body.can_checkin === 'boolean'
      ? (body.can_checkin ? 1 : 0)
      : undefined;
  const vaultPassword =
    typeof body.vault_password === 'string' && body.vault_password.length > 0
      ? body.vault_password
      : undefined;

  if (
    isActive === undefined &&
    password === undefined &&
    canAccessVault === undefined &&
    canVerifyPayment === undefined &&
    canCheckin === undefined &&
    vaultPassword === undefined
  ) {
    return c.json(
      { error: 'Provide an admin setting to update' },
      400,
    );
  }
  if (password !== undefined && password.length < 6) {
    return c.json({ error: 'Password must be at least 6 characters' }, 400);
  }
  if (vaultPassword !== undefined && vaultPassword.length < 8) {
    return c.json(
      { error: 'Vault password must be at least 8 characters' },
      400,
    );
  }

  const admin = await c.env.DB.prepare(
    `SELECT id, role FROM users WHERE id = ?`,
  )
    .bind(id)
    .first<{ id: number; role: 'admin' | 'su' }>();
  if (!admin || admin.role !== 'admin') {
    return c.json({ error: 'Admin not found' }, 404);
  }

  if (password !== undefined) {
    const passwordHash = await hashPassword(password);
    await c.env.DB.prepare(
      `UPDATE users
       SET password_hash = ?, updated_at = datetime('now')
       WHERE id = ? AND role = 'admin'`,
    )
      .bind(passwordHash, id)
      .run();
  }
  if (vaultPassword !== undefined) {
    const vaultPasswordHash = await hashPassword(vaultPassword);
    await c.env.DB.prepare(
      `UPDATE users
       SET vault_password_hash = ?, updated_at = datetime('now')
       WHERE id = ? AND role = 'admin'`,
    )
      .bind(vaultPasswordHash, id)
      .run();
  }
  if (isActive !== undefined) {
    await c.env.DB.prepare(
      `UPDATE users
       SET is_active = ?, updated_at = datetime('now')
       WHERE id = ? AND role = 'admin'`,
    )
      .bind(isActive, id)
      .run();
    if (isActive === 0) {
      await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?')
        .bind(id)
        .run();
    }
  }
  if (canAccessVault !== undefined) {
    await c.env.DB.prepare(
      `UPDATE users
       SET can_access_vault = ?, updated_at = datetime('now')
       WHERE id = ? AND role = 'admin'`,
    )
      .bind(canAccessVault, id)
      .run();
    if (canAccessVault === 0) {
      await c.env.DB.prepare(
        `UPDATE sessions SET vault_verified_until = NULL WHERE user_id = ?`,
      )
        .bind(id)
        .run();
    }
  }
  if (canVerifyPayment !== undefined) {
    await c.env.DB.prepare(
      `UPDATE users
       SET can_verify_payment = ?, updated_at = datetime('now')
       WHERE id = ? AND role = 'admin'`,
    )
      .bind(canVerifyPayment, id)
      .run();
  }
  if (canCheckin !== undefined) {
    await c.env.DB.prepare(
      `UPDATE users
       SET can_checkin = ?, updated_at = datetime('now')
       WHERE id = ? AND role = 'admin'`,
    )
      .bind(canCheckin, id)
      .run();
  }
  if (
    vaultPassword !== undefined ||
    canVerifyPayment === 0 ||
    canCheckin === 0 ||
    canAccessVault === 0
  ) {
    await c.env.DB.prepare(
      `UPDATE sessions SET vault_verified_until = NULL WHERE user_id = ?`,
    )
      .bind(id)
      .run();
  }

  await audit(c.env.DB, actor.id, 'update_admin', 'user', String(id), {
    is_active: isActive,
    password_reset: password !== undefined,
    can_access_vault: canAccessVault,
    can_verify_payment: canVerifyPayment,
    can_checkin: canCheckin,
    vault_password_reset: vaultPassword !== undefined,
  });

  const updated = await c.env.DB.prepare(
    `SELECT id, email, name, designation, is_active, can_access_vault,
            can_verify_payment, can_checkin, created_at, updated_at
     FROM users
     WHERE id = ? AND role = 'admin'`,
  )
    .bind(id)
    .first();
  return c.json({ admin: updated });
});

suRoutes.post('/api/su/qr', async (c) => {
  const actor = c.get('user');
  let body: FormData;
  try {
    body = await c.req.formData();
  } catch {
    return c.json({ error: 'Invalid multipart/form-data body' }, 400);
  }

  const ownerName =
    typeof body.get('owner_name') === 'string'
      ? String(body.get('owner_name')).trim()
      : '';
  const phone =
    typeof body.get('phone') === 'string'
      ? String(body.get('phone')).trim()
      : '';
  const label =
    typeof body.get('label') === 'string'
      ? String(body.get('label')).trim()
      : '';
  const image = body.get('image');
  if (!ownerName || !phone) {
    return c.json({ error: 'owner_name and phone are required' }, 400);
  }
  if (!(image instanceof File)) {
    return c.json({ error: 'A QR image file is required' }, 400);
  }

  try {
    const uploaded = await validateAndUploadImage(c.env, image, 'qr');
    const activeCount = await c.env.DB.prepare(
      'SELECT COUNT(*) AS count FROM qr_accounts WHERE is_active = 1',
    ).first<{ count: number }>();
    const isActive = activeCount && activeCount.count === 0 ? 1 : 0;

    const created = await c.env.DB.prepare(
      `INSERT INTO qr_accounts
       (owner_name, phone, label, image_url, image_key, is_active, version, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)
       RETURNING id, owner_name, phone, label, image_url, version, is_active, updated_at`,
    )
      .bind(ownerName, phone, label, uploaded.url, uploaded.key, isActive, actor.id)
      .first();
    if (!created) {
      return c.json({ error: 'Could not create QR account' }, 500);
    }

    await c.env.DB.prepare(
      `INSERT INTO qr_history
       (qr_account_id, version, owner_name, phone, image_url, image_key, action, changed_by)
       VALUES (?, 1, ?, ?, ?, ?, 'created', ?)`,
    )
      .bind(created.id, ownerName, phone, uploaded.url, uploaded.key, actor.id)
      .run();
    await audit(c.env.DB, actor.id, 'create_qr', 'qr_account', String(created.id), {
      owner_name: ownerName,
      phone,
      label,
      is_active: isActive,
    });
    return c.json({ qr: created }, 201);
  } catch (error) {
    if (error instanceof ImageUploadError) {
      return c.json({ error: error.message }, 400);
    }
    throw error;
  }
});
