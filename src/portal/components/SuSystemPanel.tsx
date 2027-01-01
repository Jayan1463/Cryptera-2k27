import { useEffect, useState } from 'react';
import { api } from '../lib/api';

interface AuditLog {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  actor_designation: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: string;
  created_at: string;
}

interface AuditPage {
  audit_logs: AuditLog[];
  page: number;
  limit: number;
}

const backupTables = [
  'participants',
  'registrations',
  'registration_members',
  'users',
  'qr_accounts',
  'qr_history',
  'events',
  'packages',
  'support_tickets',
  'audit_logs',
] as const;

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function downloadJsonEndpoint(path: string, filename: string): Promise<string | null> {
  try {
    const response = await fetch(path, { credentials: 'include' });
    const text = await response.text();
    if (!response.ok) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (parsed && typeof parsed === 'object' && 'error' in parsed) {
          return String((parsed as { error: unknown }).error);
        }
      } catch {
        return text || `Request failed (${response.status}).`;
      }
      return text || `Request failed (${response.status}).`;
    }
    const parsed: unknown = JSON.parse(text);
    download(new Blob([JSON.stringify(parsed, null, 2)], { type: 'application/json' }), filename);
    return null;
  } catch {
    return 'Could not download backup. Check your connection and try again.';
  }
}

export function SuSystemPanel() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [actorId, setActorId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [backupPage, setBackupPage] = useState(1);

  async function loadLogs() {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '50' });
    if (action.trim()) params.set('action', action.trim());
    if (actorId.trim()) params.set('actor_id', actorId.trim());
    const result = await api<AuditPage>(`/api/su/audit-logs?${params}`);
    setLoading(false);
    if (!result.ok || !result.data) {
      setError(result.error ?? 'Could not load audit logs.');
      return;
    }
    setLogs(result.data.audit_logs);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadLogs(), 250);
    return () => window.clearTimeout(timer);
  }, [page, action, actorId]);

  async function downloadAuditCsv() {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const response = await fetch('/api/su/export/csv?dataset=audit_logs&limit=1000', {
        credentials: 'include',
      });
      if (!response.ok) {
        const text = await response.text();
        setError(text || `Audit CSV export failed (${response.status}).`);
        setBusy(false);
        return;
      }
      download(await response.blob(), 'cryptera-audit-logs.csv');
      setFeedback('Audit log CSV downloaded.');
    } catch {
      setError('Could not download audit CSV. Check your connection and try again.');
    }
    setBusy(false);
  }

  async function fullBackup() {
    setBusy(true);
    setError('');
    setFeedback('');
    const failure = await downloadJsonEndpoint('/api/su/backup', 'cryptera-full-backup.json');
    setBusy(false);
    if (failure) setError(failure);
    else setFeedback('Full JSON backup downloaded.');
  }

  async function tableBackup(table: string) {
    setBusy(true);
    setError('');
    setFeedback('');
    const params = new URLSearchParams({
      table,
      page: String(backupPage),
      limit: '1000',
    });
    const failure = await downloadJsonEndpoint(`/api/su/backup?${params}`, `cryptera-${table}-page-${backupPage}.json`);
    setBusy(false);
    if (failure) setError(failure);
    else setFeedback(`${table} backup page ${backupPage} downloaded.`);
  }

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Audit & Backups</h1>
        <p className="mt-1 text-sm text-slate-500">Review administrative actions and export database snapshots in manageable pages.</p>
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {feedback && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{feedback}</p>}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Audit log</h2>
            <p className="mt-1 text-sm text-slate-500">50 entries per page.</p>
          </div>
          <button type="button" disabled={busy} onClick={() => void downloadAuditCsv()} className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-50">
            Download Audit CSV
          </button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Action
            <input value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }} className="portal-input mt-1" placeholder="Filter by action" />
          </label>
          <label className="text-sm">Actor ID
            <input type="number" min="1" value={actorId} onChange={(event) => { setActorId(event.target.value); setPage(1); }} className="portal-input mt-1" placeholder="Any actor" />
          </label>
        </div>
        {loading ? <p className="mt-4 text-sm text-slate-500">Loading audit logs...</p> : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr><th className="px-3 py-3">Time</th><th className="px-3 py-3">Actor</th><th className="px-3 py-3">Action</th><th className="px-3 py-3">Target</th><th className="px-3 py-3">Details</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((entry) => (
                  <tr key={entry.id} className="align-top">
                    <td className="whitespace-nowrap px-3 py-3">{entry.created_at}</td>
                    <td className="px-3 py-3">{entry.actor_name ?? 'Unknown'}{entry.actor_designation ? <span className="block text-xs text-slate-500">{entry.actor_designation}</span> : null}<span className="block text-xs text-slate-500">ID {entry.actor_id ?? '—'}</span></td>
                    <td className="px-3 py-3 font-medium">{entry.action}</td>
                    <td className="px-3 py-3">{entry.target_type ?? '—'}{entry.target_id ? ` · ${entry.target_id}` : ''}</td>
                    <td className="max-w-md px-3 py-3"><details><summary className="cursor-pointer text-blue-700">View details</summary><pre className="mt-2 whitespace-pre-wrap break-words rounded bg-slate-50 p-2 text-xs">{formatDetails(entry.details)}</pre></details></td>
                  </tr>
                ))}
                {logs.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No audit entries found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3 flex items-center justify-between">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-50">Previous</button>
          <span className="text-sm text-slate-500">Page {page}</span>
          <button type="button" disabled={logs.length < 50 || loading} onClick={() => setPage((value) => value + 1)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-50">Next</button>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Database backups</h2>
        <p className="mt-1 text-sm text-slate-500">Per-table downloads use 1,000-row pages to keep each request bounded.</p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <button type="button" disabled={busy} onClick={() => void fullBackup()} className="min-h-10 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Download Full JSON Backup
          </button>
          <label className="text-sm">Table page
            <input type="number" min="1" step="1" value={backupPage} onChange={(event) => setBackupPage(Math.max(1, Number(event.target.value) || 1))} className="portal-input mt-1 w-32" />
          </label>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {backupTables.map((table) => (
            <button key={table} type="button" disabled={busy} onClick={() => void tableBackup(table)} className="min-h-10 rounded-lg border border-slate-300 px-3 py-2 text-left text-sm disabled:opacity-50">
              Download {table} JSON · page {backupPage}
            </button>
          ))}
        </div>
      </section>
    </section>
  );
}

function formatDetails(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value) as unknown, null, 2);
  } catch {
    return value;
  }
}
