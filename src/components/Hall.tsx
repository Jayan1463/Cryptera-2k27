import { useState, useEffect, useRef } from 'react';
import {
  ChevronDown,
  CalendarDays,
  ArrowRight,
  AudioLines,
  Compass,
  Menu,
  SlidersHorizontal,
  X,
  VolumeOff,
  Map as MapIcon,
} from 'lucide-react';
import {
  SYMPOSIUM_EVENTS,
  type SectionId,
  type SymposiumEvent,
} from '../data/symposiumData';
import { Patrons } from './AcademyExtras';

import { academyAudio } from '../utils/audio';
import './hall.css';

export function preference(key: string, fallback: string) {
  try {
    return localStorage.getItem('cit:' + key) ?? fallback;
  } catch {
    return fallback;
  }
}
export function remember(key: string, value: string) {
  try {
    localStorage.setItem('cit:' + key, value);
  } catch {}
}
type Travel = (id: SectionId) => void;
const links = [
  ['great-hall', 'Home'],
  ['library', 'Events'],
  ['lab', 'Workshops'],
  ['schedule', 'Schedule'],
  ['contact', 'Contact'],
  ['owl-tower', 'Team & Announcements'],
  ['sponsors', 'Sponsors'],
] as const;
const extra = [
  ['arena', 'Duelling Arena'],
  ['oracle', 'Sorting Oracle'],

  ['faq', 'FAQ'],
  ['settings', 'Experience settings'],
] as const;
const phoneLinks = [
  ['great-hall', 'Home'],
  ['schedule', 'All events & schedule'],
  ['library', 'Technical events'],
  ['arena', 'Competitions'],
  ['lab', 'Workshops'],
  ['oracle', 'Event finder'],
  ['owl-tower', 'Team & announcements'],
  ['sponsors', 'Sponsors'],
  ['contact', 'Contact'],
  ['faq', 'FAQ'],
  ['settings', 'Experience settings'],
] as const;

export function SkyNav({
  phone,
  go,
  current,
  open,
  configure,
}: {
  phone: boolean;
  go: Travel;
  current: SectionId;
  open: (event: SymposiumEvent) => void;
  configure: React.ReactNode;
}) {
  const [panel, set] = useState('');
  useEffect(() => {
    const menu = () => visit('settings');
    const schedule = () => visit('schedule');
    window.addEventListener('experience', menu);
    window.addEventListener('open-schedule', schedule);
    return () => {
      window.removeEventListener('experience', menu);
      window.removeEventListener('open-schedule', schedule);
    };
  }, []);
  const schedulePosition = useRef<number | null>(null);
  useEffect(() => {
    function restore() {
      if (schedulePosition.current === null) return;
      const top = schedulePosition.current;
      schedulePosition.current = null;
      set('schedule');
      dialog.current?.showModal();
      requestAnimationFrame(() => {
        if (!dialog.current) return;
        dialog.current.scrollTop = top;
        if (lastEvent.current)
          dialog.current
            .querySelector<HTMLElement>(
              '[data-event="' + lastEvent.current + '"]',
            )
            ?.focus({ preventScroll: true });
      });
    }
    const clear = () => {
      schedulePosition.current = null;
    };
    window.addEventListener('cancel-schedule', clear);
    window.addEventListener('restore-schedule', restore);
    return () => {
      window.removeEventListener('restore-schedule', restore);
      window.removeEventListener('cancel-schedule', clear);
    };
  }, []);
  const [query, search] = useState('');
  const [category, filter] = useState('');
  const lastEvent = useRef<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [scrolled, scroll] = useState(false);
  useEffect(() => {
    const update = () => scroll(scrollY > 50);
    update();
    window.addEventListener('scroll', update);
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => {
    function sync() {
      if (location.hash === '#sponsors') visit('sponsors');
      else if (panel === 'sponsors') dialog.current?.close();
    }
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [panel]);
  function visit(id: string) {
    if (id === 'sponsors' && location.hash !== '#sponsors')
      location.hash = 'sponsors';
    if (
      ['contact', 'sponsors', 'schedule', 'faq', 'settings', 'menu'].includes(
        id,
      )
    ) {
      schedulePosition.current = null;
      search('');
      filter('');
      set(id);
      if (dialog.current) dialog.current.scrollTop = 0;
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
      go(id as SectionId);
    }
  }
  return (
    <>
      <header className={'sky ' + (scrolled ? 'solid' : '')}>
        <button
          className="brand"
          aria-label={phone ? 'CRYPTERA 2K27 home' : undefined}
          onClick={() => go('great-hall')}
        >
          <img src="/cryptera.webp" width="52" height="52" alt="" />
          <span>CRYPTERA 2K27</span>
        </button>
        {phone && (
          <button
            className="all-events"
            aria-haspopup="dialog"
            onClick={() => visit('schedule')}
          >
            <CalendarDays size={18} aria-hidden="true" /> All events
          </button>
        )}
        <nav aria-label="Primary">
          {links.map(([id, name]) => (
            <button
              aria-current={(panel || current) === id ? 'location' : undefined}
              key={id}
              onClick={() => visit(id)}
            >
              {name}
            </button>
          ))}
        </nav>
        <div className="actions">
          <button className="goldline" onClick={() => go('register')}>
            Register <ArrowRight size={16} />
          </button>
          <button
            aria-label="Menu"
            className="mobilemenu"
            onClick={() => visit('menu')}
          >
            <Menu />
          </button>
        </div>
      </header>
      {scrolled && (
        <button
          className="settings"
          aria-label="Experience settings"
          onClick={() => visit('settings')}
        >
          <SlidersHorizontal size={18} />
        </button>
      )}
      <dialog
        ref={dialog}
        data-panel={panel}
        onClose={() => {
          if (location.hash === '#sponsors')
            history.replaceState(null, '', location.pathname + location.search);
          set('');
        }}
        className={'atlas ' + (panel === 'sponsors' ? 'patron-page' : '')}
        aria-labelledby="panel-name"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <button
            className="float-right"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <h2 id="panel-name">
            {
              {
                contact: 'Contact',
                sponsors: 'Sponsors',
                schedule: phone ? 'All events' : 'Event schedule',
                faq: 'Common questions',
                menu: 'The academy',
                settings: 'Experience settings',
              }[panel]
            }
          </h2>
          {panel === 'menu' &&
            (phone ? phoneLinks : [...links, ...extra]).map(([id, name]) => (
              <button
                className="row menu-link"
                key={name}
                onClick={() => visit(id)}
              >
                {name}
                <ArrowRight size={16} />
              </button>
            ))}
          {panel === 'sponsors' && <Patrons />}
          {panel === 'contact' && (
            <>
              <p>Department of Computer Science &amp; Engineering</p>
              <p>Coimbatore Institute of Technology</p>
              <h3>Secretariat</h3>Email address awaiting CIT confirmation.
            </>
          )}
          {panel === 'settings' && configure}
          {panel === 'faq' && (
            <>
              <h3>Where is CRYPTERA held?</h3>Coimbatore Institute of
              Technology. Room assignments are provisional.
              <h3>Which events can I join?</h3>Browse the proposed programme or
              use the Sorting Oracle to find events by interest. Eligibility,
              fees and non-technical events await confirmation.
              <h3>How do I sign up?</h3>Choose events on the registration
              parchment. If intake is closed, you can still bookmark events on
              this device.
            </>
          )}
          {panel === 'schedule' && (
            <>
              <p>
                {phone
                  ? 'Provisional schedule · Times in IST'
                  : 'Provisional programme · IST · Rooms subject to change'}
              </p>
              {phone && (
                <select
                  aria-label="Event category"
                  value={category}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">All types</option>
                  <option value="technical">Technical</option>
                  <option value="competition">Competitions</option>
                  <option value="workshop">Workshops</option>
                </select>
              )}
              <input
                type="search"
                placeholder={
                  phone ? 'Search events' : 'Search events, topics or rooms'
                }
                aria-label="Search schedule"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {[...SYMPOSIUM_EVENTS]
                .filter((e) => !phone || !category || category === e.category)
                .sort((a, b) =>
                  (a.date.slice(0, 6) + a.time).localeCompare(
                    b.date.slice(0, 6) + b.time,
                  ),
                )
                .filter((e) =>
                  [e.title, e.subtitle, e.category, e.venue, e.date, ...e.tags]
                    .join(' ')
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()),
                )
                .map((e) => (
                  <button
                    key={e.id}
                    data-event={e.id}
                    className="row event-link"
                    onClick={() => {
                      lastEvent.current = phone ? e.id : null;
                      schedulePosition.current = dialog.current?.scrollTop ?? 0;
                      dialog.current?.close();
                      open(e);
                    }}
                  >
                    <span>
                      {e.title}
                      <small>
                        {e.date} · {e.time}
                        {phone ? <br /> : ' · '}
                        {e.venue}
                      </small>
                    </span>
                    <ArrowRight size={16} />
                  </button>
                ))}
              <p className="empty">
                No matching events.
                {phone && (
                  <button
                    onClick={() => {
                      search('');
                      filter('');
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </p>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
export function Hall({
  explore,
  go,
  map,
  audio,
  toggle,
  intro,
  finish,
}: {
  explore: () => void;
  go: Travel;
  map: () => void;
  audio: boolean;
  toggle: () => void;
  intro: boolean;
  finish: () => void;
}) {
  const film = import.meta.env.VITE_INTRO_URL;
  const hall = useRef<HTMLElement>(null);
  useEffect(() => {
    if (intro) {
      const t = setTimeout(finish, film ? 45000 : 1450);
      return () => clearTimeout(t);
    }
  }, [intro]);
  return (
    <section
      ref={hall}
      id="great-hall"
      className={intro ? 'enter' : ''}
      aria-labelledby="hero-heading"
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse')
          hall.current?.style.setProperty(
            '--pan',
            (e.clientX / innerWidth - 0.5) * 19 + 'px',
          );
      }}
    >
      <div className="title">
        <h1 id="hero-heading">
          <img
            src="/cryptera.webp"
            width="340"
            height="340"
            alt="CRYPTERA 2K27"
          />
        </h1>
        <p>National Level Technical Symposium</p>
        <small>
          Department of Computer Science &amp; Engineering
          <br />
          Coimbatore Institute of Technology
        </small>
        <div className="quests">
          <button onClick={explore}>
            <Compass size={20} />
            Explore Events
          </button>
          <button onClick={map}>
            <MapIcon size={19} />
            Academy Map
          </button>
        </div>
      </div>
      <div className="footline">
        <button aria-pressed={audio} onClick={toggle}>
          {audio ? <AudioLines /> : <VolumeOff />}Sound {audio ? 'on' : 'off'}
        </button>
        <button onClick={() => go('library')}>
          Scroll to explore
          <ChevronDown size={20} />
        </button>
        <button
          aria-label="Experience settings"
          onClick={() => window.dispatchEvent(new Event('experience'))}
        >
          Settings
          <SlidersHorizontal />
        </button>
      </div>
      {intro && film && (
        <video
          className="film"
          autoPlay
          muted
          playsInline
          onEnded={finish}
          onError={finish}
          src={film}
          aria-label="A wizard flies through the academy"
        />
      )}
      {intro && (
        <button className="skipintro" onClick={finish}>
          Skip intro
        </button>
      )}
    </section>
  );
}
export function Mixer() {
  return (
    <>
      {(['master', 'music', 'effects'] as const).map((key) => (
        <label key={key} className="row">
          {key}
          <input
            type="range"
            aria-label={key}
            defaultValue={academyAudio.levels[key]}
            onChange={(e) => academyAudio.volume(key, +e.target.value)}
          />
        </label>
      ))}
    </>
  );
}
