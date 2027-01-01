import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { compressImage } from '../lib/compress';

interface QrAccount {
  id: number;
  owner_name: string;
  phone: string;
  label: string;
  image_url: string;
  image_key?: string;
  is_active: number;
  version: number;
  updated_by?: number;
  created_at?: string;
  updated_at: string;
  updated_by_name?: string | null;
  updated_by_designation?: string | null;
  changed_by_name?: string | null;
  changed_by_designation?: string | null;
}

interface HistoryEntry {
  id: number;
  qr_account_id: number;
  version: number;
  owner_name: string;
  phone: string;
  image_url: string;
  action: string;
  changed_by: number | null;
  changed_at: string;
  changer_name: string | null;
  changer_designation: string | null;
}

function formatTime(value?: string | null): string {
  if (!value) return 'Unknown';
  const date = new Date(value.replace(' ', 'T') + 'Z');
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function changedBy(qr: QrAccount): string {
  const name = qr.updated_by_name ?? qr.changed_by_name;
  const designation = qr.updated_by_designation ?? qr.changed_by_designation;
  if (name && designation) return `${name} (${designation})`;
  return name ?? designation ?? 'Unknown';
}

export function QrManager({ role }: { role: 'admin' | 'su' }) {
  const [accounts, setAccounts] = useState<QrAccount[]>([]);
  const [active, setActive] = useState<QrAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [conflict, setConflict] = useState<Record<string, unknown> | null>(null);

  const [history, setHistory] = useState<HistoryEntry[] | null>(null);
  const [historyAccount, setHistoryAccount] = useState<QrAccount | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [replaceAccount, setReplaceAccount] = useState<QrAccount | null>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceFileName, setReplaceFileName] = useState('');
  const [replacePreview, setReplacePreview] = useState('');
  const [replaceStats, setReplaceStats] = useState('');
  const [replaceBusy, setReplaceBusy] = useState(false);

  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [label, setLabel] = useState('');
  const [addFile, setAddFile] = useState<File | null>(null);
  const [addFileName, setAddFileName] = useState('');
  const [addPreview, setAddPreview] = useState('');
  const [addStats, setAddStats] = useState('');
  const [addBusy, setAddBusy] = useState(false);

  async function refresh() {
    setLoading(true);
    setError('');
    setConflict(null);
    const [activeResult, listResult] = await Promise.all([
      api<QrAccount | null>('/api/qr/active'),
      api<{ qr_accounts: QrAccount[] }>('/api/qr'),
    ]);
    if (!listResult.ok) {
      setError(listResult.error ?? 'Could not load QR accounts.');
      setLoading(false);
      return;
    }
    const list = listResult.data?.qr_accounts ?? [];
    setAccounts(list);
    const protectedActive = list.find((item) => item.is_active === 1) ?? null;
    setActive(
      protectedActive ??
        (activeResult.ok ? activeResult.data : null),
    );
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function setActiveQr(account: QrAccount) {
    setError('');
    setFeedback('');
    setConflict(null);
    const result = await api(`/api/qr/${account.id}/activate`, {
      method: 'POST',
      body: JSON.stringify({ expected_active_id: active?.id }),
    });
    if (result.status === 409) {
      setConflict(
        (result.data as Record<string, unknown> | null) ?? {
          error: 'Another admin updated the QR.',
        },
      );
      return;
    }
    if (!result.ok) {
      setError(result.error ?? 'Could not set the active QR.');
      return;
    }
    setFeedback('Active QR updated.');
    await refresh();
  }

  async function openHistory(account: QrAccount) {
    setHistoryAccount(account);
    setHistoryLoading(true);
    setHistory(null);
    const result = await api<{ history: HistoryEntry[] }>(
      `/api/qr/${account.id}/history`,
    );
    setHistoryLoading(false);
    if (!result.ok) {
      setHistory([]);
      setError(result.error ?? 'Could not load history.');
      return;
    }
    setHistory(result.data?.history ?? []);
  }

  async function chooseReplace(file: File) {
    setReplaceFile(null);
    setReplaceFileName(file.name);
    setReplacePreview('');
    setReplaceStats('');
    setError('');
    try {
      const result = await compressImage(file, 'qr');
      setReplaceFile(result.file);
      setReplacePreview(URL.createObjectURL(result.file));
      setReplaceStats(`Original: ${result.originalKB} KB -> Compressed: ${result.compressedKB} KB`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Image compression failed.');
    }
  }

  async function replaceImage(event: FormEvent) {
    event.preventDefault();
    if (!replaceAccount || !replaceFile) {
      setError('Choose a replacement QR image.');
      return;
    }
    setReplaceBusy(true);
    setError('');
    setConflict(null);
    const form = new FormData();
    form.set('image', replaceFile);
    form.set('expected_version', String(replaceAccount.version));
    const result = await api(`/api/qr/${replaceAccount.id}/image`, {
      method: 'PUT',
      body: form,
    });
    setReplaceBusy(false);
    if (result.status === 409) {
      setConflict(
        (result.data as Record<string, unknown> | null) ?? {
          error: 'Another admin updated the QR.',
        },
      );
      return;
    }
    if (!result.ok) {
      setError(result.error ?? 'Could not replace the QR image.');
      return;
    }
    setFeedback('QR image replaced.');
    setReplaceAccount(null);
    setReplaceFile(null);
    setReplaceFileName('');
    setReplacePreview('');
    await refresh();
  }

  async function chooseAddFile(file: File) {
    setAddFile(null);
    setAddFileName(file.name);
    setAddPreview('');
    setAddStats('');
    setError('');
    try {
      const result = await compressImage(file, 'qr');
      setAddFile(result.file);
      setAddPreview(URL.createObjectURL(result.file));
      setAddStats(`Original: ${result.originalKB} KB -> Compressed: ${result.compressedKB} KB`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Image compression failed.');
    }
  }

  async function addAccount(event: FormEvent) {
    event.preventDefault();
    if (!addFile) {
      setError('Choose a QR image.');
      return;
    }
    setAddBusy(true);
    setError('');
    setFeedback('');
    const form = new FormData();
    form.set('owner_name', ownerName);
    form.set('phone', phone);
    form.set('label', label);
    form.set('image', addFile);
    const result = await api<{ qr: QrAccount }>('/api/su/qr', {
      method: 'POST',
      body: form,
    });
    setAddBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not add QR account.');
      return;
    }
    setOwnerName('');
    setPhone('');
    setLabel('');
    setAddFile(null);
    setAddFileName('');
    setAddPreview('');
    setAddStats('');
    setFeedback('QR account added.');
    await refresh();
  }

  function conflictMessage(): string {
    if (!conflict) return '';
    const latest =
      (conflict.latest as QrAccount | undefined) ??
      (conflict.current_active as QrAccount | undefined);
    const changer =
      typeof conflict.latest_changed_by === 'string'
        ? conflict.latest_changed_by
        : latest?.changed_by_name ?? latest?.updated_by_name;
    const when = latest?.updated_at;
    return `${changer ? `Changed by ${changer}.` : 'Another admin updated the QR.'}${when ? ` Updated at ${formatTime(when)}.` : ''}`;
  }

  if (loading) {
    return <p className="text-sm text-slate-400">Loading QR accounts...</p>;
  }

  return (
    <div className="space-y-6">
      {conflict && (
        <aside role="alert" className="rounded-xl border border-amber-600 bg-amber-950/60 p-4 text-amber-100">
          <p className="font-semibold">Another admin updated the QR since this page opened.</p>
          <p className="mt-1 text-sm">{conflictMessage()}</p>
          <button type="button" onClick={() => void refresh()} className="mt-3 min-h-10 rounded-lg border border-amber-400 px-4 py-2 text-sm font-semibold">
            Refresh Now
          </button>
        </aside>
      )}
      {error && <p role="alert" className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">{error}</p>}
      {feedback && <p role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">{feedback}</p>}

      <section className="rounded-2xl border border-amber-700/60 bg-slate-900 p-4 sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-300">Currently active QR</h2>
        {active ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(180px,240px)_1fr] sm:items-center">
            <img src={active.image_url} alt={`Active QR for ${active.owner_name}`} className="max-h-72 w-full rounded-xl border border-slate-700 bg-white object-contain p-2" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-slate-400">Owner</dt><dd>{active.owner_name}</dd>
              <dt className="text-slate-400">Phone</dt><dd>{active.phone}</dd>
              <dt className="text-slate-400">Label</dt><dd>{active.label || 'No label'}</dd>
              <dt className="text-slate-400">Version</dt><dd>{active.version}</dd>
              <dt className="text-slate-400">Last changed by</dt><dd>{changedBy(active)}</dd>
              <dt className="text-slate-400">When</dt><dd>{formatTime(active.updated_at)}</dd>
            </dl>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-400">No active QR account.</p>
        )}
      </section>

      {role === 'su' && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
          <h2 className="text-lg font-semibold">Add New QR Account</h2>
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={addAccount}>
            <label className="text-sm text-slate-300">Owner name
              <input required value={ownerName} onChange={(event) => setOwnerName(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3" />
            </label>
            <label className="text-sm text-slate-300">Phone
              <input required value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3" />
            </label>
            <label className="text-sm text-slate-300 sm:col-span-2">Label (optional)
              <input value={label} onChange={(event) => setLabel(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3" />
            </label>
            <div className="text-sm text-slate-300 sm:col-span-2">
              <label className="flex min-h-16 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-amber-600 bg-slate-950/60 px-4 py-4 text-center font-bold transition hover:border-amber-400 focus-within:border-amber-400">
                <span className="underline decoration-2 underline-offset-4">Choose QR Image File</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void chooseAddFile(file);
                  }}
                  className="sr-only"
                />
              </label>
              {addFile && <p className="mt-2 break-all font-medium text-slate-100">{addFileName}</p>}
              {addStats && <p className="mt-1 font-semibold text-slate-200">{addStats}</p>}
            </div>
            {addPreview && <img src={addPreview} alt="Compressed QR preview" className="h-40 w-40 rounded-lg border border-slate-700 bg-white object-contain p-2" />}
            <button type="submit" disabled={addBusy || !addFile} className="min-h-11 rounded-lg bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60 sm:w-fit">
              {addBusy ? 'Uploading...' : 'Add QR Account'}
            </button>
          </form>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">All QR accounts</h2>
        {accounts.map((account) => (
          <article key={account.id} className="grid gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4 lg:grid-cols-[120px_1fr_auto] lg:items-center">
            <img src={account.image_url} alt={`QR for ${account.owner_name}`} className="h-28 w-28 rounded-lg border border-slate-700 bg-white object-contain p-1" />
            <div className="text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-slate-100">{account.owner_name}</h3>
                {account.is_active === 1 && <span className="rounded-full bg-emerald-900 px-2 py-1 text-xs text-emerald-200">Active</span>}
              </div>
              <p className="text-slate-400">{account.phone}{account.label ? ` · ${account.label}` : ''}</p>
              <p className="mt-1 text-slate-400">Version {account.version} · {changedBy(account)} · {formatTime(account.updated_at)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={account.is_active === 1} onClick={() => void setActiveQr(account)} className="min-h-10 rounded-lg border border-slate-600 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40">
                Set Active
              </button>
              {role === 'su' && (
                <button type="button" onClick={() => { setReplaceAccount(account); setReplaceFile(null); setReplaceFileName(''); setReplacePreview(''); setReplaceStats(''); setConflict(null); }} className="min-h-10 rounded-lg border border-amber-600 px-3 py-2 text-sm text-amber-300">
                  Replace QR Image
                </button>
              )}
              <button type="button" onClick={() => void openHistory(account)} className="min-h-10 rounded-lg border border-slate-600 px-3 py-2 text-sm">
                View History
              </button>
            </div>
          </article>
        ))}
      </section>

      {role === 'su' && replaceAccount && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Replace QR image">
          <form onSubmit={replaceImage} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5">
            <h2 className="text-lg font-semibold text-amber-300">Replace QR image</h2>
            <p className="mt-2 rounded-lg border border-amber-800 bg-amber-950/40 p-3 text-sm text-amber-100">
              Warning: replacing this QR will affect payments until the image is verified. Current version: {replaceAccount.version}. Last changed by {changedBy(replaceAccount)} at {formatTime(replaceAccount.updated_at)}.
            </p>
            <img src={replaceAccount.image_url} alt="Previous QR" className="mt-4 h-52 w-full rounded-lg border border-slate-700 bg-white object-contain p-2" />
            <div className="mt-4 block text-sm text-slate-300">
              <label className="flex min-h-16 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-amber-600 bg-slate-950/60 px-4 py-4 text-center font-bold transition hover:border-amber-400 focus-within:border-amber-400">
                <span className="underline decoration-2 underline-offset-4">Choose QR Image File</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) void chooseReplace(file);
                  }}
                  className="sr-only"
                />
              </label>
              {replaceFile && <p className="mt-2 break-all font-medium text-slate-100">{replaceFileName}</p>}
              {replaceStats && <p className="mt-1 font-semibold text-slate-200">{replaceStats}</p>}
            </div>
            {replacePreview && <img src={replacePreview} alt="Compressed replacement preview" className="mt-3 h-52 w-full rounded-lg border border-slate-700 bg-white object-contain p-2" />}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => { setReplaceAccount(null); setReplaceFileName(''); }} className="min-h-10 rounded-lg border border-slate-600 px-4 py-2">Cancel</button>
              <button type="submit" disabled={replaceBusy || !replaceFile} className="min-h-10 rounded-lg bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60">{replaceBusy ? 'Replacing...' : 'Replace Image'}</button>
            </div>
          </form>
        </div>
      )}

      {historyAccount && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="QR history">
          <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">History · {historyAccount.owner_name}</h2>
              <button type="button" onClick={() => setHistoryAccount(null)} className="min-h-10 rounded-lg border border-slate-600 px-3 py-2">Close</button>
            </div>
            {historyLoading ? (
              <p className="mt-4 text-sm text-slate-400">Loading history...</p>
            ) : (
              <div className="mt-4 space-y-3">
                {(history ?? []).map((entry) => (
                  <article key={entry.id} className="rounded-lg border border-slate-800 p-3 text-sm">
                    <p><strong>{entry.action}</strong> · Version {entry.version}</p>
                    <p className="text-slate-400">{entry.changer_name ?? 'Unknown'}{entry.changer_designation ? ` (${entry.changer_designation})` : ''} · {formatTime(entry.changed_at)}</p>
                  </article>
                ))}
                {history?.length === 0 && <p className="text-sm text-slate-400">No history found.</p>}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
