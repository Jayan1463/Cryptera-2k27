import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  ChevronRight,
  Crown,
  Feather,
  FlaskConical,
  Globe,
  LockKeyhole,
  Orbit,
  ScrollText,
  Ticket,
} from 'lucide-react';
import { eventDates } from '../data/programme';
import {
  blankProfile,
  formLabel,
  loadParticipant,
  money,
  optionsFor,
  priceFor,
  profileOnly,
  request,
  saveParticipant,
  tracks,
  type Confirmation,
  type EntryPoint,
  type EventOption,
  type Meta,
  type Profile,
  type Status,
  type Track,
} from './api';
import { useCatalogue, useStatus } from './Availability';
import { Details, PersonFields, blankExtras } from './Details';
import { IdPass } from './IdPass';
import { Payment } from './Payment';
import './registration.css';

const icons = {
  tech: Orbit,
  nontech: Feather,
  general: Ticket,
  workshop: FlaskConical,
  online: Globe,
  flagship: Crown,
};
const steps = ['Pass', 'Events', 'Details', 'Payment'];
type Page =
  | 'passes'
  | 'events'
  | 'details'
  | 'payment'
  | 'restore'
  | 'restored'
  | 'success'
  | 'saved';
const titles: Record<Page, string> = {
  passes: 'Choose your pass',
  events: 'Choose your events',
  details: 'Your details',
  payment: 'Payment',
  restore: 'Restore your ID',
  restored: 'ID restored',
  success: 'Registration received',
  saved: 'Your Cryptera ID',
};
const passOrder = Object.keys(tracks) as Track[];
function priceLabel(track: Track, prices: Status['prices'], meta?: Meta) {
  if (track === 'flagship') {
    const fees =
      meta?.events.flagship
        .filter((e) => e.is_open && e.fee > 0)
        .map((e) => priceFor(track, prices, [e], e.min_team_size)) ?? [];
    return fees.length ? 'From ' + money(Math.min(...fees)) : 'By event';
  }
  if (track === 'workshop')
    return prices.workshop_1
      ? 'From ' + money(prices.workshop_1)
      : 'By selection';
  return money(prices[track]);
}

function EventChoices({
  track,
  options,
  chosen,
  select,
}: {
  track: Track;
  options: EventOption[];
  chosen: string[];
  select: (values: string[]) => void;
}) {
  const single = track === 'flagship';
  const workshop = track === 'workshop';
  return (
    <>
      <p>
        {single
          ? 'Choose one event. Team size includes you.'
          : workshop
            ? 'Select one to four workshops.'
            : 'Select at least one event.'}
      </p>
      <div className="reg-events">
        {options.map((event) => {
          const checked = chosen.includes(event.slug);
          const disabled =
            !event.is_open || (!checked && workshop && chosen.length >= 4);
          return (
            <label
              key={event.id}
              data-selected={checked}
              aria-disabled={disabled}
            >
              <input
                name="event"
                type={single ? 'radio' : 'checkbox'}
                checked={checked}
                disabled={disabled}
                onChange={() =>
                  select(
                    single
                      ? [event.slug]
                      : checked
                        ? chosen.filter((s) => s !== event.slug)
                        : [...chosen, event.slug],
                  )
                }
              />
              <span>
                <b>{event.title}</b>
                <span>
                  {event.is_open
                    ? [event.event_date, event.venue]
                        .filter(Boolean)
                        .join(' · ')
                    : 'Closed'}
                </span>
                {single && (
                  <span>
                    {money(event.fee)} per{' '}
                    {event.fee_type === 'per_team' ? 'team' : 'person'} ·{' '}
                    {event.min_team_size === event.max_team_size
                      ? event.min_team_size
                      : event.min_team_size + '–' + event.max_team_size}{' '}
                    {event.max_team_size === 1 ? 'person' : 'people'}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      {!options.length && <p>No events are listed for this pass yet.</p>}
    </>
  );
}

function Restore({
  complete,
  back,
}: {
  complete: (value: Confirmation) => void;
  back: () => void;
}) {
  const [person, setPerson] = useState(blankProfile);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        const { email, phone } = profileOnly(person);
        try {
          const result = await request<Confirmation>(
            '/api/participants/lookup',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, phone }),
            },
          );
          if (!result.participant?.cryptera_id)
            throw Error('No Cryptera ID found.');
          complete(result);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <p>
        Use the email and phone number from your registration. Your profile will
        be saved on this device.
      </p>
      <PersonFields lookup value={person} change={setPerson} />
      {error && (
        <p role="alert" className="reg-error">
          {error}
        </p>
      )}
      <div className="reg-actions">
        <button type="button" disabled={busy} onClick={back}>
          ← Back
        </button>
        <button className="reg-primary" disabled={busy}>
          {busy ? 'Searching…' : 'Restore ID'}
        </button>
      </div>
    </form>
  );
}

export default function Registration({
  initial,
  standalone = false,
}: {
  initial?: EntryPoint;
  standalone?: boolean;
}) {
  const status = useStatus();
  // The visitor may have spent several minutes in the castle before opening registration.
  const refreshStatus = status.retry;
  useEffect(() => {
    if (!standalone) refreshStatus();
  }, [standalone, refreshStatus]);
  const catalogue = useCatalogue();
  const meta = catalogue.data;
  const settings = status.data;
  const [page, setPage] = useState<Page>(initial ? 'events' : 'passes');
  const [track, setTrack] = useState<Track>(initial?.track ?? 'tech');
  const [chosen, setChosen] = useState<string[]>(
    initial?.event ? [initial.event] : [],
  );
  const [saved, setSaved] = useState(loadParticipant);
  const [profile, setProfile] = useState<Profile>(() =>
    saved ? profileOnly(saved) : blankProfile,
  );
  const [members, setMembers] = useState<Profile[]>([]);
  const [extras, setExtras] = useState(blankExtras);
  const [record, setRecord] = useState<Confirmation>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const options = meta ? optionsFor(track, meta.events) : [];
  const selected = options.filter((e) => chosen.includes(e.slug) && e.is_open);
  const valid = selected.length > 0 && selected.length === chosen.length;
  const event = selected[0];
  const flagship = track === 'flagship';
  const teamSize =
    flagship && event ? Math.max(event.min_team_size, members.length + 1) : 1;
  const amount = settings
    ? priceFor(track, settings.prices, selected, teamSize)
    : 0;
  const priced =
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    meta &&
    amount === priceFor(track, meta.prices, selected, teamSize);
  const qr = meta?.active_qr;
  const payable = qr?.image_url && qr.owner_name && qr.phone;
  const currentQuote = JSON.stringify([
    amount,
    qr?.id,
    qr?.version,
    qr?.image_url,
    qr?.owner_name,
    qr?.phone,
    selected.map((e) => e.title),
  ]);
  const failed = status.failed || catalogue.failed;
  const maintenance =
    settings?.maintenance_mode || meta?.status?.maintenance_mode;
  const step = ['passes', 'events', 'details', 'payment'].indexOf(page);
  const blocked = maintenance || settings?.maintenance_mode !== false || failed;
  function availability(id: Track) {
    const state = settings?.forms[id];
    return state === 'open' && meta ? meta.forms[id] : state;
  }
  function go(to: Page) {
    setError('');
    setPage(to);
  }
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
    heading.current
      ?.closest('.registration')
      ?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }, [page]);
  function finish(value: Confirmation, to: 'success' | 'restored') {
    saveParticipant(value.participant);
    setSaved(value.participant);
    setProfile(profileOnly(value.participant));
    setMembers([]);
    setExtras(blankExtras);
    setChosen([]);
    setRecord(value);
    go(to);
  }
  function forget() {
    saveParticipant(null);
    setSaved(null);
    setProfile(blankProfile);
    setMembers([]);
    setExtras(blankExtras);
    setChosen([]);
    setRecord(undefined);
    go('passes');
  }
  const title =
    page === 'events'
      ? tracks[track]
      : page === 'details' && flagship && event?.max_team_size > 1
        ? 'Team details'
        : titles[page];
  const back = (
    <button type="button" onClick={() => go('passes')}>
      <ArrowLeft size={16} /> All passes
    </button>
  );
  const retry = (
    <button
      type="button"
      onClick={() => {
        status.retry();
        catalogue.retry();
      }}
    >
      Try again
    </button>
  );
  const warning = failed
    ? 'Registration service unavailable.'
    : maintenance
      ? 'Registration is paused for maintenance.'
      : !settings || !meta
        ? 'Checking availability…'
        : availability(track) !== 'open'
          ? formLabel(availability(track))
          : '';
  const showForm = step > 0 && !warning && !blocked;
  const invalidTeam =
    flagship &&
    event &&
    (members.length + 1 < event.min_team_size ||
      members.length + 1 > event.max_team_size);
  return (
    <div className={'registration' + (standalone ? ' reg-page' : '')}>
      {standalone && (
        <a href="/" className="reg-home">
          <ArrowLeft size={17} />
          Back to castle
        </a>
      )}
      <div className="reg-stage">
        <div className="reg-mast">
          <img
            src="/cryptera.webp"
            alt="Cryptera 2K27"
            width="92"
            height="92"
          />
          <div>
            <h1 id="register-heading">Registration</h1>
            <div className="reg-date">✦ &nbsp; {eventDates} &nbsp; ✦</div>
          </div>
        </div>
        {step >= 0 && (
          <ol className="reg-steps" aria-label="Registration progress">
            {steps.map((s, i) => (
              <li
                key={s}
                aria-current={i === step ? 'step' : undefined}
                data-done={i < step}
              >
                <span>{i < step ? <Check size={16} /> : i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        )}
        <div className="reg-paper">
          <img className="reg-quill" src="/quill.webp" alt="" />
          <h2 ref={heading} tabIndex={-1}>
            {title}
          </h2>
          {step >= 0 && settings?.spot_booking_only && (
            <p className="reg-notice">
              Only spot booking is available. Check with the registration desk
              before paying.
            </p>
          )}
          {step >= 0 &&
            settings?.registrations_open === false &&
            !settings.spot_booking_only &&
            !maintenance && (
              <p className="reg-notice">
                General registration is paused. Check each pass for
                availability.
              </p>
            )}
          {step >= 0 &&
            (failed ||
              maintenance ||
              !settings ||
              !meta ||
              (step > 0 && warning)) && (
              <p role="status" className="reg-notice">
                {warning} {failed && retry}
              </p>
            )}
          {step >= 0 &&
            meta &&
            !payable &&
            !maintenance &&
            passOrder.some((t) => availability(t) === 'open') && (
              <p className="reg-notice">
                Payment unavailable. No active QR code.
              </p>
            )}
          {page === 'passes' && (
            <>
              {saved && (
                <div className="reg-return">
                  <button
                    onClick={() => {
                      setRecord({ participant: saved, registrations: [] });
                      go('saved');
                    }}
                  >
                    <Ticket size={18} />
                    {saved.name} · {saved.cryptera_id}
                  </button>
                  <button onClick={forget}>Clear profile</button>
                </div>
              )}
              {(settings || failed) && (
                <div className="reg-options">
                  {passOrder.map((id) => {
                    const Icon = icons[id];
                    const state = availability(id);
                    const disabled = state !== 'open' || blocked || !meta;
                    return (
                      <button
                        key={id}
                        data-track={id}
                        disabled={disabled}
                        onClick={() => {
                          if (track !== id) {
                            setMembers([]);
                            setExtras(blankExtras);
                            setChosen([]);
                          }
                          setTrack(id);
                          go('events');
                        }}
                      >
                        <span className="reg-badge">
                          <Icon size={25} strokeWidth={1.6} />
                        </span>
                        <span>
                          <b>{tracks[id]}</b>
                          <span>
                            {settings
                              ? priceLabel(id, settings.prices, meta)
                              : 'Unavailable'}
                            {state &&
                              state !== 'open' &&
                              ' · ' + formLabel(state)}
                          </span>
                        </span>
                        {disabled ? (
                          <LockKeyhole size={17} />
                        ) : (
                          <ChevronRight size={20} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                className="reg-restore"
                onClick={() => go('restore')}
              >
                <ScrollText size={18} />
                <span>
                  Already registered? <u>Restore ID via Email + Phone</u>
                </span>
              </button>
            </>
          )}
          {step > 0 && (!showForm || (step > 1 && (!valid || invalidTeam))) && (
            <>
              {showForm && (
                <p role="alert">
                  Event availability or team size has changed. Please select
                  again.
                </p>
              )}
              <div className="reg-actions">{back}</div>
            </>
          )}
          {showForm && page === 'events' && (
            <>
              <EventChoices
                track={track}
                options={options}
                chosen={chosen}
                select={(slugs) => {
                  if (flagship) {
                    const target = options.find((e) => e.slug === slugs[0]);
                    setMembers(
                      Array.from(
                        { length: (target?.min_team_size ?? 1) - 1 },
                        () => blankProfile,
                      ),
                    );
                  }
                  setChosen(slugs);
                }}
              />
              {chosen.length !== selected.length && (
                <p role="alert">
                  A selected event is unavailable.{' '}
                  <button onClick={() => setChosen([])}>Clear selection</button>
                </p>
              )}
              <div className="reg-actions">
                {back}
                {valid && (
                  <b aria-live="polite">
                    {money(amount)}
                    {flagship && event.fee_type === 'per_person'
                      ? ' for ' + teamSize
                      : ''}
                  </b>
                )}
                <button
                  className="reg-primary"
                  disabled={!valid || !priced}
                  onClick={() => {
                    if (invalidTeam)
                      setMembers(
                        Array.from(
                          { length: event.min_team_size - 1 },
                          () => blankProfile,
                        ),
                      );
                    go('details');
                  }}
                >
                  Continue <ArrowRight size={17} />
                </button>
              </div>
            </>
          )}
          {showForm && valid && !invalidTeam && page === 'details' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const emails = [profile, ...members].map((p) =>
                  p.email.trim().toLowerCase(),
                );
                if (new Set(emails).size !== emails.length) {
                  setError('Each team member needs a different email address.');
                  return;
                }
                if (!priced || !payable) return;
                setQuote(currentQuote);
                go('payment');
              }}
            >
              <p>
                {tracks[track]} · {selected.map((e) => e.title).join(', ')}
              </p>
              <Details
                track={track}
                event={event}
                profile={profile}
                onProfile={setProfile}
                members={members}
                onMembers={setMembers}
                extras={extras}
                onExtras={setExtras}
              />
              {error && (
                <p role="alert" className="reg-error">
                  {error}
                </p>
              )}
              <div className="reg-actions">
                <button type="button" onClick={() => go('events')}>
                  ← Back
                </button>
                <b aria-live="polite">{money(amount)}</b>
                <button className="reg-primary" disabled={!priced || !payable}>
                  Review payment <ArrowRight size={17} />
                </button>
              </div>
            </form>
          )}
          {showForm &&
            valid &&
            !invalidTeam &&
            page === 'payment' &&
            (qr && payable && priced && quote === currentQuote ? (
              <Payment
                account={qr}
                amount={amount}
                application={{ selected, profile, track, extras, members }}
                back={() => go('details')}
                onSuccess={(record) => finish(record, 'success')}
                locked={busy}
                setLocked={setBusy}
              />
            ) : (
              <>
                <p role="alert">
                  Payment details changed. Review the new total and account
                  before paying.
                </p>
                <button disabled={busy} onClick={() => go('details')}>
                  ← Review details
                </button>
              </>
            ))}
          {page === 'restore' && (
            <Restore
              complete={(record) => finish(record, 'restored')}
              back={() => go('passes')}
            />
          )}
          {record && ['success', 'saved', 'restored'].includes(page) && (
            <>
              <IdPass record={record} />
              <div className="reg-actions">
                <button onClick={forget}>Clear profile</button>
                <button className="reg-primary" onClick={() => go('passes')}>
                  All passes
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
