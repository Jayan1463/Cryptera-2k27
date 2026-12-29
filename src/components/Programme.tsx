import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Feather,
  Orbit,
  Globe,
  LockKeyhole,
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
  developers,
  events,
  group,
  heads,
  passes,
  pending,
  registration,
  soon,
  sponsors,
  staff,
  type Profile,
  type GuideEvent,
} from '../data/programme';
import type { SectionId } from '../data/symposiumData';
import { MemberPortrait, MemberDetails } from './MemberProfile';
import './programme.css';

type Open = (id: string) => void;
function Entry({ url, flagship = false }: { url: string; flagship?: boolean }) {
  const [show, set] = useState(false);
  if (registration.enabled && url)
    return (
      <a className="ribbon" href={url}>
        Register
      </a>
    );
  return flagship ? (
    <button className="ribbon" aria-live="polite" onClick={() => set(true)}>
      {show ? soon : 'Register for this event'}
    </button>
  ) : (
    <span className="ribbon" role="status">
      {soon}
    </span>
  );
}

function DeveloperProfiles() {
  return (
    <div className="triptych">
      {developers.map((p, i) => (
        <article key={i} className="vellum profile">
          <MemberPortrait p={p} />
          <small>Developer</small>
          <h3>{p.name || pending}</h3>
          <div className="ribbon">{p.role || pending}</div>
          <MemberDetails p={p} />
        </article>
      ))}
    </div>
  );
}
export function EventDetails({
  event: e,
  saved,
  bookmark,
  close,
}: {
  event: GuideEvent;
  saved: boolean;
  bookmark: () => void;
  close: () => void;
}) {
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
            ['Registration fee', '₹' + e.fee],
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
          <Entry
            url={e.available ? e.url : ''}
            flagship={e.category === 'Flagship'}
          />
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
function Passes({ open }: { open: Open }) {
  return (
    <div className="triptych">
      {passes.map((pass) => (
        <article className="ticket" key={pass.name}>
          <Ticket />
          <h3>{pass.name}</h3>
          <strong>₹{pass.price}</strong>
          {pass.groups.map((c) => (
            <details open key={c}>
              <summary>{c} Events</summary>
              <List category={c} open={open} />
            </details>
          ))}
          <Entry url={pass.url} />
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

function Sealed({ kind }: { kind: 'lab' | 'register' | 'sponsors' }) {
  return (
    <article className="vellum sealed">
      <div>
        {kind === 'register' ? (
          <LockKeyhole />
        ) : kind === 'lab' ? (
          <ScrollText />
        ) : (
          <Crown />
        )}
      </div>
      {kind === 'register' ? (
        <Entry url={registration.url} />
      ) : (
        <h3>To Be Announced</h3>
      )}
    </article>
  );
}
export function Programme({
  initialVolume,
  room,
  open,
}: {
  initialVolume: Volume | null;
  room: SectionId | 'all' | null;
  open: Open;
}) {
  const pages: Partial<Record<SectionId, [string, ReactNode]>> = {
    library: [
      'Events',
      <Library
        key={initialVolume ?? 'shelf'}
        initial={initialVolume}
        open={open}
      />,
    ],
    pass: ['Pass', <Passes open={open} />],
    lab: ['Workshop', <Sealed kind="lab" />],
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
        <Sealed kind="sponsors" />
      ),
    ],
    contact: [
      'Contacts',
      <>
        <OfficeGrid members={heads.slice(0, 2)} leaders />
        <OfficeGrid members={heads.slice(2)} />
      </>,
    ],
    developers: ['The Architects Behind CRYPTERA', <DeveloperProfiles />],
    register: ['Register', <Sealed kind="register" />],
  };
  return (
    <>
      {Object.entries(pages).map(
        ([id, [title, content]]) =>
          (room === 'all' || room === id) && (
            <section
              id={id}
              key={id}
              className="chapter"
              aria-labelledby={id + '-heading'}
            >
              <div className="chapter-inner">
                {id === 'library' && <small>{eventDates}</small>}
                <h2 id={id + '-heading'}>{title}</h2>
                {content}
              </div>
            </section>
          ),
      )}
    </>
  );
}
