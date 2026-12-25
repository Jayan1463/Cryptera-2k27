import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Context, MiddlewareHandler } from 'hono';
import type { AuthUser, Env, Variables } from '../types';
import { sha256Hex } from './crypto';

type AppContext = Context<{ Bindings: Env; Variables: Variables }>;

export function sessionCookie(c: AppContext, token: string): void {
  setCookie(c, 'cryptera_session', token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: c.req.url.startsWith('https://'),
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(c: AppContext): void {
  deleteCookie(c, 'cryptera_session', {
    path: '/',
  });
}

export async function createSession(
  c: AppContext,
  user: AuthUser,
): Promise<string> {
  const { generateSessionToken } = await import('./crypto');
  const token = generateSessionToken();
  const tokenHash = await sha256Hex(token);
  await c.env.DB.prepare(
    `INSERT INTO sessions (token_hash, user_id, role, expires_at)
     VALUES (?, ?, ?, datetime('now', '+7 days'))`,
  )
    .bind(tokenHash, user.id, user.role)
    .run();
  sessionCookie(c, token);
  return token;
}

export function requireAuth(
  allowedRoles: ('admin' | 'su')[],
): MiddlewareHandler<{ Bindings: Env; Variables: Variables }> {
  return async (c, next) => {
    const token = getCookie(c, 'cryptera_session');
    if (!token) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const tokenHash = await sha256Hex(token);
    const user = await c.env.DB.prepare(
      `SELECT u.id, u.email, u.name, u.designation, u.role, u.is_active,
              u.can_access_vault, u.can_verify_payment, u.can_checkin,
              s.vault_verified_until
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?
         AND s.expires_at > datetime('now')
           AND s.role = u.role
         AND u.is_active = 1`,
    )
      .bind(tokenHash)
      .first<AuthUser>();

    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    if (!allowedRoles.includes(user.role)) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    const expires = typeof user.vault_verified_until === 'string'
      ? new Date(user.vault_verified_until.replace(' ', 'T') + 'Z').getTime()
      : 0;
    user.vault_unlocked =
      user.role === 'su' || (user.can_access_vault === 1 && expires > Date.now());
    c.set('user', user);
    await next();
  };
}

export function requireVault(): MiddlewareHandler<{ Bindings: Env; Variables: Variables }> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      return c.json({ error: 'Private space locked or unauthorized' }, 403);
    }

    if (user.role === 'su') {
      await next();
      return;
    }

    if (
      user.can_access_vault === 1 &&
      typeof user.vault_verified_until === 'string'
    ) {
      const expires = new Date(
        user.vault_verified_until.replace(' ', 'T') + 'Z',
      );
      if (expires.getTime() > Date.now()) {
        await next();
        return;
      }
    }

    return c.json({ error: 'Private space locked or unauthorized' }, 403);
  };
}

export function requireVaultPermission(
  perm: 'payment' | 'checkin',
): MiddlewareHandler<{ Bindings: Env; Variables: Variables }> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      return c.json({ error: 'Private space locked or unauthorized' }, 403);
    }
    if (user.role === 'su') {
      await next();
      return;
    }
    if (!user.vault_unlocked) {
      return c.json({ error: 'Private space locked or unauthorized' }, 403);
    }

    const permission =
      perm === 'payment'
        ? user.can_verify_payment === 1
        : user.can_checkin === 1;
    if (!permission) {
      return c.json(
        { error: perm === 'payment'
          ? 'Payment verification permission denied'
          : 'Check-in permission denied' },
        403,
      );
    }

    const settingKey =
      perm === 'payment'
        ? 'global_payment_verify_locked'
        : 'global_checkin_locked';
    const setting = await c.env.DB.prepare(
      `SELECT value FROM settings WHERE key = ?`,
    )
      .bind(settingKey)
      .first<{ value: string }>();
    if (!setting || setting.value !== '0') {
      return c.json(
        { error: perm === 'payment'
          ? 'Global payment verification lock is active'
          : 'Global check-in lock is active' },
        403,
      );
    }
    await next();
  };
}
