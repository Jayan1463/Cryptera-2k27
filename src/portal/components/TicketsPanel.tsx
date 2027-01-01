import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../lib/api';

type TicketCategory =
  | 'duplicate_txn'
  | 'uncheck_payment'
  | 'uncheck_checkin'
  | 'edit_txn'
  | 'general';
type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'rejected';

interface Ticket {
  id: number;
  ticket_code: string;
  raised_by_type: string;
  raised_by_user_id: number | null;
  raised_by_name?: string | null;
  raised_by_designation?: string | null;
  cryptera_id: string;
  category: TicketCategory;
  subject: string;
  description: string;
  related_ref: string;
  status: TicketStatus;
  resolution_note: string;
  resolved_at: string | null;
  is_seen_by_su?: number;
  created_at: string;
}

const CATEGORIES: { value: TicketCategory; label: string }[] = [
  { value: 'duplicate_txn', label: 'Duplicate transaction' },
  { value: 'uncheck_payment', label: 'Uncheck payment' },
  { value: 'uncheck_checkin', label: 'Uncheck check-in' },
  { value: 'edit_txn', label: 'Edit transaction' },
  { value: 'general', label: 'General' },
];

const STATUSES: { value: TicketStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

export function TicketsPanel({
  role,
  active = true,
  onUnreadCount,
}: {
  role: 'admin' | 'su';
  active?: boolean;
  onUnreadCount?: (count: number) => void;
}) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [resolutionNotes, setResolutionNotes] = useState<Record<number, string>>({});
  const [busyTicketId, setBusyTicketId] = useState<number | null>(null);
  const [category, setCategory] = useState<TicketCategory>('general');
  const [subject, setSubject] = useState('');
  const [crypteraId, setCrypteraId] = useState('');
  const [relatedRef, setRelatedRef] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const unreadPollState = useRef({ lastRequestedAt: 0, inFlight: false });
  const pageSize = role === 'admin' ? 20 : 25;

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
    });
    let path: string;
    if (role === 'admin') {
      path = `/api/tickets/mine?${params.toString()}`;
    } else {
      if (statusFilter) params.set('status', statusFilter);
      if (categoryFilter) params.set('category', categoryFilter);
      path = `/api/su/tickets?${params.toString()}`;
    }
    const result = await api<{ tickets: Ticket[]; page: number; limit: number }>(path);
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not load tickets.');
      return;
    }
    const nextTickets = result.data?.tickets ?? [];
    setTickets(nextTickets);
    setResolutionNotes((current) => {
      const next = { ...current };
      for (const ticket of nextTickets) {
        if (next[ticket.id] === undefined) {
          next[ticket.id] = ticket.resolution_note ?? '';
        }
      }
      return next;
    });
  }, [categoryFilter, page, pageSize, role, statusFilter]);

  const refreshUnread = useCallback(
    async (manual = false) => {
      if (role !== 'su' || document.visibilityState !== 'visible') return;
      const state = unreadPollState.current;
      const now = Date.now();
      if (state.inFlight || (!manual && now - state.lastRequestedAt < 60_000)) return;
      state.inFlight = true;
      state.lastRequestedAt = now;
      const result = await api<{ unread_count: number; open_count: number }>(
        '/api/su/tickets/unread-count',
      );
      state.inFlight = false;
      if (!result.ok) {
        setError(result.error ?? 'Could not refresh unread ticket count.');
        return;
      }
      const count = result.data?.unread_count ?? 0;
      setUnreadCount(count);
      onUnreadCount?.(count);
    },
    [onUnreadCount, role],
  );

  useEffect(() => {
    if (!active) return;
    void loadTickets();
  }, [active, loadTickets]);

  useEffect(() => {
    if (role !== 'su') return;
    void refreshUnread();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshUnread();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [refreshUnread, role]);

  async function refreshAll() {
    setFeedback('');
    await Promise.all([
      loadTickets(),
      role === 'su' ? refreshUnread(true) : Promise.resolve(),
    ]);
  }

  async function createTicket(event: FormEvent) {
    event.preventDefault();
    setError('');
    setFeedback('');
    setCreating(true);
    const result = await api<{ ticket: Ticket }>('/api/tickets', {
      method: 'POST',
      body: JSON.stringify({
        category,
        subject,
        cryptera_id: crypteraId,
        related_ref: relatedRef,
        description,
      }),
    });
    setCreating(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not raise ticket.');
      return;
    }
    setSubject('');
    setCrypteraId('');
    setRelatedRef('');
    setDescription('');
    setFeedback(`Ticket ${result.data?.ticket.ticket_code ?? ''} was submitted.`);
    setPage(1);
    await loadTickets();
  }

  async function updateTicket(
    ticket: Ticket,
    changes: { status?: TicketStatus; resolution_note?: string; is_seen_by_su?: number },
  ) {
    setBusyTicketId(ticket.id);
    setError('');
    setFeedback('');
    const result = await api<{ ticket: Ticket }>(`/api/su/tickets/${ticket.id}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    });
    setBusyTicketId(null);
    if (!result.ok) {
      setError(result.error ?? 'Could not update ticket.');
      return;
    }
    setFeedback(`${ticket.ticket_code} updated.`);
    await loadTickets();
    if (role === 'su') await refreshUnread(true);
  }

  const hasNextPage = tickets.length >= pageSize;

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">{error}</p>}
      {feedback && <p role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">{feedback}</p>}

      {role === 'admin' ? (
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
          <h2 className="text-xl font-semibold">Raise a Support Ticket</h2>
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={(event) => void createTicket(event)}>
            <label className="text-sm text-slate-300">Category
              <select value={category} onChange={(event) => setCategory(event.target.value as TicketCategory)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3">
                {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="text-sm text-slate-300">Subject
              <input required value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3" />
            </label>
            <label className="text-sm text-slate-300">Cryptera ID (optional)
              <input value={crypteraId} onChange={(event) => setCrypteraId(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3" />
            </label>
            <label className="text-sm text-slate-300">Order reference (optional)
              <input value={relatedRef} onChange={(event) => setRelatedRef(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3" />
            </label>
            <label className="text-sm text-slate-300 sm:col-span-2">Description
              <textarea required rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" />
            </label>
            <button type="submit" disabled={creating} className="min-h-11 rounded-lg bg-amber-400 px-5 py-2 font-semibold text-slate-950 disabled:opacity-60 sm:w-fit">
              {creating ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </form>
        </section>
      ) : (
        <section className="rounded-2xl border border-red-900/80 bg-red-950/30 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Support Ticket Queue</h2>
              <p className="mt-1 text-sm text-slate-300">
                Unread by SU: <strong className="text-red-300">{unreadCount}</strong>
              </p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-slate-300">Filter by status
              <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3">
                <option value="">All statuses</option>
                {STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="text-sm text-slate-300">Filter by category
              <select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3">
                <option value="">All categories</option>
                {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{role === 'admin' ? 'My Tickets' : 'Ticket Queue'}</h2>
          <button type="button" onClick={() => void refreshAll()} disabled={loading} className="min-h-10 rounded-lg border border-slate-600 px-4 py-2 text-sm disabled:opacity-60">
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
        {loading ? (
          <p className="mt-4 text-sm text-slate-400">Loading tickets...</p>
        ) : (
          <>
            <div className="mt-4 space-y-3">
              {tickets.map((ticket) => (
                <article key={ticket.id} className="rounded-xl border border-slate-800 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{ticket.subject}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {ticket.ticket_code} · {ticket.category.replaceAll('_', ' ')} · {new Date(ticket.created_at.replace(' ', 'T') + 'Z').toLocaleString()}
                      </p>
                      {role === 'su' && (
                        <p className="mt-1 text-sm text-slate-300">
                          Raised by {ticket.raised_by_name ?? 'Admin'}{ticket.raised_by_designation ? ` (${ticket.raised_by_designation})` : ''}
                        </p>
                      )}
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ticket.status === 'resolved' ? 'bg-emerald-900 text-emerald-200' : ticket.status === 'rejected' ? 'bg-red-900 text-red-200' : ticket.status === 'in_progress' ? 'bg-amber-900 text-amber-200' : 'bg-slate-800 text-slate-200'}`}>
                      {ticket.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm text-slate-200">{ticket.description}</p>
                  {(ticket.cryptera_id || ticket.related_ref) && (
                    <p className="mt-2 text-sm text-slate-400">
                      {ticket.cryptera_id && `Cryptera ID: ${ticket.cryptera_id}`}
                      {ticket.cryptera_id && ticket.related_ref && ' · '}
                      {ticket.related_ref && `Reference: ${ticket.related_ref}`}
                    </p>
                  )}
                  {role === 'admin' ? (
                    <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/50 p-3 text-sm">
                      <p className="text-slate-400">SU resolution note</p>
                      <p className="mt-1 whitespace-pre-wrap text-slate-200">{ticket.resolution_note || 'No resolution note yet.'}</p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {ticket.is_seen_by_su === 0 && (
                        <button type="button" disabled={busyTicketId === ticket.id} onClick={() => void updateTicket(ticket, { is_seen_by_su: 1 })} className="min-h-10 rounded-lg border border-red-700 px-3 py-2 text-sm font-semibold text-red-200 disabled:opacity-60">
                          Mark Read
                        </button>
                      )}
                      <label className="block text-sm text-slate-300">Resolution note
                        <textarea rows={2} value={resolutionNotes[ticket.id] ?? ''} onChange={(event) => setResolutionNotes((current) => ({ ...current, [ticket.id]: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {(['in_progress', 'resolved', 'rejected'] as const).map((nextStatus) => (
                          <button
                            key={nextStatus}
                            type="button"
                            disabled={busyTicketId === ticket.id}
                            onClick={() => void updateTicket(ticket, {
                              status: nextStatus,
                              resolution_note: resolutionNotes[ticket.id] ?? '',
                            })}
                            className={`min-h-10 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-60 ${nextStatus === 'resolved' ? 'border-emerald-700 text-emerald-200' : nextStatus === 'rejected' ? 'border-red-700 text-red-200' : 'border-amber-700 text-amber-200'}`}
                          >
                            Mark {nextStatus.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              ))}
              {tickets.length === 0 && <p className="text-sm text-slate-400">No tickets found.</p>}
            </div>
            <div className="mt-5 flex items-center justify-between">
              <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="min-h-10 rounded-lg border border-slate-600 px-4 py-2 text-sm disabled:opacity-40">Previous</button>
              <span className="text-sm text-slate-400">Page {page}</span>
              <button type="button" disabled={!hasNextPage || loading} onClick={() => setPage((current) => current + 1)} className="min-h-10 rounded-lg border border-slate-600 px-4 py-2 text-sm disabled:opacity-40">Next</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
