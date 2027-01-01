import { useEffect, useState } from 'react';
import { api } from '../lib/api';

interface DashboardStats {
  total_participants: number;
  checked_in_participants: number;
  total_registrations: number;
  pending_payments: number;
  verified_payments: number;
  rejected_payments: number;
  duplicate_txn_rows: number;
  total_verified_amount: number;
  by_track: Record<string, number>;
}

const tracks = [
  ['tech', 'Tech'],
  ['nontech', 'Non-Tech'],
  ['general', 'General'],
  ['workshop', 'Workshop'],
  ['online', 'Online'],
  ['flagship', 'Flagship'],
] as const;

const numberFormat = new Intl.NumberFormat('en-IN');
const currencyFormat = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function OverviewPanel() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    const result = await api<DashboardStats>('/api/admin/stats');
    setLoading(false);
    if (!result.ok || !result.data) {
      setError(result.error ?? 'Could not load dashboard statistics.');
      return;
    }
    setStats(result.data);
  }

  useEffect(() => {
    void load();
  }, []);

  const summary = stats
    ? [
        ['Total Participants', stats.total_participants],
        ['Checked-In Count', stats.checked_in_participants],
        ['Total Registrations', stats.total_registrations],
        ['Verified Revenue', currencyFormat.format(stats.total_verified_amount)],
        ['Pending Payments', stats.pending_payments],
        ['Verified Payments', stats.verified_payments],
        ['Rejected Payments', stats.rejected_payments],
        ['Duplicate UTR Alerts', stats.duplicate_txn_rows],
      ]
    : [];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Overview</h1>
          <p className="mt-1 text-sm text-slate-500">Current registration and check-in totals.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium disabled:opacity-60"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {!stats && loading && <p className="text-sm text-slate-500">Loading statistics...</p>}
      {stats && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {summary.map(([label, value]) => (
              <article key={label} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums">
                  {typeof value === 'number' ? numberFormat.format(value) : value}
                </p>
              </article>
            ))}
          </div>
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">Registrations by track</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {tracks.map(([key, label]) => (
                <div key={key} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                  <span>{label}</span>
                  <strong className="tabular-nums">{numberFormat.format(stats.by_track?.[key] ?? 0)}</strong>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </section>
  );
}
