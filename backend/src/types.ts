import type { D1Database } from '@cloudflare/workers-types';

export interface Env {
  DB: D1Database;
  UPLOADTHING_TOKEN: string;
  FRONTEND_ORIGIN?: string;
}

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  designation: string;
  role: 'admin' | 'su';
  is_active: number;
  can_access_vault: number;
  vault_verified_until: string | null;
  can_verify_payment: number;
  can_checkin: number;
  vault_unlocked: boolean;
}

export interface Variables {
  user: AuthUser;
}
