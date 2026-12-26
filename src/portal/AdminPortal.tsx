import { useEffect, useState } from 'react';
import { api } from './lib/api';
import { LoginView } from './components/LoginView';
import { PasswordSettings } from './components/PasswordSettings';
import { QrManager } from './components/QrManager';
import './portal.css';

interface PortalUser {
  id: number;
  email: string;
  name: string;
  designation: string;
  role: 'admin' | 'su';
  can_access_vault: boolean;
  vault_unlocked: boolean;
}

export default function AdminPortal() {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<'qr' | 'password' | 'vault'>('qr');
  const [vaultPassword, setVaultPassword] = useState('');
  const [vaultError, setVaultError] = useState('');
  const [vaultBusy, setVaultBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void api<PortalUser>('/api/auth/me').then((result) => {
      if (!active) return;
      if (
        result.ok &&
        result.data &&
        result.data.role === 'admin'
      ) {
        setUser(result.data);
      } else {
        setUser(null);
      }
      setChecking(false);
    });
    return () => {
      active = false;
    };
  }, []);

  async function logout() {
    await api('/api/auth/logout', { method: 'POST', body: '{}' });
    setUser(null);
  }

  async function unlockVault() {
    setVaultBusy(true);
    setVaultError('');
    const result = await api<{ ok: boolean; vault_unlocked: boolean }>(
      '/api/admin/vault/unlock',
      {
        method: 'POST',
        body: JSON.stringify({ password: vaultPassword }),
      },
    );
    setVaultBusy(false);
    if (!result.ok) {
      setVaultError(result.error ?? 'Could not unlock Private Space.');
      return;
    }
    setVaultPassword('');
    setUser((current) =>
      current ? { ...current, vault_unlocked: true } : current,
    );
  }

  async function lockVault() {
    setVaultError('');
    const result = await api<{ ok: boolean; vault_unlocked: boolean }>(
      '/api/admin/vault/lock',
      { method: 'POST', body: '{}' },
    );
    if (!result.ok) {
      setVaultError(result.error ?? 'Could not lock Private Space.');
      return;
    }
    setUser((current) =>
      current ? { ...current, vault_unlocked: false } : current,
    );
  }

  if (checking) {
    return (
      <main className="portal-root min-h-screen bg-slate-950 text-slate-300">
        <p className="p-6 text-sm">Checking session...</p>
      </main>
    );
  }
  if (!user) {
    return <LoginView role="admin" onLogin={setUser} />;
  }

  return (
    <main className="portal-root min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900 px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{user.designation}</p>
          </div>
          <button type="button" onClick={() => void logout()} className="min-h-10 rounded-lg border border-slate-600 px-4 py-2 text-sm">
            Logout
          </button>
        </div>
      </header>
      <nav className="mx-auto flex max-w-6xl gap-2 px-4 pt-5 sm:px-6" aria-label="Admin portal">
        {([
          ['qr', 'QR Manager'],
          ['password', 'Change Password'],
          ...(user.can_access_vault ? [['vault', 'Private Space'] as const] : []),
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => setTab(key)}
            className={`min-h-11 rounded-t-lg px-4 py-2 text-sm ${tab === key ? 'bg-slate-900 text-amber-300' : 'text-slate-400'}`}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        {tab === 'qr' && <QrManager role="admin" />}
        {tab === 'password' && <PasswordSettings />}
        {tab === 'vault' && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
            {!user.vault_unlocked ? (
              <div className="max-w-lg">
                <h2 className="text-lg font-semibold">Private Space</h2>
                <p className="mt-2 text-sm text-slate-400">
                  Enter the separate Private Space shared password.
                </p>
                <form
                  className="mt-5 space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void unlockVault();
                  }}
                >
                  <label className="block text-sm text-slate-300">
                    Private Space shared password
                    <input
                      type="password"
                      required
                      value={vaultPassword}
                      onChange={(event) => setVaultPassword(event.target.value)}
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3"
                    />
                  </label>
                  {vaultError && (
                    <p role="alert" className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">
                      {vaultError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={vaultBusy}
                    className="min-h-11 rounded-lg bg-amber-400 px-5 py-2 font-semibold text-slate-950 disabled:opacity-60"
                  >
                    {vaultBusy ? 'Unlocking...' : 'Unlock Private Space'}
                  </button>
                </form>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-emerald-300">Unlocked</h2>
                  <button
                    type="button"
                    onClick={() => void lockVault()}
                    className="min-h-10 rounded-lg border border-red-700 px-4 py-2 text-sm text-red-200"
                  >
                    Lock Private Space
                  </button>
                </div>
                {vaultError && (
                  <p role="alert" className="mt-3 rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">
                    {vaultError}
                  </p>
                )}
                <div className="mt-5 rounded-xl border border-emerald-800 bg-emerald-950/40 p-5">
                  <p className="font-semibold">
                    Private Space Active — Payment verification and sensitive registration controls will live here.
                  </p>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
