import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';

export function PasswordSettings() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFeedback('');
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setBusy(true);
    const result = await api('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Password could not be changed.');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setFeedback('Password changed successfully.');
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-100">Change password</h2>
      <form className="mt-5 max-w-lg space-y-4" onSubmit={submit}>
        {[
          ['Current password', currentPassword, setCurrentPassword, 'current-password'],
          ['New password', newPassword, setNewPassword, 'new-password'],
          ['Confirm new password', confirmPassword, setConfirmPassword, 'new-password'],
        ].map(([label, value, setter, autoComplete]) => (
          <label key={String(label)} className="block text-sm text-slate-300">
            {String(label)}
            <input
              type="password"
              required
              autoComplete={String(autoComplete)}
              value={String(value)}
              onChange={(event) => (setter as (value: string) => void)(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-amber-400"
            />
          </label>
        ))}
        {error && <p role="alert" className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">{error}</p>}
        {feedback && <p role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">{feedback}</p>}
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 rounded-lg bg-amber-400 px-5 py-2 font-semibold text-slate-950 disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Change password'}
        </button>
      </form>
    </section>
  );
}
