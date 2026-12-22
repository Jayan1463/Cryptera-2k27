import { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  AudioLines,
  ChevronDown,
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
import { AcademyCrest } from './AcademyCrest';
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
  ['owl-tower', 'Contact'],
] as const;
const extra = [
  ['arena', 'Duelling Arena'],
  ['oracle', 'Sorting Oracle'],
  ['owl-tower', 'Team & announcements'],
  ['faq', 'FAQ'],
  ['settings', 'Experience settings'],
] as const;
export function SkyNav({
  go,
  current,
  open,
  configure,
}: {
  go: Travel;
  current: SectionId;
  open: (event: SymposiumEvent) => void;
  configure: React.ReactNode;
}) {
  const [panel, set] = useState('');
  useEffect(() => {
    const menu = () => visit('settings');
    window.addEventListener('experience', menu);
    return () => window.removeEventListener('experience', menu);
  }, []);
  const [query, search] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const [scrolled, scroll] = useState(false);
  useEffect(() => {
    const update = () => scroll(scrollY > 50);
    update();
    window.addEventListener('scroll', update);
    return () => window.removeEventListener('scroll', update);
  }, []);
  function visit(id: string) {
    if (['schedule', 'faq', 'settings', 'menu'].includes(id)) {
      search('');
      set(id);
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
      go(id as SectionId);
    }
  }
  return (
    <>
      <header className={'sky ' + (scrolled ? 'solid' : '')}>
        <button className="brand" onClick={() => go('great-hall')}>
          <AcademyCrest />
          Cryptera
        </button>
        <nav aria-label="Primary">
          {links.map(([id, name]) => (
            <button
              aria-current={current === id ? 'location' : undefined}
              key={id}
              onClick={() => visit(id)}
            >
              {name}
            </button>
          ))}
          <button onClick={() => visit('menu')}>
            More <ChevronDown size={14} />
          </button>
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
        className="atlas"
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
                schedule: 'Event schedule',
                faq: 'Common questions',
                menu: 'The academy',
                settings: 'Experience settings',
              }[panel]
            }
          </h2>
          {panel === 'menu' &&
            [...links, ...extra].map(([id, name]) => (
              <button className="row" key={name} onClick={() => visit(id)}>
                {name}
                <ArrowRight size={16} />
              </button>
            ))}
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
              <p>Provisional programme · IST · Rooms subject to change</p>
              <input
                type="search"
                placeholder="Search events, topics or rooms"
                aria-label="Search schedule"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {[...SYMPOSIUM_EVENTS]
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
                    className="row"
                    onClick={() => {
                      dialog.current?.close();
                      open(e);
                    }}
                  >
                    <span>
                      {e.title}
                      <small>
                        {e.date} · {e.time} · {e.venue}
                      </small>
                    </span>
                    <ArrowRight size={16} />
                  </button>
                ))}
              <p className="empty">No matching events.</p>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
export function Hall({
  go,
  map,
  audio,
  toggle,
  intro,
  finish,
}: {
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
        <svg viewBox="0 0 200 90" aria-hidden fill="none" stroke="currentColor">
          <circle cx="100" cy="45" r="31" />
          <circle cx="100" cy="45" r="36" strokeDasharray="1 5" />
          <path d="M4 45H196M100 1V89M72 17L128 73M128 17L72 73M100 5L109 36L139 45L109 54L100 85L91 54L61 45L91 36Z" />
          <path
            fill="currentColor"
            d="M100 3L104 40L143 45L104 49L100 87L96 49L57 45L96 40ZM38 39l4 6-4 6-4-6zm124 0l4 6-4 6-4-6z"
          />
        </svg>
        <h1 id="hero-heading">CRYPTERA</h1>
        <div className="year">
          <span />
          2K27
          <span />
        </div>
        <p>National Level Technical Symposium</p>
        <small>
          Department of Computer Science &amp; Engineering
          <br />
          Coimbatore Institute of Technology
        </small>
        <div className="quests">
          <button onClick={() => go('library')}>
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
