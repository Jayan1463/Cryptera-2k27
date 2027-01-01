import { useEffect, useState } from 'react';
import { api } from '../lib/api';

const FORM_CONTROLS = [
  { key: 'form_status_tech', label: 'Tech Pass' },
  { key: 'form_status_nontech', label: 'Non-Tech Pass' },
  { key: 'form_status_general', label: 'General Mix Pass' },
  { key: 'form_status_workshop', label: 'Workshops' },
  { key: 'form_status_online', label: 'Online Events' },
  { key: 'form_status_flagship', label: 'Flagship Events' },
] as const;

const GLOBAL_SWITCHES = [
  { key: 'registrations_open', label: 'Registrations Master Switch' },
  { key: 'maintenance_mode', label: 'Paused for Maintenance' },
  { key: 'spot_booking_only', label: 'Registrations Full / Only Spot Booking' },
  { key: 'global_payment_verify_locked', label: 'Global Lock Payment Verification' },
  { key: 'global_checkin_locked', label: 'Global Lock Check-In Desk' },
] as const;

const PRICE_INPUTS = [
  { key: 'price_tech', label: 'Tech' },
  { key: 'price_nontech', label: 'Non-Tech' },
  { key: 'price_general', label: 'General' },
  { key: 'price_workshop_1', label: 'Workshop 1' },
  { key: 'price_workshop_2', label: 'Workshop 2' },
  { key: 'price_workshop_3', label: 'Workshop 3' },
  { key: 'price_workshop_4', label: 'Workshop 4' },
  { key: 'price_online', label: 'Online' },
] as const;

type Settings = Record<string, string>;

function initialSettings(): Settings {
  const values: Settings = {};
  for (const form of FORM_CONTROLS) values[form.key] = 'soon';
  for (const toggle of GLOBAL_SWITCHES) values[toggle.key] = '0';
  for (const price of PRICE_INPUTS) values[price.key] = '';
  return values;
}

export function SuOperationsPanel() {
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    const result = await api<{
      settings: { key: string; value: string; updated_at: string }[];
    }>('/api/su/settings');
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not load operations settings.');
      return;
    }
    const next = initialSettings();
    for (const setting of result.data?.settings ?? []) {
      if (Object.prototype.hasOwnProperty.call(next, setting.key)) {
        next[setting.key] = setting.value;
      }
    }
    setSettings(next);
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(
    changes: Record<string, string | boolean>,
    successMessage: string,
  ) {
    setBusy(true);
    setError('');
    setFeedback('');
    const result = await api<{ settings: Settings }>('/api/su/settings', {
      method: 'PATCH',
      body: JSON.stringify(changes),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not save settings.');
      return false;
    }
    setSettings((current) => ({
      ...current,
      ...Object.fromEntries(
        Object.entries(changes).map(([key, value]) => [
          key,
          typeof value === 'boolean' ? (value ? '1' : '0') : value,
        ]),
      ),
    }));
    setFeedback(successMessage);
    return true;
  }

  async function toggle(key: string) {
    const nextValue = settings[key] === '1' ? '0' : '1';
    await save({ [key]: nextValue === '1' }, 'Operational switch updated.');
  }

  async function savePrices() {
    const changes: Settings = {};
    for (const price of PRICE_INPUTS) {
      const value = settings[price.key]?.trim() ?? '';
      if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) <= 0) {
        setError(`${price.label} price must be a positive whole number.`);
        setFeedback('');
        return;
      }
      changes[price.key] = value;
    }
    await save(changes, 'Pass and combo prices saved.');
  }

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
      {feedback && (
        <p role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">
          {feedback}
        </p>
      )}
      {loading ? (
        <p className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-slate-300">
          Loading operations settings...
        </p>
      ) : (
        <>
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
            <h2 className="text-xl font-semibold">Per-Form Status Controls</h2>
            <p className="mt-1 text-sm text-slate-400">
              Set the registration state for each public form.
            </p>
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {FORM_CONTROLS.map((form) => (
                <div key={form.key} className="rounded-xl border border-slate-800 p-4">
                  <h3 className="font-semibold">{form.label}</h3>
                  <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={`${form.label} status`}>
                    {(['soon', 'open', 'closed'] as const).map((status) => {
                      const selected = settings[form.key] === status;
                      const tone =
                        status === 'open'
                          ? 'border-emerald-500 bg-emerald-900/70 text-emerald-100'
                          : status === 'closed'
                            ? 'border-red-500 bg-red-900/70 text-red-100'
                            : 'border-amber-500 bg-amber-900/70 text-amber-100';
                      return (
                        <button
                          key={status}
                          type="button"
                          aria-pressed={selected}
                          disabled={busy}
                          onClick={() => void save({ [form.key]: status }, `${form.label} status saved.`)}
                          className={`min-h-11 rounded-lg border px-2 py-2 text-sm font-semibold capitalize disabled:opacity-60 ${selected ? tone : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}
                        >
                          {status === 'soon' ? 'Soon' : status === 'open' ? 'Open' : 'Closed'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-orange-900 bg-slate-900 p-4 sm:p-6">
            <h2 className="text-xl font-semibold text-orange-200">Global Emergency Switches</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {GLOBAL_SWITCHES.map((item) => {
                const enabled = settings[item.key] === '1';
                return (
                  <div key={item.key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 p-4">
                    <div>
                      <p className="font-semibold">{item.label}</p>
                      <p className={`mt-1 text-sm ${enabled ? 'text-amber-300' : 'text-emerald-300'}`}>
                        {enabled ? 'Enabled' : 'Disabled'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={enabled}
                      onClick={() => void toggle(item.key)}
                      className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-60 ${enabled ? 'border-red-700 text-red-200 hover:bg-red-950' : 'border-emerald-700 text-emerald-200 hover:bg-emerald-950'}`}
                    >
                      {enabled ? 'Turn Off' : 'Turn On'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Pass &amp; Combo Prices</h2>
                <p className="mt-1 text-sm text-slate-400">Enter positive whole-number prices.</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void savePrices()}
                className="min-h-11 rounded-lg bg-amber-400 px-5 py-2 font-semibold text-slate-950 disabled:opacity-60"
              >
                {busy ? 'Saving...' : 'Save Prices'}
              </button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PRICE_INPUTS.map((price) => (
                <label key={price.key} className="block text-sm text-slate-300">
                  {price.label}
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={settings[price.key]}
                    onChange={(event) =>
                      setSettings((current) => ({
                        ...current,
                        [price.key]: event.target.value,
                      }))
                    }
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-slate-100"
                  />
                </label>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
