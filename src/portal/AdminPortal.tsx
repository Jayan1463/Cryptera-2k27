import { useEffect, useState } from 'react';
import { api } from './lib/api';
import { LoginView } from './components/LoginView';
import { PasswordSettings } from './components/PasswordSettings';
import { QrManager } from './components/QrManager';
import { CatalogManager } from './components/CatalogManager';
import { TicketsPanel } from './components/TicketsPanel';
import { OverviewPanel } from './components/OverviewPanel';
import { RegistrationsPanel } from './components/RegistrationsPanel';
import { PrivateSpacePanel } from './components/PrivateSpacePanel';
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

export default function AdminPortal() {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<
    'overview' | 'registrations' | 'private' | 'qr' | 'catalog' | 'tickets' | 'passwords'
  >('overview');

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
      <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pt-5 sm:px-6" aria-label="Admin portal">
        {([
          ['overview', 'Overview'],
          ['registrations', 'Registrations'],
          ...(user.can_verify_payment || user.can_checkin
            ? ([['private', 'Private Space']] as const)
            : []),
          ['qr', 'QR Manager'],
          ['catalog', 'Catalog'],
          ['tickets', 'Tickets'],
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
        {tab === 'qr' && <QrManager role="admin" />}
        {tab === 'catalog' && <CatalogManager />}
        {tab === 'tickets' && <TicketsPanel role="admin" />}
        {tab === 'passwords' && <PasswordSettings />}
      </div>
    </main>
  );
}
