import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';

function Feedback({
  error,
  message,
}: {
  error: string;
  message: string;
}) {
  return (
    <>
      {error && (
        <p role="alert" className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">
          {message}
        </p>
      )}
    </>
  );
}

function LoginPasswordForm() {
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
    setFeedback('Login password changed successfully.');
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-100">Change Login Password</h2>
      <form className="mt-5 max-w-lg space-y-4" onSubmit={submit}>
        <PasswordInput
          label="Current login password"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
        />
        <PasswordInput
          label="New login password"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          minLength={8}
        />
        <PasswordInput
          label="Confirm new login password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          minLength={8}
        />
        <Feedback error={error} message={feedback} />
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 rounded-lg bg-amber-400 px-5 py-2 font-semibold text-slate-950 disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Change Login Password'}
        </button>
      </form>
    </section>
  );
}

function VaultPasswordForm() {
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
      setError('Private Space password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Private Space password and confirmation do not match.');
      return;
    }
    setBusy(true);
    const result = await api<{ ok: boolean }>('/api/auth/change-vault-password', {
      method: 'POST',
      body: JSON.stringify({
        current_vault_password: currentPassword,
        new_vault_password: newPassword,
      }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Private Space password could not be changed.');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setFeedback('Your Private Space password changed successfully.');
  }

  return (
    <section className="rounded-2xl border border-violet-800 bg-slate-900 p-4 sm:p-6">
      <h2 className="text-lg font-semibold text-violet-200">
        Change My Private Space Password
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        This password is personal to your account and is separate from your login password.
      </p>
      <form className="mt-5 max-w-lg space-y-4" onSubmit={submit}>
        <PasswordInput
          label="Current Private Space password"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
        />
        <PasswordInput
          label="New Private Space password"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          minLength={8}
        />
        <PasswordInput
          label="Confirm new Private Space password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
          minLength={8}
        />
        <Feedback error={error} message={feedback} />
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 rounded-lg bg-violet-400 px-5 py-2 font-semibold text-slate-950 disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Change Private Space Password'}
        </button>
      </form>
    </section>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  autoComplete,
  minLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  minLength?: number;
}) {
  return (
    <label className="block text-sm text-slate-300">
      {label}
      <input
        type="password"
        required
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-amber-400"
      />
    </label>
  );
}

export function PasswordSettings() {
  return (
    <div className="space-y-6">
      <LoginPasswordForm />
      <VaultPasswordForm />
    </div>
  );
}
