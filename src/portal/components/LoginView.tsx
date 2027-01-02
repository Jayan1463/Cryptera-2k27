import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import '../portal.css';

interface LoginUser {
  id: number;
  email: string;
  name: string;
  designation: string;
  role: 'admin' | 'su';
  can_access_vault: boolean;
  can_verify_payment: boolean;
  can_checkin: boolean;
  vault_unlocked: boolean;
}

export function LoginView({
  role,
  onLogin,
}: {
  role: 'admin' | 'su';
  onLogin: (user: LoginUser) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const result = await api<{ user: LoginUser }>(
      role === 'su' ? '/api/su/login' : '/api/admin/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
    );
    setBusy(false);
    if (!result.ok || !result.data?.user) {
      setError(result.error ?? 'Login failed.');
      return;
    }
    onLogin(result.data.user);
  }

  return (
    <main className="portal-root min-h-screen bg-slate-950 px-4 py-10 text-slate-100 sm:flex sm:items-center sm:justify-center">
      <section className="mx-auto w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-400">
          Cryptera 2K27
        </p>
        <h1 className="mt-2 text-2xl font-semibold">
          {role === 'su' ? 'Super User login' : 'Admin login'}
        </h1>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block text-sm">
            Email
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-amber-400"
            />
          </label>
          <label className="block text-sm">
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-amber-400"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="min-h-11 w-full rounded-lg bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}
