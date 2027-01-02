import { useCatalogue, useStatus } from '../registration/Availability';
import {
  formLabel,
  money,
  optionsFor,
  type EntryPoint,
  type Track,
} from '../registration/api';
import {
  lazy,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Feather,
  Orbit,
  Globe,
  Bookmark,
  X,
  Crown,
  Ticket,
  ScrollText,
} from 'lucide-react';
import {
  dayTitle,
  programmeDays,
  slotTime,
  officeBearers,
  eventDates,
  volumes,
  type Volume,
  events,
  group,
  heads,
  passes,
  pending,
  sponsors,
  staff,
  type Profile,
  type GuideEvent,
} from '../data/programme';
import { SECTION_ORDER, type TourId } from '../data/tour';
import type { SectionId } from '../data/symposiumData';
import { MemberPortrait, MemberDetails } from './MemberProfile';
import './programme.css';
import { DeveloperProfiles } from './DeveloperProfiles';

type Open = (id: string) => void;
export const Registration = lazy(() => import('../registration/Registration'));
type Register = (choice: EntryPoint) => void;
function Entry({
  choice,
  register,
}: {
  choice: EntryPoint;
  register: Register;
}) {
  const { data } = useStatus();
  const state = data?.forms[choice.track];
  return (
    <button
      className="ribbon"
      disabled={!!data?.maintenance_mode || state !== 'open'}
      onClick={() => register(choice)}
    >
      {data?.maintenance_mode
        ? 'Maintenance'
        : choice.event && state === 'open'
          ? 'Register for this event'
          : formLabel(state)}
    </button>
  );
}

export function EventDetails({
  event: e,
  register,
  saved,
  bookmark,
  close,
}: {
  event: GuideEvent;
  register: Register;
  saved: boolean;
  bookmark: () => void;
  close: () => void;
}) {
  const { data } = useStatus();
  const track: Track =
    e.category === 'Flagship'
      ? 'flagship'
      : e.category === 'Online'
        ? 'online'
        : e.category === 'Technical'
          ? 'tech'
          : 'nontech';
  const { data: meta, failed } = useCatalogue();
  const listed =
    meta &&
    optionsFor(track, meta.events).find(
      (event) => event.slug === e.id || event.title === e.name,
    );
  const fee =
    track === 'flagship'
      ? listed
        ? money(listed.fee) +
          (listed.fee_type === 'per_team' ? ' per team' : ' per person')
        : 'See event registration'
      : money(data?.prices[track]) + ' · Pass';
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="folio"
      ref={ref}
      aria-labelledby="event-title"
      onCancel={close}
      onClick={(ev) => {
        if (ev.target === ref.current) close();
      }}
      onKeyDown={(ev) => {
        if (ev.key !== 'Tab') return;
        const controls = Array.from(
          ref.current!.querySelectorAll<HTMLElement>(
            'button:enabled,a[href],summary',
          ),
        );
        const first = controls[0],
          last = controls[controls.length - 1];
        if (
          ev.shiftKey
            ? document.activeElement === first
            : document.activeElement === last
        ) {
          ev.preventDefault();
          (ev.shiftKey ? last : first).focus();
        }
      }}
    >
      <article className="vellum">
        <button className="dismiss" aria-label="Close event" onClick={close}>
          <X />
        </button>
        <header>
          <small>
            {e.category} · {e.format}
          </small>
          <h2 id="event-title">{e.name}</h2>
          <em>{e.subtitle}</em>
        </header>
        <p>{e.summary}</p>
        {e.schedule.length ? (
          e.schedule.map((slot) => (
            <p key={slot.round ?? slot.day}>
              {dayTitle(slot.day)} · {slotTime(slot)}
            </p>
          ))
        ) : (
          <p>{dayTitle(0)}</p>
        )}
        <dl>
          {[
            ['Participation', e.participation],
            ['Duration', e.duration],
            ['Venue', e.venue || 'TBA'],
            ['Platform', e.platform],
            ['Format', e.rounds_count],
            ['Registration fee', fee],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <h3>Rounds &amp; Rules</h3>
        {!e.rounds.length && <p>{pending}</p>}
        {e.rounds.map((r) => (
          <div key={r.title}>
            <h4>{r.title}</h4>
            <p>{r.details}</p>
          </div>
        ))}
        <h3>Judging Criteria</h3>
        {!e.judging.length && <p>{pending}</p>}
        <ul>
          {e.judging.map((j) => (
            <li key={j}>{j}</li>
          ))}
        </ul>
        <h3>Prizes</h3>
        <p>
          {e.prizes
            .map(
              (amount, i) =>
                ['First', 'Second', 'Third'][i] + ' Prize ₹' + amount,
            )
            .join('  ·  ')}
        </p>
        <h3>Event Coordinators</h3>
        {staff(e).map((p, i) => (
          <div key={i}>
            <strong>{p.name || pending}</strong>
            <MemberDetails p={p} />
          </div>
        ))}
        <h3>Registration</h3>
        <p>{e.reg_tip}</p>
        <details>
          <summary>General application rules</summary>
          <ul>
            <li>
              Enter your own name, email, phone number and college accurately.
              Complete every required field. Incomplete or inaccurate
              applications may be rejected.
            </li>
            <li>
              Check the rounds, duration and platform before submitting. Enter
              as a team only where permitted and follow the stated participation
              format.
            </li>
            <li>
              Keep your payment reference or UTR if a fee applies. Check your
              account for confirmation. A submitted form or payment screenshot
              alone does not confirm registration.
            </li>
            <li>
              Places depend on capacity and official deadlines. Avoid duplicate
              entries for the same event or team.
            </li>
            <li>
              Follow coordinator instructions. Cheating, malpractice or
              plagiarism leads to immediate disqualification.
            </li>
          </ul>
        </details>
        <footer>
          <button aria-pressed={saved} onClick={bookmark}>
            <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
            {saved ? 'Bookmarked' : 'Bookmark'}
          </button>
          {listed?.is_open ? (
            <Entry register={register} choice={{ track, event: listed.slug }} />
          ) : (
            <span className="ribbon" role="status">
              {listed
                ? 'Event closed'
                : failed
                  ? 'Registration unavailable'
                  : meta
                    ? 'Event unavailable'
                    : 'Checking availability…'}
            </span>
          )}
        </footer>
      </article>
    </dialog>
  );
}

function List({ category, open }: { category: string; open: Open }) {
  return (
    <div className="titles">
      {group(category).map((e) => (
        <button key={e.id} data-event={e.id} onClick={() => open(e.id)}>
          {e.name}
        </button>
      ))}
    </div>
  );
}
function BookContents({ category, open }: { category: Volume; open: Open }) {
  return programmeDays.map(({ day, entries }) => {
    const list = entries.filter(({ event }) => event.category === category);
    if (!list.length) return null;
    const note = day === 1 && category === 'Non-Technical';
    return (
      <div className="book-day" key={day}>
        <h4>✦ {dayTitle(day)} ✦</h4>
        <div className="titles">
          {list.map(({ event, key, title }) => (
            <button
              key={key}
              data-event={event.id}
              onClick={() => open(event.id)}
            >
              {title}
              {note &&
                ['selling-showdown', 'poster-design'].includes(event.id) &&
                ' †'}
            </button>
          ))}
        </div>
        {note && (
          <p>
            † Treasure Hunt Round 1 participants can attend either or both of
            these events.
          </p>
        )}
      </div>
    );
  });
}

function Library({ open, initial }: { open: Open; initial: Volume | null }) {
  const [current, select] = useState<Volume | null>(initial);
  const shelf = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const previous = useRef<string | null>(null);
  useLayoutEffect(() => {
    const target = current
      ? close.current
      : shelf.current?.querySelector<HTMLButtonElement>(
          '[data-volume="' + previous.current + '"]',
        );
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    previous.current = current;
  }, [current]);
  if (current)
    return (
      <article className="vellum open-volume">
        <button ref={close} onClick={() => select(null)}>
          ← Back to books
        </button>
        <h3>{current} Events</h3>
        <BookContents category={current} open={open} />
      </article>
    );
  return (
    <div className="books" ref={shelf}>
      {volumes.map((c, i) => {
        const Icon = [Orbit, Feather, Globe, Crown][i];
        return (
          <button
            key={c}
            className="binding"
            data-volume={c}
            aria-label={'Open ' + c + ' Events'}
            onClick={() => select(c)}
          >
            <span className="bound-book">
              <span className="cover">
                <small>Vol. {['I', 'II', 'III', 'IV'][i]}</small>
                <Icon />
                <span className="volume-title">
                  {c}
                  <br />
                  Events
                </span>
                <small>✧ Open book ✧</small>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
function Passes({ open, register }: { open: Open; register: Register }) {
  const { data } = useStatus();
  return (
    <div className="triptych">
      {passes.map((pass) => (
        <article className="ticket" key={pass.name}>
          <Ticket />
          <h3>{pass.name}</h3>
          <strong>{money(data?.prices[pass.track])}</strong>
          {pass.groups.map((c) => (
            <details open key={c}>
              <summary>{c} Events</summary>
              <List category={c} open={open} />
            </details>
          ))}
          <Entry register={register} choice={{ track: pass.track }} />
        </article>
      ))}
    </div>
  );
}
function OfficeGrid({
  members,
  leaders = false,
}: {
  members: Profile[];
  leaders?: boolean;
}) {
  return (
    <div className={leaders ? 'triptych leaders' : 'triptych bearers'}>
      {members.map((p) => (
        <article key={p.name} className="vellum profile">
          <MemberPortrait p={p} />
          <h3>{p.name}</h3>
          <div className="ribbon">{p.designation}</div>
          <MemberDetails p={p} />
        </article>
      ))}
    </div>
  );
}

function Sealed({ register }: { register?: Register }) {
  return (
    <article className="vellum sealed">
      <div>{register ? <ScrollText /> : <Crown />}</div>
      {register ? (
        <Entry register={register} choice={{ track: 'workshop' }} />
      ) : (
        <h3>To Be Announced</h3>
      )}
    </article>
  );
}
export function Programme({
  register,
  entry,
  developer,
  initialVolume,
  room,
  open,
}: {
  register: Register;
  entry?: EntryPoint;
  developer: number | null;
  initialVolume: Volume | null;
  room: SectionId | 'all' | null;
  open: Open;
}) {
  if (!room) return null;
  const pages: Record<Exclude<TourId, 'great-hall'>, [string, ReactNode]> = {
    library: [
      'Events',
      <Library
        key={initialVolume ?? 'shelf'}
        initial={initialVolume}
        open={open}
      />,
    ],
    pass: ['Pass', <Passes open={open} register={register} />],
    lab: ['Workshop', <Sealed register={register} />],
    'owl-tower': [
      'Office Bearers',
      <>
        <OfficeGrid members={officeBearers.slice(0, 2)} leaders />
        <h2>Other Office Bearers</h2>
        <OfficeGrid members={officeBearers.slice(2)} />
      </>,
    ],
    sponsors: [
      'Sponsors',
      sponsors.length ? (
        <div className="triptych">
          {sponsors.map((s) => (
            <a key={s.name} className="vellum" href={s.url}>
              <img loading="lazy" src={s.logo} alt={s.name} />
              {s.category}
            </a>
          ))}
        </div>
      ) : (
        <Sealed />
      ),
    ],
    contact: [
      'Contacts',
      <>
        <OfficeGrid members={heads.slice(0, 2)} leaders />
        <OfficeGrid members={heads.slice(2)} />
      </>,
    ],
    developers: [
      'The Architects Behind CRYPTERA',
      <DeveloperProfiles key={developer ?? 'all'} initial={developer} />,
    ],
    register: [
      'Register',
      <Suspense fallback={<p>Loading registration…</p>}>
        <Registration
          key={entry ? entry.track + (entry.event ?? '') : 'all'}
          initial={entry}
        />
      </Suspense>,
    ],
  };
  return (
    <>
      {SECTION_ORDER.map((id) => {
        if (id === 'great-hall' || (room !== 'all' && room !== id)) return null;
        const [title, content] = pages[id];
        return (
          <section
            id={id}
            key={id}
            className="chapter"
            aria-labelledby={id + '-heading'}
          >
            <div className="chapter-inner">
              {id === 'library' && <small>{eventDates}</small>}
              {id !== 'register' && <h2 id={id + '-heading'}>{title}</h2>}
              {content}
            </div>
          </section>
        );
      })}
    </>
  );
}
