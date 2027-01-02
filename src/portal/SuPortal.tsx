import { useEffect, useState, type FormEvent } from 'react';
import { api } from './lib/api';
import { LoginView } from './components/LoginView';
import { PasswordSettings } from './components/PasswordSettings';
import { QrManager } from './components/QrManager';
import { CatalogManager } from './components/CatalogManager';
import { SuOperationsPanel } from './components/SuOperationsPanel';
import { TicketsPanel } from './components/TicketsPanel';
import { OverviewPanel } from './components/OverviewPanel';
import { RegistrationsPanel } from './components/RegistrationsPanel';
import { PrivateSpacePanel } from './components/PrivateSpacePanel';
import { SuSystemPanel } from './components/SuSystemPanel';
import './portal.css';

interface PortalUser {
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
interface AdminAccount {
  id: number;
  email: string;
  name: string;
  designation: string;
  is_active: number;
  can_access_vault: number;
  can_verify_payment: number;
  can_checkin: number;
  created_at: string;
  updated_at: string;
}

export default function SuPortal() {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<
    'overview' | 'registrations' | 'private' | 'operations' | 'admins' | 'qr' | 'catalog' | 'tickets' | 'audit' | 'passwords'
  >('overview');
  const [unreadTickets, setUnreadTickets] = useState(0);

  useEffect(() => {
    let active = true;
    void api<PortalUser>('/api/auth/me').then((result) => {
      if (!active) return;
      if (result.ok && result.data && result.data.role === 'su') {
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

  if (checking) {
    return (
      <main className="portal-root min-h-screen bg-slate-950 text-slate-300">
        <p className="p-6 text-sm">Checking session...</p>
      </main>
    );
  }
  if (!user) {
    return <LoginView role="su" onLogin={setUser} />;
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
      <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pt-5 sm:px-6" aria-label="Super User portal">
        {([
          ['overview', 'Overview'],
          ['registrations', 'Registrations'],
          ['private', 'Private Space'],
          ['operations', 'Operations & Forms'],
          ['admins', 'Admins'],
          ['qr', 'QR Manager'],
          ['catalog', 'Catalog'],
          ['tickets', 'Tickets'],
          ['audit', 'Audit & Backups'],
          ['passwords', 'Passwords'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => setTab(key)}
            className={`min-h-11 shrink-0 rounded-t-lg px-4 py-2 text-sm ${tab === key ? 'bg-slate-900 text-blue-700' : 'text-slate-500'}`}
          >
            {label}
            {key === 'tickets' && unreadTickets > 0 && (
              <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white" aria-label={`${unreadTickets} unread tickets`}>
                {unreadTickets > 99 ? '99+' : unreadTickets}
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        {tab === 'overview' && <OverviewPanel />}
        {tab === 'registrations' && <RegistrationsPanel />}
        {tab === 'private' && (
          <PrivateSpacePanel
            user={user}
            onVaultChange={(unlocked) =>
              setUser((current) => current ? { ...current, vault_unlocked: unlocked } : current)
            }
            onOpenTickets={() => setTab('tickets')}
          />
        )}
        {tab === 'admins' && <AdminManagement />}
        {tab === 'operations' && <SuOperationsPanel />}
        {tab === 'qr' && <QrManager role="su" />}
        {tab === 'catalog' && <CatalogManager />}
        <div className={tab === 'tickets' ? '' : 'hidden'}>
          <TicketsPanel
            role="su"
            active={tab === 'tickets'}
            onUnreadCount={setUnreadTickets}
          />
        </div>
        {tab === 'audit' && <SuSystemPanel />}
        {tab === 'passwords' && <PasswordSettings />}
      </div>
    </main>
  );
}

function AdminManagement() {
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [password, setPassword] = useState('');
  const [canAccessVault, setCanAccessVault] = useState(false);
  const [canVerifyPayment, setCanVerifyPayment] = useState(false);
  const [canCheckin, setCanCheckin] = useState(false);
  const [initialVaultPassword, setInitialVaultPassword] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [resetTarget, setResetTarget] = useState<{
    id: number;
    kind: 'login' | 'vault';
  } | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    const result = await api<{ admins: AdminAccount[] }>('/api/su/admins');
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not load admins.');
      return;
    }
    setAdmins(result.data?.admins ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    setError('');
    setFeedback('');
    if (password.length < 6) {
      setError('Admin password must be at least 6 characters.');
      return;
    }
    if (initialVaultPassword && initialVaultPassword.length < 8) {
      setError('Initial Private Space password must be at least 8 characters.');
      return;
    }
    setCreateBusy(true);
    const result = await api<{ admin: AdminAccount }>('/api/su/admins', {
      method: 'POST',
      body: JSON.stringify({
        email,
        name,
        designation,
        password,
        can_access_vault: canAccessVault,
        can_verify_payment: canVerifyPayment,
        can_checkin: canCheckin,
        vault_password: initialVaultPassword || undefined,
      }),
    });
    setCreateBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not create admin.');
      return;
    }
    setEmail('');
    setName('');
    setDesignation('');
    setPassword('');
    setCanAccessVault(false);
    setCanVerifyPayment(false);
    setCanCheckin(false);
    setInitialVaultPassword('');
    setFeedback('Admin created.');
    await load();
  }

  async function toggleAdmin(admin: AdminAccount) {
    setError('');
    setFeedback('');
    const result = await api<{ admin: AdminAccount }>(
      `/api/su/admins/${admin.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ is_active: admin.is_active === 1 ? 0 : 1 }),
      },
    );
    if (!result.ok) {
      setError(result.error ?? 'Could not update admin status.');
      return;
    }
    setFeedback(admin.is_active === 1 ? 'Admin disabled.' : 'Admin enabled.');
    await load();
  }

  async function toggleVaultAccess(admin: AdminAccount) {
    setError('');
    setFeedback('');
    const canAccessVault = admin.can_access_vault !== 1;
    const result = await api<{ admin: AdminAccount }>(
      `/api/su/admins/${admin.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ can_access_vault: canAccessVault }),
      },
    );
    if (!result.ok) {
      setError(result.error ?? 'Could not update Private Space access.');
      return;
    }
    setFeedback(
      canAccessVault
        ? `Private Space access enabled for ${admin.name}.`
        : `Private Space access disabled for ${admin.name}.`,
    );
    await load();
  }

  async function togglePermission(
    admin: AdminAccount,
    permission: 'can_verify_payment' | 'can_checkin',
  ) {
    setError('');
    setFeedback('');
    const enabled = admin[permission] !== 1;
    const result = await api<{ admin: AdminAccount }>(
      `/api/su/admins/${admin.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ [permission]: enabled }),
      },
    );
    if (!result.ok) {
      setError(result.error ?? 'Could not update admin permissions.');
      return;
    }
    const permissionLabel =
      permission === 'can_verify_payment' ? 'Payment Verify' : 'Check-In Desk';
    setFeedback(`${permissionLabel} ${enabled ? 'enabled' : 'disabled'} for ${admin.name}.`);
    await load();
  }

  async function resetAdminPassword(
    admin: AdminAccount,
    kind: 'login' | 'vault',
  ) {
    setError('');
    setFeedback('');
    const minimumLength = kind === 'login' ? 6 : 8;
    if (resetPasswordValue.length < minimumLength) {
      setError(`Reset password must be at least ${minimumLength} characters.`);
      return;
    }
    const result = await api<{ admin: AdminAccount }>(
      `/api/su/admins/${admin.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(
          kind === 'login'
            ? { password: resetPasswordValue }
            : { vault_password: resetPasswordValue },
        ),
      },
    );
    if (!result.ok) {
      setError(result.error ?? 'Could not reset password.');
      return;
    }
    setResetTarget(null);
    setResetPasswordValue('');
    setFeedback(
      `${kind === 'login' ? 'Login' : 'Private Space'} password reset for ${admin.name}.`,
    );
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">{error}</p>}
      {feedback && <p role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">{feedback}</p>}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Create admin</h2>
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={create}>
          {([
            ['Email', email, setEmail, 'email'],
            ['Name', name, setName, 'text'],
            ['Designation', designation, setDesignation, 'text'],
            ['Password', password, setPassword, 'password'],
          ] as const).map(([label, value, setter, type]) => (
            <label key={label} className="text-sm text-slate-300">
              {label}
              <input
                required
                type={type}
                value={value}
                onChange={(event) => setter(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3"
              />
            </label>
          ))}
          <label className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 sm:col-span-2">
            <input
              type="checkbox"
              checked={canAccessVault}
              onChange={(event) => setCanAccessVault(event.target.checked)}
              className="h-5 w-5 accent-amber-400"
            />
            Allow Private Space Access
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={canVerifyPayment}
              onChange={(event) => setCanVerifyPayment(event.target.checked)}
              className="h-5 w-5 accent-amber-400"
            />
            Payment Verify permission
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={canCheckin}
              onChange={(event) => setCanCheckin(event.target.checked)}
              className="h-5 w-5 accent-amber-400"
            />
            Check-In Desk permission
          </label>
          <label className="text-sm text-slate-300 sm:col-span-2">
            Initial Private Space password (optional, min 8 characters)
            <input
              type="password"
              minLength={8}
              autoComplete="new-password"
              value={initialVaultPassword}
              onChange={(event) => setInitialVaultPassword(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3"
            />
          </label>
          <button type="submit" disabled={createBusy} className="min-h-11 rounded-lg bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60 sm:w-fit">
            {createBusy ? 'Creating...' : 'Create Admin'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Admins</h2>
        {loading ? (
          <p className="mt-4 text-sm text-slate-400">Loading admins...</p>
        ) : (
          <div className="mt-4 space-y-3">
            {admins.map((admin) => (
              <article key={admin.id} className="grid gap-3 rounded-xl border border-slate-800 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong>{admin.name}</strong>
                    <span className={`rounded-full px-2 py-1 text-xs ${admin.is_active === 1 ? 'bg-emerald-900 text-emerald-200' : 'bg-red-900 text-red-200'}`}>
                      {admin.is_active === 1 ? 'Enabled' : 'Disabled'}
                    </span>
                    <span className={`rounded-full px-2 py-1 text-xs ${admin.can_access_vault === 1 ? 'border border-violet-700 bg-violet-950 text-violet-200' : 'border border-slate-700 text-slate-400'}`}>
                      Private Space: {admin.can_access_vault === 1 ? 'Allowed' : 'Not Allowed'}
                    </span>
                    <span className={`rounded-full px-2 py-1 text-xs ${admin.can_verify_payment === 1 ? 'bg-emerald-900 text-emerald-200' : 'bg-slate-800 text-slate-400'}`}>
                      Payment Verify: {admin.can_verify_payment === 1 ? 'Allowed' : 'Off'}
                    </span>
                    <span className={`rounded-full px-2 py-1 text-xs ${admin.can_checkin === 1 ? 'bg-emerald-900 text-emerald-200' : 'bg-slate-800 text-slate-400'}`}>
                      Check-In Desk: {admin.can_checkin === 1 ? 'Allowed' : 'Off'}
                    </span>
                  </div>
                  <p className="text-slate-400">{admin.email} · {admin.designation}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void toggleAdmin(admin)} className="min-h-10 rounded-lg border border-slate-600 px-3 py-2 text-sm">
                    {admin.is_active === 1 ? 'Disable' : 'Enable'}
                  </button>
                  <button type="button" onClick={() => void toggleVaultAccess(admin)} className="min-h-10 rounded-lg border border-violet-700 px-3 py-2 text-sm text-violet-200">
                    {admin.can_access_vault === 1 ? 'Remove Private Space' : 'Allow Private Space'}
                  </button>
                  <button type="button" onClick={() => void togglePermission(admin, 'can_verify_payment')} className="min-h-10 rounded-lg border border-emerald-700 px-3 py-2 text-sm text-emerald-200">
                    {admin.can_verify_payment === 1 ? 'Disable Payment Verify' : 'Enable Payment Verify'}
                  </button>
                  <button type="button" onClick={() => void togglePermission(admin, 'can_checkin')} className="min-h-10 rounded-lg border border-emerald-700 px-3 py-2 text-sm text-emerald-200">
                    {admin.can_checkin === 1 ? 'Disable Check-In Desk' : 'Enable Check-In Desk'}
                  </button>
                  <button type="button" onClick={() => { setResetTarget(resetTarget?.id === admin.id && resetTarget.kind === 'login' ? null : { id: admin.id, kind: 'login' }); setResetPasswordValue(''); }} className="min-h-10 rounded-lg border border-amber-600 px-3 py-2 text-sm text-amber-300">
                    Reset Login Password
                  </button>
                  <button type="button" onClick={() => { setResetTarget(resetTarget?.id === admin.id && resetTarget.kind === 'vault' ? null : { id: admin.id, kind: 'vault' }); setResetPasswordValue(''); }} className="min-h-10 rounded-lg border border-violet-700 px-3 py-2 text-sm text-violet-200">
                    Reset Private Space Password
                  </button>
                </div>
                {resetTarget?.id === admin.id && (
                  <div className="sm:col-span-2">
                    <label className="block text-sm text-slate-300">
                      New {resetTarget.kind === 'login' ? 'login' : 'Private Space'} password
                      <input type="password" minLength={resetTarget.kind === 'login' ? 6 : 8} value={resetPasswordValue} onChange={(event) => setResetPasswordValue(event.target.value)} className="mt-1 min-h-11 w-full max-w-md rounded-lg border border-slate-700 bg-slate-950 px-3" />
                    </label>
                    <button type="button" onClick={() => void resetAdminPassword(admin, resetTarget.kind)} className="mt-2 min-h-10 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950">
                      Save New {resetTarget.kind === 'login' ? 'Login' : 'Private Space'} Password
                    </button>
                  </div>
                )}
              </article>
            ))}
            {admins.length === 0 && <p className="text-sm text-slate-400">No admins found.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
