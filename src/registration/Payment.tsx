import { useState } from 'react';
import {
  compressReceipt,
  request,
  profileOnly,
  type Profile,
  type Track,
  type EventOption,
  type Meta,
  type Order,
  type Confirmation,
} from './api';
import type { Extras } from './Details';

export interface Application {
  track: Track;
  selected: EventOption[];
  profile: Profile;
  members: Profile[];
  extras: Extras;
}
export async function submitRegistration(
  application: Application,
  txn: string,
  receipt: File,
): Promise<Confirmation> {
  const { track, profile, selected, members, extras } = application;
  const data = new FormData();
  const person = profileOnly(profile);
  for (const [key, value] of Object.entries(person)) data.set(key, value);
  if (extras.referral_code.trim())
    data.set('referral_code', extras.referral_code.trim());
  if (track !== 'workshop' && extras.heard_from.trim())
    data.set(
      'heard_from',
      JSON.stringify(
        extras.heard_from
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
      ),
    );
  if (track === 'flagship') {
    data.set('event_slug', selected[0].slug);
    data.set('teammates', JSON.stringify(members.map(profileOnly)));
    data.set('team_name', extras.team_name.trim());
    data.set('extra_notes', extras.extra_notes.trim());
  } else {
    data.set(
      'selected_events',
      JSON.stringify(
        selected.map((event) =>
          track === 'online' || track === 'workshop' ? event.slug : event.title,
        ),
      ),
    );
    if (track === 'workshop')
      data.set('expectations', extras.expectations.trim());
  }
  const pass = track === 'tech' || track === 'nontech' || track === 'general';
  if (pass) data.set('track', track);
  data.set('txn_id', txn.trim());
  data.set('receipt', receipt);
  const result = await request<Order & { cryptera_id: string }>(
    '/api/registrations/' + (pass ? 'pass' : track),
    { method: 'POST', body: data },
  );
  if (!result.cryptera_id || !result.order_code)
    throw Error(
      'Unable to confirm this order. Restore your ID to check before retrying.',
    );
  return {
    participant: { ...person, cryptera_id: result.cryptera_id },
    registrations: [result],
  };
}

export function Payment({
  account,
  amount,
  application,
  onSuccess,
  back,
  locked,
  setLocked,
}: {
  account: NonNullable<Meta['active_qr']>;
  amount: number;
  application: Application;
  onSuccess: (record: Confirmation) => void;
  back: () => void;
  locked: boolean;
  setLocked: (busy: boolean) => void;
}) {
  const [error, setError] = useState('');
  const [image, setImage] = useState<'loading' | 'ok' | 'failed'>('loading');
  const [receipt, setReceipt] = useState<File>();
  const [packing, setPacking] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!receipt || locked || packing || image !== 'ok') return;
        const id = new FormData(e.currentTarget).get('transaction') as string;
        if (id.toUpperCase().replace(/[^A-Z0-9]/g, '').length < 6) {
          setError(
            'Enter at least six letters or digits from your transaction ID.',
          );
          return;
        }
        setLocked(true);
        setError('');
        try {
          onSuccess(await submitRegistration(application, id, receipt));
        } catch (err) {
          setError(
            err instanceof TypeError
              ? 'Connection lost. Restore your ID to check your order before retrying.'
              : (err as Error).message,
          );
        } finally {
          setLocked(false);
        }
      }}
    >
      <p>
        {application.profile.name} ·{' '}
        {application.selected.map((e) => e.title).join(', ')}
        {application.members.length > 0
          ? ' · ' + (application.members.length + 1) + ' members'
          : ''}
      </p>
      <div className="reg-payment">
        <div>
          <img
            src={account.image_url}
            alt="Payment QR code"
            onLoad={() => setImage('ok')}
            onError={() => setImage('failed')}
          />
          <strong>{account.owner_name}</strong>
          <p>{account.phone}</p>
        </div>
        <fieldset disabled={locked || image !== 'ok'}>
          <b>Scan to pay ₹{amount}</b>
          <label>
            Transaction ID / UTR
            <input
              required
              name="transaction"
              autoComplete="off"
              onChange={() => setError('')}
            />
          </label>
          <label>
            Payment receipt
            <input
              type="file"
              required
              disabled={packing}
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const source = e.target.files?.[0];
                setReceipt(undefined);
                setError('');
                if (!source) return;
                setPacking(true);
                try {
                  setReceipt(await compressReceipt(source));
                } catch (err) {
                  setError((err as Error).message);
                } finally {
                  setPacking(false);
                }
              }}
            />
          </label>
          <p className="reg-fine" role="status">
            {packing
              ? 'Compressing…'
              : receipt
                ? 'Receipt ready · ' + Math.ceil(receipt.size / 1024) + ' KiB'
                : 'PNG, JPEG or WebP · Compressed to 150 KiB or less on this device.'}
          </p>
        </fieldset>
      </div>
      {image === 'failed' && (
        <p className="reg-error" role="alert">
          Payment unavailable. The QR code could not load.
        </p>
      )}
      {error && (
        <p className="reg-error" role="alert">
          {error}
        </p>
      )}
      <div className="reg-actions">
        <button type="button" disabled={locked} onClick={back}>
          ← Back
        </button>
        <button
          className="reg-primary"
          disabled={!receipt || locked || image !== 'ok' || packing}
        >
          {locked ? 'Submitting…' : 'Submit registration'}
        </button>
      </div>
    </form>
  );
}
