import { Hono, type Context } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import type { AuthUser, Env, Variables } from '../types';
import { clearSessionCookie, createSession, requireAuth } from '../lib/auth';
import { hashPassword, sha256Hex, verifyPassword } from '../lib/crypto';
import { getCookie, deleteCookie } from 'hono/cookie';

type AppEnv = { Bindings: Env; Variables: Variables };

async function audit(
  db: D1Database,
  actorId: number | null,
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

async function login(
  c: Context<AppEnv>,
  expectedRole: 'su' | 'admin',
) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) {
    return c.json({ error: 'Email and password are required' }, 400);
  }

  const user = await c.env.DB.prepare(
    `SELECT id, email, name, designation, role, password_hash, is_active,
            can_access_vault, can_verify_payment, can_checkin, vault_password_hash
     FROM users WHERE email = ?`,
  )
    .bind(email)
    .first<AuthUser & { password_hash: string }>();

  if (
    !user ||
    user.role !== expectedRole ||
    user.is_active !== 1 ||
    !(await verifyPassword(password, user.password_hash))
  ) {
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  await createSession(c, user);
  await audit(c.env.DB, user.id, 'login', 'user', String(user.id), {
    role: expectedRole,
  });
  return c.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      designation: user.designation,
      role: user.role,
      can_access_vault: user.can_access_vault === 1,
      vault_unlocked: user.role === 'su',
      can_verify_payment: user.role === 'su' || user.can_verify_payment === 1,
      can_checkin: user.role === 'su' || user.can_checkin === 1,
    },
  });
}

export const authRoutes = new Hono<AppEnv>();

authRoutes.post('/api/su/login', (c) => login(c, 'su'));
authRoutes.post('/api/admin/login', (c) => login(c, 'admin'));

authRoutes.post('/api/auth/logout', async (c) => {
  const token = getCookie(c, 'cryptera_session');
  if (token) {
    const tokenHash = await sha256Hex(token);
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?')
      .bind(tokenHash)
      .run();
  }
  deleteCookie(c, 'cryptera_session', { path: '/' });
  return c.json({ success: true });
});

authRoutes.get('/api/auth/me', requireAuth(['admin', 'su']), (c) => {
  const user = c.get('user');
  const vaultExpires =
    typeof user.vault_verified_until === 'string'
      ? new Date(user.vault_verified_until.replace(' ', 'T') + 'Z').getTime()
      : 0;
  const vaultUnlocked =
    user.role === 'su' ||
    (user.can_access_vault === 1 &&
      vaultExpires > Date.now());
  return c.json({
    id: user.id,
    email: user.email,
    name: user.name,
    designation: user.designation,
    role: user.role,
    can_access_vault: user.role === 'su' || user.can_access_vault === 1,
    vault_unlocked: vaultUnlocked,
    can_verify_payment: user.role === 'su' || user.can_verify_payment === 1,
    can_checkin: user.role === 'su' || user.can_checkin === 1,
  });
});

authRoutes.post(
  '/api/admin/vault/unlock',
  requireAuth(['admin']),
  async (c) => {
    const user = c.get('user');
    if (
      user.can_verify_payment !== 1 &&
      user.can_checkin !== 1
    ) {
      return c.json({ error: 'Private space locked or unauthorized' }, 403);
    }

    let body: { password?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }
    const password = typeof body.password === 'string' ? body.password : '';
    const ownUser = await c.env.DB.prepare(
      `SELECT vault_password_hash FROM users WHERE id = ?`,
    )
      .bind(user.id)
      .first<{ vault_password_hash: string | null }>();
    if (
      !ownUser?.vault_password_hash ||
      !(await verifyPassword(password, ownUser.vault_password_hash))
    ) {
      return c.json({ error: 'Invalid private space password' }, 401);
    }

    const token = getCookie(c, 'cryptera_session');
    if (!token) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    const tokenHash = await sha256Hex(token);
    await c.env.DB.prepare(
      `UPDATE sessions
       SET vault_verified_until = datetime('now', '+2 hours')
       WHERE token_hash = ?`,
    )
      .bind(tokenHash)
      .run();
    await audit(c.env.DB, user.id, 'vault_unlock', 'session', String(user.id), {});
    return c.json({ ok: true, vault_unlocked: true });
  },
);

authRoutes.post(
  '/api/admin/vault/lock',
  requireAuth(['admin']),
  async (c) => {
    const user = c.get('user');
    const token = getCookie(c, 'cryptera_session');
    if (!token) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    const tokenHash = await sha256Hex(token);
    await c.env.DB.prepare(
      `UPDATE sessions SET vault_verified_until = NULL WHERE token_hash = ?`,
    )
      .bind(tokenHash)
      .run();
    await audit(c.env.DB, user.id, 'vault_lock', 'session', String(user.id), {});
    return c.json({ ok: true, vault_unlocked: false });
  },
);

authRoutes.post(
  '/api/auth/change-password',
  requireAuth(['admin', 'su']),
  async (c) => {
    const user = c.get('user');
    let body: { current_password?: unknown; new_password?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }

    const currentPassword =
      typeof body.current_password === 'string' ? body.current_password : '';
    const newPassword =
      typeof body.new_password === 'string' ? body.new_password : '';
    if (newPassword.length < 8) {
      return c.json({ error: 'New password must be at least 8 characters' }, 400);
    }

    const stored = await c.env.DB.prepare(
      'SELECT password_hash FROM users WHERE id = ?',
    )
      .bind(user.id)
      .first<{ password_hash: string }>();
    if (!stored || !(await verifyPassword(currentPassword, stored.password_hash))) {
      return c.json({ error: 'Current password is incorrect' }, 401);
    }

    const passwordHash = await hashPassword(newPassword);
    await c.env.DB.prepare(
      `UPDATE users
       SET password_hash = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
      .bind(passwordHash, user.id)
      .run();
    await audit(c.env.DB, user.id, 'change_password', 'user', String(user.id), {});
    return c.json({ success: true });
  },
);

authRoutes.post(
  '/api/auth/change-vault-password',
  requireAuth(['admin', 'su']),
  async (c) => {
    const user = c.get('user');
    let body: {
      current_vault_password?: unknown;
      new_vault_password?: unknown;
    };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body' }, 400);
    }
    const currentPassword =
      typeof body.current_vault_password === 'string'
        ? body.current_vault_password
        : '';
    const newPassword =
      typeof body.new_vault_password === 'string'
        ? body.new_vault_password
        : '';
    if (newPassword.length < 8) {
      return c.json(
        { error: 'New vault password must be at least 8 characters' },
        400,
      );
    }

    const stored = await c.env.DB.prepare(
      `SELECT vault_password_hash FROM users WHERE id = ?`,
    )
      .bind(user.id)
      .first<{ vault_password_hash: string | null }>();
    if (
      !stored?.vault_password_hash ||
      !(await verifyPassword(currentPassword, stored.vault_password_hash))
    ) {
      return c.json({ error: 'Current vault password is incorrect' }, 401);
    }

    const passwordHash = await hashPassword(newPassword);
    await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE users
         SET vault_password_hash = ?, updated_at = datetime('now')
         WHERE id = ?`,
      ).bind(passwordHash, user.id),
      c.env.DB.prepare(
        `UPDATE sessions SET vault_verified_until = NULL WHERE user_id = ?`,
      ).bind(user.id),
    ]);
    await audit(
      c.env.DB,
      user.id,
      'change_vault_password',
      'user',
      String(user.id),
      {},
    );
    return c.json({ ok: true });
  },
);
