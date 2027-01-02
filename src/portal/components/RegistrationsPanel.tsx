import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { api } from '../lib/api';
import { downloadXlsx } from '../lib/xlsx';

type PaymentStatus = 'pending' | 'verified' | 'rejected';
type EmailStatus = 'not_responded' | 'exported' | 'sent' | 'failed';

interface Registration {
  id: number;
  order_code: string | null;
  track: string;
  pass_name: string;
  selected_events_json: string;
  team_name: string | null;
  team_members_json: string | null;
  expected_amount: number;
  txn_id_raw: string | null;
  is_duplicate_txn: number;
  receipt_url: string | null;
  payment_status: PaymentStatus;
  payment_verified_at: string | null;
  payment_review_note: string | null;
  email_status: EmailStatus;
  email_marked_at: string | null;
  version: number;
  created_at: string;
  cryptera_id: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  department: string;
  year_of_study: string;
  checked_in: number;
  verified_by_name: string | null;
  verified_by_designation: string | null;
  email_marked_by_name: string | null;
}

interface AuditEntry {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  actor_designation: string | null;
  action: string;
  details: string;
  created_at: string;
}

interface RegistrationPage {
  items: Registration[];
  page: number;
  limit: number;
  total: number;
}

const exportColumns = [
  'cryptera_id',
  'order_code',
  'name',
  'email',
  'phone',
  'college',
  'department',
  'year_of_study',
  'track',
  'pass_name',
  'selected_events',
  'team_name',
  'team_members',
  'expected_amount',
  'txn_id_raw',
  'is_duplicate_txn',
  'payment_status',
  'verified_by',
  'payment_verified_at',
  'payment_review_note',
  'checked_in',
  'checked_in_by',
  'checked_in_at',
  'checkin_note',
  'email_status',
  'created_at',
] as const;

const exportPresets: { label: string; columns: string[]; payment?: PaymentStatus }[] = [
  { label: 'Emails Only', columns: ['email'] },
  { label: 'Cryptera ID + Name', columns: ['cryptera_id', 'name'] },
  { label: 'Verified Only', columns: [...exportColumns], payment: 'verified' },
  { label: 'Pending Only', columns: [...exportColumns], payment: 'pending' },
  { label: 'Full Sheet', columns: [...exportColumns] },
];

function prettyJson(value: string | null | undefined): string {
  if (!value) return '';
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (typeof item === 'string') return item;
          if (item && typeof item === 'object') {
            const record = item as Record<string, unknown>;
            return String(record.name ?? record.title ?? record.email ?? JSON.stringify(item));
          }
          return String(item);
        })
        .filter(Boolean)
        .join(', ');
    }
    return typeof parsed === 'string' ? parsed : JSON.stringify(parsed);
  } catch {
    return value;
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function RegistrationsPanel() {
  const [items, setItems] = useState<Registration[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [q, setQ] = useState('');
  const [event, setEvent] = useState('');
  const [track, setTrack] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [emailStatus, setEmailStatus] = useState('');
  const [duplicateOnly, setDuplicateOnly] = useState(false);
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [receipt, setReceipt] = useState<string | null>(null);
  const [historyRegistration, setHistoryRegistration] = useState<Registration | null>(null);
  const [history, setHistory] = useState<AuditEntry[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportCheckedIn, setExportCheckedIn] = useState('');
  const [exportSelection, setExportSelection] = useState<string[]>([
    'cryptera_id',
    'name',
    'email',
  ]);
  const [exportLimit, setExportLimit] = useState(100);

  async function load() {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: String(limit), sort });
    if (track) params.set('track', track);
    if (paymentStatus) params.set('payment_status', paymentStatus);
    if (emailStatus) params.set('email_status', emailStatus);
    if (duplicateOnly) params.set('duplicate_only', '1');
    if (event.trim()) params.set('event', event.trim());
    if (q.trim()) params.set('q', q.trim());
    const result = await api<RegistrationPage>(`/api/admin/registrations?${params}`);
    setLoading(false);
    if (!result.ok || !result.data) {
      setError(result.error ?? 'Could not load registrations.');
      return;
    }
    setItems(result.data.items);
    setTotal(result.data.total);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [page, limit, track, paymentStatus, emailStatus, duplicateOnly, event, q, sort]);

  const pageIds = useMemo(() => items.map((item) => item.id), [items]);
  const pageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const pageCount = Math.max(1, Math.ceil(total / limit));

  function updateFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  function toggleSelection(id: number) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function togglePageSelection(event: ChangeEvent<HTMLInputElement>) {
    setSelectedIds((current) => {
      const next = new Set(current);
      for (const id of pageIds) {
        if (event.target.checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  async function markEmailStatus(status: EmailStatus) {
    setError('');
    setFeedback('');
    if (selectedIds.size < 1 || selectedIds.size > 100) {
      setError('Select between 1 and 100 registrations for a batch update.');
      return;
    }
    const result = await api<{ updated: number }>('/api/admin/registrations/email-status', {
      method: 'POST',
      body: JSON.stringify({
        registration_ids: [...selectedIds],
        status,
      }),
    });
    if (!result.ok) {
      setError(result.error ?? 'Could not update email response status.');
      return;
    }
    setFeedback(`Email status updated for ${result.data?.updated ?? selectedIds.size} registration(s).`);
    setSelectedIds(new Set());
    await load();
  }

  async function openHistory(registration: Registration, nextPage = 1) {
    setHistoryRegistration(registration);
    setHistoryPage(nextPage);
    setHistoryLoading(true);
    const result = await api<{
      items: AuditEntry[];
      page: number;
      limit: number;
      total: number;
    }>(`/api/admin/registrations/${registration.id}/history?page=${nextPage}&limit=50`);
    setHistoryLoading(false);
    if (!result.ok || !result.data) {
      setError(result.error ?? 'Could not load registration history.');
      setHistory([]);
      return;
    }
    setHistory(result.data.items);
    setHistoryTotal(result.data.total);
  }

  function exportParams(format: 'csv' | 'json'): URLSearchParams {
    const params = new URLSearchParams({
      format,
      columns: exportSelection.join(','),
      limit: String(exportLimit),
      offset: '0',
      sort,
    });
    if (track) params.set('track', track);
    if (paymentStatus) params.set('payment_status', paymentStatus);
    if (emailStatus) params.set('email_status', emailStatus);
    if (duplicateOnly) params.set('duplicate_only', '1');
    if (event.trim()) params.set('event', event.trim());
    if (q.trim()) params.set('q', q.trim());
    if (exportCheckedIn) params.set('checked_in', exportCheckedIn);
    return params;
  }

  async function downloadCsv() {
    setError('');
    setFeedback('');
    try {
      const response = await fetch(`/api/admin/export?${exportParams('csv')}`, {
        credentials: 'include',
      });
      if (!response.ok) {
        const text = await response.text();
        let message = text;
        try {
          const parsed: unknown = JSON.parse(text);
          if (parsed && typeof parsed === 'object' && 'error' in parsed) {
            message = String((parsed as { error: unknown }).error);
          }
        } catch {
          message = text || `Export failed (${response.status}).`;
        }
        setError(message || `Export failed (${response.status}).`);
        return;
      }
      downloadBlob(await response.blob(), 'cryptera-registrations.csv');
      setFeedback('CSV downloaded. Email response statuses were not changed.');
    } catch {
      setError('Could not download CSV. Check your connection and try again.');
    }
  }

  async function downloadExcel() {
    setError('');
    setFeedback('');
    const result = await api<{
      columns: string[];
      rows: Record<string, unknown>[];
      total: number;
    }>(`/api/admin/export?${exportParams('json')}`);
    if (!result.ok || !result.data) {
      setError(result.error ?? 'Could not prepare Excel export.');
      return;
    }
    downloadXlsx('cryptera-registrations.xlsx', result.data.columns, result.data.rows);
    setFeedback(`Excel downloaded (${result.data.rows.length} of ${result.data.total} matching rows). Email response statuses were not changed.`);
  }

  function applyPreset(preset: (typeof exportPresets)[number]) {
    setExportSelection([...preset.columns]);
    if (preset.payment) updateFilter(setPaymentStatus, preset.payment);
    setExportOpen(true);
  }

  function toggleExportColumn(column: string) {
    setExportSelection((current) =>
      current.includes(column)
        ? current.filter((value) => value !== column)
        : [...current, column],
    );
  }

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Registrations</h1>
        <p className="mt-1 text-sm text-slate-500">Search response sheets, track manual email follow-up, and export selected fields.</p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {feedback && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {feedback}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">
            Search
            <input
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
              placeholder="Cryptera ID, order, name, email, phone, UTR"
              className="portal-input mt-1"
            />
          </label>
          <label className="text-sm">
            Event
            <input value={event} onChange={(change) => { setEvent(change.target.value); setPage(1); }} className="portal-input mt-1" placeholder="Event or pass name" />
          </label>
          <label className="text-sm">
            Track
            <select value={track} onChange={(change) => updateFilter(setTrack, change.target.value)} className="portal-input mt-1">
              <option value="">All tracks</option>
              <option value="tech">Tech</option>
              <option value="nontech">Non-Tech</option>
              <option value="general">General</option>
              <option value="workshop">Workshop</option>
              <option value="online">Online</option>
              <option value="flagship">Flagship</option>
            </select>
          </label>
          <label className="text-sm">
            Payment status
            <select value={paymentStatus} onChange={(change) => updateFilter(setPaymentStatus, change.target.value)} className="portal-input mt-1">
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          <label className="text-sm">
            Email status
            <select value={emailStatus} onChange={(change) => updateFilter(setEmailStatus, change.target.value)} className="portal-input mt-1">
              <option value="">All statuses</option>
              <option value="not_responded">Not Responded</option>
              <option value="exported">Exported</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
            </select>
          </label>
          <label className="text-sm">
            Sort
            <select value={sort} onChange={(change) => { setSort(change.target.value as 'newest' | 'oldest'); setPage(1); }} className="portal-input mt-1">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2 self-end rounded-lg border border-slate-200 px-3 text-sm">
            <input type="checkbox" checked={duplicateOnly} onChange={(change) => { setDuplicateOnly(change.target.checked); setPage(1); }} className="h-4 w-4" />
            Duplicate UTR only
          </label>
          <label className="text-sm">
            Rows per page
            <select value={limit} onChange={(change) => { setLimit(Number(change.target.value)); setPage(1); }} className="portal-input mt-1">
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Manual Email Tracker</h2>
            <p className="mt-1 text-sm text-slate-500">{selectedIds.size} selected{selectedIds.size > 100 ? ' (maximum 100 per update)' : ''}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {([
              ['sent', 'Response Sent'],
              ['exported', 'Exported'],
              ['failed', 'Failed / Follow-up'],
              ['not_responded', 'Not Responded'],
            ] as const).map(([status, label]) => (
              <button
                key={status}
                type="button"
                disabled={selectedIds.size < 1 || selectedIds.size > 100}
                onClick={() => void markEmailStatus(status)}
                className="min-h-10 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={pageSelected} onChange={togglePageSelection} className="h-4 w-4" />
            Select Page ({limit})
          </label>
          <p className="text-sm text-slate-500">
            {total === 0 ? '0 registrations' : `${(page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total}`}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-3">Select</th>
                <th className="px-3 py-3">Cryptera ID / Order</th>
                <th className="px-3 py-3">Participant</th>
                <th className="px-3 py-3">Track / Events</th>
                <th className="px-3 py-3">Amount</th>
                <th className="px-3 py-3">Transaction ID</th>
                <th className="px-3 py-3">Payment</th>
                <th className="px-3 py-3">Email response</th>
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="align-top">
                  <td className="px-3 py-3">
                    <input type="checkbox" aria-label={`Select ${item.cryptera_id}`} checked={selectedIds.has(item.id)} onChange={() => toggleSelection(item.id)} className="h-4 w-4" />
                  </td>
                  <td className="px-3 py-3">
                    <strong>{item.cryptera_id}</strong>
                    <p className="mt-1 text-xs text-slate-500">{item.order_code ?? '—'}</p>
                  </td>
                  <td className="px-3 py-3">
                    <strong>{item.name}</strong>
                    <p className="mt-1 break-all text-xs text-slate-600">{item.email}</p>
                    <p className="text-xs text-slate-500">{item.phone}</p>
                  </td>
                  <td className="max-w-64 px-3 py-3">
                    <strong className="capitalize">{item.track}</strong>
                    <p className="mt-1">{item.pass_name}</p>
                    <p className="mt-1 text-xs text-slate-500">{prettyJson(item.selected_events_json) || '—'}</p>
                    {item.track === 'flagship' && (
                      <p className="mt-1 text-xs text-slate-600">
                        Team: {item.team_name || '—'}{item.team_members_json ? ` · ${prettyJson(item.team_members_json)}` : ''}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">₹{Number(item.expected_amount).toLocaleString('en-IN')}</td>
                  <td className="px-3 py-3">
                    <span className="break-all">{item.txn_id_raw || '—'}</span>
                    {item.is_duplicate_txn === 1 && <span className="mt-1 block w-fit rounded bg-red-100 px-2 py-1 text-xs font-bold text-red-800">DUPLICATE TXN</span>}
                    {item.receipt_url && (
                      <button type="button" onClick={() => setReceipt(item.receipt_url)} className="mt-2 block text-xs font-medium text-blue-700 underline">
                        Preview receipt
                      </button>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={item.payment_status} />
                    {item.verified_by_name && <p className="mt-1 text-xs text-slate-600">{item.verified_by_name}{item.verified_by_designation ? ` · ${item.verified_by_designation}` : ''}</p>}
                    {item.payment_verified_at && <p className="mt-1 text-xs text-slate-500">{item.payment_verified_at}</p>}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={item.email_status} />
                    {item.email_marked_by_name && <p className="mt-1 text-xs text-slate-500">by {item.email_marked_by_name}</p>}
                  </td>
                  <td className="px-3 py-3">
                    <button type="button" onClick={() => void openHistory(item)} className="min-h-9 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium">
                      History
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-500">No registrations match these filters.</td></tr>
              )}
              {loading && (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-500">Loading registrations...</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
          <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-50">Previous</button>
          <span className="text-sm text-slate-500">Page {page} of {pageCount}</span>
          <button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm disabled:opacity-50">Next</button>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Custom exports</h2>
            <p className="mt-1 text-sm text-slate-500">Exports use the active filters and never mark responses as sent.</p>
          </div>
          <button type="button" onClick={() => setExportOpen((open) => !open)} className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm">
            {exportOpen ? 'Hide export options' : 'Choose export columns'}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {exportPresets.map((preset) => (
            <button key={preset.label} type="button" onClick={() => applyPreset(preset)} className="min-h-9 rounded-lg border border-slate-300 px-3 py-1.5 text-sm">
              {preset.label}
            </button>
          ))}
        </div>
        {exportOpen && (
          <div className="mt-4 border-t border-slate-200 pt-4">
            <fieldset>
              <legend className="text-sm font-semibold">Columns ({exportSelection.length} selected)</legend>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {exportColumns.map((column) => (
                  <label key={column} className="flex min-h-9 items-center gap-2 rounded-md border border-slate-200 px-2 text-xs">
                    <input type="checkbox" checked={exportSelection.includes(column)} onChange={() => toggleExportColumn(column)} className="h-4 w-4" />
                    <span>{column.replaceAll('_', ' ')}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="text-sm">
                Check-in status
                <select value={exportCheckedIn} onChange={(change) => setExportCheckedIn(change.target.value)} className="portal-input mt-1 min-w-36">
                  <option value="">All participants</option>
                  <option value="1">Checked in</option>
                  <option value="0">Not checked in</option>
                </select>
              </label>
              <label className="text-sm">
                Maximum rows
                <select value={exportLimit} onChange={(change) => setExportLimit(Number(change.target.value))} className="portal-input mt-1 min-w-32">
                  {[50, 100, 500, 1000].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <button type="button" disabled={exportSelection.length === 0} onClick={() => void downloadCsv()} className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-50">
                Download CSV
              </button>
              <button type="button" disabled={exportSelection.length === 0} onClick={() => void downloadExcel()} className="min-h-10 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                Download Excel (.xlsx)
              </button>
            </div>
          </div>
        )}
      </section>

      {receipt && (
        <Modal title="Receipt preview" onClose={() => setReceipt(null)}>
          <img src={receipt} alt="Registration payment receipt" className="max-h-[75vh] max-w-full object-contain" />
        </Modal>
      )}
      {historyRegistration && (
        <Modal title={`History · ${historyRegistration.cryptera_id}`} onClose={() => setHistoryRegistration(null)}>
          {historyLoading ? <p className="text-sm text-slate-500">Loading history...</p> : (
            <>
              <div className="max-h-[60vh] space-y-3 overflow-y-auto">
                {history.map((entry) => (
                  <article key={entry.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <strong>{entry.action}</strong>
                      <time className="text-xs text-slate-500">{entry.created_at}</time>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{entry.actor_name ?? 'System'}{entry.actor_designation ? ` · ${entry.actor_designation}` : ''}</p>
                    <pre className="mt-2 whitespace-pre-wrap break-words rounded bg-slate-50 p-2 text-xs text-slate-700">{prettyJson(entry.details) || 'No details'}</pre>
                  </article>
                ))}
                {history.length === 0 && <p className="text-sm text-slate-500">No audit entries for this registration.</p>}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
                <button type="button" disabled={historyPage <= 1 || historyLoading} onClick={() => void openHistory(historyRegistration, historyPage - 1)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50">Previous</button>
                <span className="text-xs text-slate-500">{historyTotal} total entries</span>
                <button type="button" disabled={historyPage * 50 >= historyTotal || historyLoading} onClick={() => void openHistory(historyRegistration, historyPage + 1)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50">Next</button>
              </div>
            </>
          )}
        </Modal>
      )}
    </section>
  );
}

function StatusBadge({ status }: { status: string }) {
  const isPositive = status === 'verified' || status === 'sent';
  const isNegative = status === 'rejected' || status === 'failed';
  return (
    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${isPositive ? 'bg-emerald-100 text-emerald-800' : isNegative ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'}`}>
      {status.replaceAll('_', ' ')}
    </span>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="portal-modal fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="min-h-9 rounded-lg border border-slate-300 px-3 text-sm">Close</button>
        </div>
        {children}
      </section>
    </div>
  );
}
