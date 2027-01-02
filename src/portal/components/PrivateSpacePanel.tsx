import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { compressImage, type CompressionResult } from '../lib/compress';

type Role = 'admin' | 'su';

interface PortalUser {
  role: Role;
  can_verify_payment: boolean;
  can_checkin: boolean;
  vault_unlocked: boolean;
}

interface Registration {
  id: number;
  participant_id: number;
  order_code: string | null;
  track: string;
  pass_name: string;
  selected_events_json: string;
  team_name: string | null;
  expected_amount: number;
  txn_id_raw: string | null;
  is_duplicate_txn: number;
  receipt_url: string | null;
  payment_status: 'pending' | 'verified' | 'rejected';
  payment_verified_at: string | null;
  payment_review_note: string | null;
  version: number;
  cryptera_id: string;
  name: string;
  email: string;
  phone: string;
  verified_by_name: string | null;
  verified_by_designation: string | null;
}

interface ParticipantRegistration {
  order_code: string | null;
  track: string;
  pass_name: string;
  selected_events_json: string;
  payment_status: string;
}

interface CheckinParticipant {
  id: number;
  cryptera_id: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  department: string;
  year_of_study: string;
  checked_in: number;
  checked_in_by_name: string | null;
  checked_in_by_designation: string | null;
  checked_in_at: string | null;
  checkin_note: string;
  registrations: ParticipantRegistration[];
}

interface PageData<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

function parseList(value: string | null | undefined): string {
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
        .join(', ');
    }
    return typeof parsed === 'string' ? parsed : JSON.stringify(parsed);
  } catch {
    return value;
  }
}

export function PrivateSpacePanel({
  user,
  onVaultChange,
  onOpenTickets,
}: {
  user: PortalUser;
  onVaultChange: (unlocked: boolean) => void;
  onOpenTickets: () => void;
}) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeDesk, setActiveDesk] = useState<'payment' | 'checkin'>(
    user.role === 'su' || user.can_verify_payment ? 'payment' : 'checkin',
  );
  const hasPayment = user.role === 'su' || user.can_verify_payment;
  const hasCheckin = user.role === 'su' || user.can_checkin;

  async function unlock(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const result = await api<{ vault_unlocked: boolean }>('/api/admin/vault/unlock', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not unlock Private Space.');
      return;
    }
    setPassword('');
    onVaultChange(true);
  }

  async function lock() {
    setBusy(true);
    setError('');
    const result = await api<{ vault_unlocked: boolean }>('/api/admin/vault/lock', {
      method: 'POST',
      body: '{}',
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not lock Private Space.');
      return;
    }
    onVaultChange(false);
  }

  if (user.role === 'admin' && !user.vault_unlocked) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <h1 className="text-xl font-semibold">Private Space</h1>
        <p className="mt-1 text-sm text-slate-500">Unlock your private workspace to access the desks assigned to your account.</p>
        <form className="mt-5 max-w-md space-y-3" onSubmit={(event) => void unlock(event)}>
          <label className="block text-sm">
            Your Private Space password
            <input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="portal-input mt-1" />
          </label>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          <button type="submit" disabled={busy} className="min-h-10 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Unlocking...' : 'Unlock Private Space'}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Private Space</h1>
          <p className="mt-1 text-sm text-slate-500">Payment verification and college check-in controls.</p>
        </div>
        {user.role === 'admin' && (
          <button type="button" disabled={busy} onClick={() => void lock()} className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm disabled:opacity-50">
            Lock Private Space
          </button>
        )}
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <nav className="flex flex-wrap gap-2 border-b border-slate-200 pb-2" aria-label="Private Space desks">
        {hasPayment && (
          <button type="button" onClick={() => setActiveDesk('payment')} aria-current={activeDesk === 'payment' ? 'page' : undefined} className={`min-h-10 rounded-lg px-4 py-2 text-sm ${activeDesk === 'payment' ? 'bg-blue-600 font-semibold text-white' : 'border border-slate-300 bg-white'}`}>
            Payment Verification
          </button>
        )}
        {hasCheckin && (
          <button type="button" onClick={() => setActiveDesk('checkin')} aria-current={activeDesk === 'checkin' ? 'page' : undefined} className={`min-h-10 rounded-lg px-4 py-2 text-sm ${activeDesk === 'checkin' ? 'bg-blue-600 font-semibold text-white' : 'border border-slate-300 bg-white'}`}>
            College Check-In
          </button>
        )}
      </nav>
      {activeDesk === 'payment' && hasPayment && (
        <PaymentDesk role={user.role} onOpenTickets={onOpenTickets} />
      )}
      {activeDesk === 'checkin' && hasCheckin && (
        <CheckinDesk role={user.role} />
      )}
    </section>
  );
}

function PaymentDesk({
  role,
  onOpenTickets,
}: {
  role: Role;
  onOpenTickets: () => void;
}) {
  const [items, setItems] = useState<Registration[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<'pending' | 'all' | 'duplicate_only'>('pending');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState('');
  const [feedback, setFeedback] = useState('');
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [receipt, setReceipt] = useState<string | null>(null);
  const [editing, setEditing] = useState<Registration | null>(null);
  const pageCount = Math.max(1, Math.ceil(total / 50));

  async function load() {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '50' });
    if (filter === 'pending') params.set('payment_status', 'pending');
    if (filter === 'duplicate_only') params.set('duplicate_only', '1');
    const result = await api<PageData<Registration>>(`/api/admin/registrations?${params}`);
    setLoading(false);
    if (!result.ok || !result.data) {
      setError(result.error ?? 'Could not load payment registrations.');
      return;
    }
    setItems(result.data.items);
    setTotal(result.data.total);
  }

  useEffect(() => {
    void load();
  }, [page, filter]);

  async function saveNote(item: Registration, note: string) {
    setBusyId(item.id);
    setError('');
    setFeedback('');
    const result = await api<{ payment_review_note: string }>(`/api/admin/payments/${item.id}/note`, {
      method: 'PATCH',
      body: JSON.stringify({ payment_review_note: note }),
    });
    setBusyId(null);
    if (!result.ok) {
      setError(result.error ?? 'Could not save payment note.');
      return;
    }
    setFeedback(`Review note saved for ${item.cryptera_id}.`);
    await load();
  }

  async function review(item: Registration, action: 'verify' | 'reject') {
    setBusyId(item.id);
    setError('');
    setConflict('');
    setFeedback('');
    const result = await api<{ payment_status: string; version: number }>(`/api/admin/payments/${item.id}/review`, {
      method: 'POST',
      body: JSON.stringify({
        action,
        expected_version: item.version,
        review_note: notes[item.id] ?? item.payment_review_note ?? '',
      }),
    });
    setBusyId(null);
    if (!result.ok) {
      if (result.status === 409) setConflict(result.error ?? 'This payment changed or was already reviewed.');
      else setError(result.error ?? 'Could not review payment.');
      return;
    }
    setFeedback(`${item.cryptera_id} marked ${result.data?.payment_status ?? action + 'ed'}.`);
    await load();
  }

  async function uncheckPayment(item: Registration) {
    const reason = window.prompt('Reason for undoing this payment review (at least 3 characters):');
    if (reason === null) return;
    if (reason.trim().length < 3) {
      setError('Enter a reason with at least 3 characters.');
      return;
    }
    setBusyId(item.id);
    setError('');
    const result = await api(`/api/su/registrations/${item.id}/uncheck-payment`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason.trim() }),
    });
    setBusyId(null);
    if (!result.ok) {
      setError(result.error ?? 'Could not undo payment review.');
      return;
    }
    setFeedback(`Payment review undone for ${item.cryptera_id}.`);
    await load();
  }

  async function deleteRegistration(item: Registration) {
    if (!window.confirm(`Delete registration ${item.order_code ?? item.id}? This cannot be undone.`)) return;
    const reason = window.prompt('Required reason for deleting this registration (at least 3 characters):');
    if (reason === null) return;
    if (reason.trim().length < 3) {
      setError('Enter a reason with at least 3 characters.');
      return;
    }
    setBusyId(item.id);
    setError('');
    const params = new URLSearchParams({ reason: reason.trim() });
    const result = await api(`/api/su/registrations/${item.id}?${params}`, { method: 'DELETE' });
    setBusyId(null);
    if (!result.ok) {
      setError(result.error ?? 'Could not delete registration.');
      return;
    }
    setFeedback(`Registration ${item.order_code ?? item.id} deleted.`);
    await load();
  }

  return (
    <section className="space-y-4">
      {conflict && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-3 py-3 text-sm text-red-900">
          <span>{conflict}</span>
          <button type="button" onClick={onOpenTickets} className="min-h-9 rounded-lg border border-red-300 bg-white px-3 font-medium">Open Support Tickets</button>
        </div>
      )}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {feedback && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{feedback}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Payment Verification</h2>
          <p className="text-sm text-slate-500">{total} matching registrations · Admin reviews are one-way.</p>
        </div>
        <label className="text-sm">
          Show
          <select value={filter} onChange={(event) => { setFilter(event.target.value as typeof filter); setPage(1); }} className="portal-input mt-1 min-w-44">
            <option value="pending">Pending payments</option>
            <option value="all">All registrations</option>
            <option value="duplicate_only">Duplicate UTR only</option>
          </select>
        </label>
      </div>
      {loading ? <p className="text-sm text-slate-500">Loading payment sheet...</p> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-3 py-3">Participant / Order</th><th className="px-3 py-3">Pass / Events</th><th className="px-3 py-3">Amount / UTR</th><th className="px-3 py-3">Receipt / Status</th><th className="px-3 py-3">Review note / Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const note = notes[item.id] ?? item.payment_review_note ?? '';
                return (
                  <tr key={item.id} className="align-top">
                    <td className="px-3 py-3">
                      <strong>{item.cryptera_id} · {item.name}</strong>
                      <p className="mt-1 text-xs text-slate-500">{item.order_code ?? '—'} · {item.email} · {item.phone}</p>
                    </td>
                    <td className="px-3 py-3">
                      <strong className="capitalize">{item.track}</strong>
                      <p className="mt-1">{item.pass_name}</p>
                      <p className="mt-1 text-xs text-slate-500">{parseList(item.selected_events_json) || '—'}</p>
                    </td>
                    <td className="px-3 py-3">
                      <strong>₹{Number(item.expected_amount).toLocaleString('en-IN')}</strong>
                      <p className="mt-2 break-all">{item.txn_id_raw || 'No UTR'}</p>
                      {item.is_duplicate_txn === 1 && <span className="mt-1 inline-block rounded bg-red-100 px-2 py-1 text-xs font-bold text-red-800">DUPLICATE TXN</span>}
                    </td>
                    <td className="px-3 py-3">
                      {item.receipt_url && <button type="button" onClick={() => setReceipt(item.receipt_url)} className="text-blue-700 underline">Preview receipt</button>}
                      <p className="mt-2"><StateBadge value={item.payment_status} /></p>
                      {item.verified_by_name && <p className="mt-1 text-xs text-slate-600">{item.verified_by_name}{item.verified_by_designation ? ` · ${item.verified_by_designation}` : ''}</p>}
                      {item.payment_verified_at && <p className="text-xs text-slate-500">{item.payment_verified_at}</p>}
                    </td>
                    <td className="min-w-64 px-3 py-3">
                      <textarea rows={2} value={note} onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Review note" className="portal-input min-w-64" />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" disabled={busyId === item.id} onClick={() => void saveNote(item, note)} className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs disabled:opacity-50">Save note</button>
                        {item.payment_status === 'pending' && (
                          <>
                            <button type="button" disabled={busyId === item.id} onClick={() => void review(item, 'verify')} className="min-h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white disabled:opacity-50">Verify</button>
                            <button type="button" disabled={busyId === item.id} onClick={() => void review(item, 'reject')} className="min-h-9 rounded-lg border border-red-300 px-3 text-xs text-red-800 disabled:opacity-50">Reject</button>
                          </>
                        )}
                        {role === 'su' && item.payment_status !== 'pending' && (
                          <>
                            <button type="button" disabled={busyId === item.id} onClick={() => void uncheckPayment(item)} className="min-h-9 rounded-lg border border-amber-300 px-3 text-xs text-amber-900 disabled:opacity-50">Uncheck Payment</button>
                            <button type="button" onClick={() => setEditing(item)} className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs">Edit Dispute</button>
                            <button type="button" disabled={busyId === item.id} onClick={() => void deleteRegistration(item)} className="min-h-9 rounded-lg border border-red-300 px-3 text-xs text-red-800 disabled:opacity-50">Delete</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No registrations found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} count={pageCount} onPage={setPage} />
      {receipt && <Dialog title="Payment receipt" onClose={() => setReceipt(null)}><img src={receipt} alt="Payment receipt" className="max-h-[75vh] max-w-full object-contain" /></Dialog>}
      {editing && <Dialog title={`Edit dispute · ${editing.cryptera_id}`} onClose={() => setEditing(null)}>
        <DisputeForm
          item={editing}
          onCancel={() => setEditing(null)}
          onSaved={async () => { setEditing(null); setFeedback(`Dispute details updated for ${editing.cryptera_id}.`); await load(); }}
        />
      </Dialog>}
    </section>
  );
}

function DisputeForm({
  item,
  onCancel,
  onSaved,
}: {
  item: Registration;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const [txnId, setTxnId] = useState(item.txn_id_raw ?? '');
  const [amount, setAmount] = useState(String(item.expected_amount));
  const [note, setNote] = useState(item.payment_review_note ?? '');
  const [reason, setReason] = useState('');
  const [compression, setCompression] = useState<CompressionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function selectReceipt(file: File | undefined) {
    setCompression(null);
    setError('');
    if (!file) return;
    try {
      setCompression(await compressImage(file, 'receipt'));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not compress receipt.');
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError('Enter a reason with at least 3 characters.');
      return;
    }
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      setError('Enter a valid non-negative amount.');
      return;
    }
    setBusy(true);
    setError('');
    const body = new FormData();
    body.set('reason', reason.trim());
    body.set('txn_id', txnId);
    body.set('expected_amount', String(numericAmount));
    body.set('payment_review_note', note);
    if (compression) body.set('receipt', compression.file);
    const result = await api(`/api/su/registrations/${item.id}/dispute`, {
      method: 'PATCH',
      body,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not update dispute details.');
      return;
    }
    await onSaved();
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <label className="block text-sm">Transaction ID / UTR
        <input value={txnId} onChange={(event) => setTxnId(event.target.value)} className="portal-input mt-1" />
      </label>
      <label className="block text-sm">Expected amount
        <input type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className="portal-input mt-1" />
      </label>
      <label className="block text-sm">Payment review note
        <textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} className="portal-input mt-1" />
      </label>
      <label className="block text-sm">Replace receipt (optional, compressed to fit 140 KB limit)
        <input type="file" accept="image/webp,image/png,image/jpeg" onChange={(event) => void selectReceipt(event.target.files?.[0])} className="portal-input mt-1" />
      </label>
      {compression && <p className="text-xs text-slate-600">{compression.file.name}: {compression.originalKB} KB → {compression.compressedKB} KB</p>}
      <label className="block text-sm">Reason (required)
        <textarea required minLength={3} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} className="portal-input mt-1" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="min-h-10 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving...' : 'Save Dispute Changes'}</button>
        <button type="button" onClick={onCancel} className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
      </div>
    </form>
  );
}

function CheckinDesk({ role }: { role: Role }) {
  const [items, setItems] = useState<CheckinParticipant[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | 'not_checked_in' | 'checked_in'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [alert, setAlert] = useState('');
  const [feedback, setFeedback] = useState('');
  const pageCount = Math.max(1, Math.ceil(total / 50));

  async function load() {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '50', status });
    if (q.trim()) params.set('q', q.trim());
    if (verifiedOnly) params.set('verified_only', '1');
    const result = await api<PageData<CheckinParticipant>>(`/api/admin/checkin?${params}`);
    setLoading(false);
    if (!result.ok || !result.data) {
      setError(result.error ?? 'Could not load the check-in sheet.');
      return;
    }
    setItems(result.data.items);
    setTotal(result.data.total);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [page, q, status, verifiedOnly]);

  async function saveNote(item: CheckinParticipant) {
    const note = notes[item.id] ?? item.checkin_note ?? '';
    setBusyId(item.id);
    setError('');
    const result = await api(`/api/admin/checkin/${item.id}/note`, {
      method: 'PATCH',
      body: JSON.stringify({ checkin_note: note }),
    });
    setBusyId(null);
    if (!result.ok) {
      setError(result.error ?? 'Could not save the check-in note.');
      return;
    }
    setFeedback(`Check-in note saved for ${item.cryptera_id}.`);
    await load();
  }

  async function checkIn(item: CheckinParticipant) {
    setBusyId(item.id);
    setError('');
    setAlert('');
    const result = await api(`/api/admin/checkin/${item.id}`, {
      method: 'POST',
      body: JSON.stringify({ checkin_note: notes[item.id] ?? item.checkin_note ?? '' }),
    });
    setBusyId(null);
    if (!result.ok) {
      if (result.status === 409) {
        const details = result.data as { error?: string; checked_in_by?: string | null; checked_in_at?: string | null } | null;
        setAlert(details?.error ?? `Already checked in by ${details?.checked_in_by ?? 'another desk'} at ${details?.checked_in_at ?? 'an unknown time'}.`);
      } else {
        setError(result.error ?? 'Could not mark participant arrived.');
      }
      return;
    }
    setFeedback(`${item.name} marked arrived.`);
    await load();
  }

  async function uncheck(item: CheckinParticipant) {
    const reason = window.prompt('Reason for undoing this check-in (at least 3 characters):');
    if (reason === null) return;
    if (reason.trim().length < 3) {
      setError('Enter a reason with at least 3 characters.');
      return;
    }
    setBusyId(item.id);
    setError('');
    const result = await api(`/api/su/participants/${item.id}/uncheck-checkin`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason.trim() }),
    });
    setBusyId(null);
    if (!result.ok) {
      setError(result.error ?? 'Could not undo check-in.');
      return;
    }
    setFeedback(`Check-in undone for ${item.cryptera_id}.`);
    await load();
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-semibold">College Check-In Desk</h2>
        <p className="text-sm text-slate-500">{total} matching participants · Admin check-ins cannot be undone.</p>
      </div>
      {alert && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{alert}</p>}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {feedback && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{feedback}</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">Search
          <input value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} placeholder="Cryptera ID, name, email, phone" className="portal-input mt-1" />
        </label>
        <label className="text-sm">Check-in status
          <select value={status} onChange={(event) => { setStatus(event.target.value as typeof status); setPage(1); }} className="portal-input mt-1">
            <option value="all">All</option>
            <option value="not_checked_in">Not Arrived</option>
            <option value="checked_in">Checked In</option>
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 self-end rounded-lg border border-slate-200 px-3 text-sm">
          <input type="checkbox" checked={verifiedOnly} onChange={(event) => { setVerifiedOnly(event.target.checked); setPage(1); }} className="h-4 w-4" />
          Verified registrations only
        </label>
      </div>
      {loading ? <p className="text-sm text-slate-500">Loading participants...</p> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-3 py-3">Participant</th><th className="px-3 py-3">College</th><th className="px-3 py-3">Linked tracks / events</th><th className="px-3 py-3">Check-in note</th><th className="px-3 py-3">Arrival</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="align-top">
                  <td className="px-3 py-3"><strong>{item.cryptera_id} · {item.name}</strong><p className="mt-1 text-xs text-slate-500">{item.email} · {item.phone}</p></td>
                  <td className="px-3 py-3">{item.college}<p className="mt-1 text-xs text-slate-500">{item.department} · {item.year_of_study}</p></td>
                  <td className="max-w-80 px-3 py-3">
                    {item.registrations.length === 0 ? <span className="text-slate-500">No linked registrations</span> : item.registrations.map((registration, index) => (
                      <div key={`${registration.order_code ?? registration.track}-${index}`} className="mb-2 last:mb-0">
                        <strong className="capitalize">{registration.track}</strong> · {registration.pass_name}
                        <p className="text-xs text-slate-500">{parseList(registration.selected_events_json) || '—'}</p>
                        <StateBadge value={registration.payment_status} />
                      </div>
                    ))}
                  </td>
                  <td className="min-w-56 px-3 py-3">
                    <textarea rows={2} value={notes[item.id] ?? item.checkin_note ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))} className="portal-input" placeholder="Optional check-in note" />
                    <button type="button" disabled={busyId === item.id} onClick={() => void saveNote(item)} className="mt-2 min-h-9 rounded-lg border border-slate-300 px-3 text-xs disabled:opacity-50">Save note</button>
                  </td>
                  <td className="px-3 py-3">
                    {item.checked_in === 1 ? (
                      <>
                        <StateBadge value="checked in" />
                        <p className="mt-1 text-xs text-slate-600">{item.checked_in_by_name ?? 'Staff'} · {item.checked_in_at ?? 'time unavailable'}</p>
                        {role === 'su' && <button type="button" disabled={busyId === item.id} onClick={() => void uncheck(item)} className="mt-2 min-h-9 rounded-lg border border-amber-300 px-3 text-xs text-amber-900 disabled:opacity-50">Uncheck Arrival</button>}
                      </>
                    ) : (
                      <button type="button" disabled={busyId === item.id} onClick={() => void checkIn(item)} className="min-h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white disabled:opacity-50">Mark Arrived</button>
                    )}
                  </td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No participants match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} count={pageCount} onPage={setPage} />
    </section>
  );
}

function StateBadge({ value }: { value: string }) {
  const positive = value === 'verified' || value === 'sent' || value === 'checked in';
  const negative = value === 'rejected' || value === 'failed';
  return <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium capitalize ${positive ? 'bg-emerald-100 text-emerald-800' : negative ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'}`}>{value.replaceAll('_', ' ')}</span>;
}

function Pager({ page, count, onPage }: { page: number; count: number; onPage: (page: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:opacity-50">Previous</button>
      <span className="text-sm text-slate-500">Page {page} of {count}</span>
      <button type="button" disabled={page >= count} onClick={() => onPage(page + 1)} className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:opacity-50">Next</button>
    </div>
  );
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="portal-modal fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-semibold">{title}</h2><button type="button" onClick={onClose} className="min-h-9 rounded-lg border border-slate-300 px-3 text-sm">Close</button></div>
        {children}
      </section>
    </div>
  );
}
