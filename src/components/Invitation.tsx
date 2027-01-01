import { paperPath } from '../world/delivery';
import { useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { Volume2, VolumeX, ChevronRight } from 'lucide-react';
import { preference, remember } from './Hall';
import { academyAudio } from '../utils/audio';
import './invitation.css';

export const sigilId =
  preference('sigil', '') ||
  crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0');
remember('sigil', sigilId);
const seed = parseInt(sigilId, 16);
function preparePaper() {
  preload(paperPath + 'vellum.webp', { as: 'image', fetchPriority: 'high' });
  preload(paperPath + 'invitation.webp', { as: 'image', fetchPriority: 'high' });
}
export function Sigil({ size = 48 }: { size?: number }) {
  const points = 5 + (seed % 5);
  const stars = Number(preference('stars', '0'));
  return (
    <svg
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      role="img"
      aria-label={'Personal sigil ' + sigilId}
    >
      <circle r="39" />
      <circle r="34" strokeDasharray="1 4" />
      {Array.from({ length: points }, (_, i) => (
        <g key={i} transform={`rotate(${(360 * i) / points})`}>
          <path
            d={`M0 -31 Q${8 + ((seed >>> 5) % 14)} -14 0 0 Q-12 -14 0 -31Z`}
          />
          {(seed >>> (i + 14)) & 1 ? (
            <circle cy="-26" r="2" fill="currentColor" />
          ) : null}
          {i < stars && (
            <path d="M0 -49L3 -43 0 -37 -3 -43Z" fill="currentColor" />
          )}
        </g>
      ))}
      <circle r="5" fill="currentColor" />
    </svg>
  );
}

export function Invitation({
  prepare,
  ready,
  programme,
  still,
  finish,
  sound,
}: {
  prepare: () => void;
  ready: boolean;
  programme: () => void;
  still: boolean;
  finish: () => void;
  sound: (on: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [paperReady, setPaperReady] = useState(false);
  const [opening, open] = useState(false);
  const [music, toggle] = useState(() => preference('sound', 'on') === 'on');
  const [loaded, setLoaded] = useState(0);
  const returning = preference('summoned', '') === 'yes';
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.focus({ preventScroll: true });
    preparePaper();
    const assets = new Set<string>();
    const observer =
      typeof PerformanceObserver !== 'undefined' &&
      new PerformanceObserver((list) => {
        for (const e of list.getEntries())
          if (/\/world\/.*\.(glb|webp)$/.test(e.name)) assets.add(e.name);
        setLoaded(assets.size);
      });
    if (observer) observer.observe({ type: 'resource', buffered: true });
    return () => {
      if (observer) observer.disconnect();
      el.close();
    };
  }, []);
  useEffect(() => {
    if (!opening) return;
    const flip = setTimeout(() => academyAudio.playParchmentFlip(), 340);
    // Let the wax crack paint before starting the WebGL bundle and asset
    // downloads, which would otherwise compete with the opening animation.
    const castle = setTimeout(prepare, still ? 0 : 420);
    const done = setTimeout(finish, still ? 0 : 2100);
    return () => {
      clearTimeout(flip);
      clearTimeout(castle);
      clearTimeout(done);
    };
  }, [opening, finish, still]);
  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={
        'summons' + (opening ? ' unsealed' : '') + (still ? ' quiet' : '')
      }
      onCancel={finish}
      aria-labelledby="summon-title"
    >
      <div className="candlehall" />
      <div className="embers" aria-hidden>
        {Array.from({ length: 24 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + '%',
              animationDelay: -i * 0.73 + 's',
              animationDuration: 6 + (i % 9) + 's',
            }}
          />
        ))}
      </div>
      <header>
        <button
          aria-pressed={music}
          disabled={opening}
          onClick={() => {
            toggle(!music);
            sound(!music);
          }}
        >
          {music ? <Volume2 /> : <VolumeX />} Music {music ? 'on' : 'off'}
        </button>
        <button
          onClick={() => {
            sound(music);
            finish();
          }}
        >
          Skip intro <ChevronRight />
        </button>
      </header>
      <div className="summon-body">
        <p>
          CRYPTERA <span>2K27</span>
        </p>
        <h1 id="summon-title">
          {returning ? 'The academy remembers you.' : 'You have been summoned.'}
        </h1>
        <button
          className="letter"
          aria-label="Break the seal"
          disabled={opening}
          onPointerEnter={preparePaper}
          onFocus={preparePaper}
          onPointerDown={() => {
            preparePaper();
          }}
          onClick={() => {
            sound(music);
            academyAudio.unseal();
            open(true);
          }}
        >
          <div
            className="paper"
            style={{ visibility: paperReady ? 'visible' : 'hidden' }}
          >
            <img
              src={paperPath + 'invitation.webp'}
              alt=""
              decoding="sync"
              onLoad={() => setPaperReady(true)}
            />
            <div className="stamp">
              <Sigil size={100} />
              {opening && (
                <svg className="fracture" viewBox="0 0 100 100">
                  <path
                    d="M40 -20L49 16 41 29 55 47 35 66 46 64 31 120M55 47L77 31 75 38 122 21"
                    stroke="#fff6bd"
                    strokeWidth="3"
                    fill="none"
                  />
                </svg>
              )}
              <svg viewBox="-100 -100 200 200" aria-hidden>
                {Array.from({ length: 12 }, (_, i) => (
                  <path
                    key={i}
                    transform={`rotate(${i * 30})`}
                    d={
                      i % 2
                        ? 'M-4 -76L0 -86 4 -76 0 -69Z'
                        : 'M-5 -82L0 -77 5 -82M0 -86V-70'
                    }
                    stroke={ready || i < loaded ? '#ffdf86' : '#773e23'}
                    fill="none"
                    strokeWidth="2.6"
                  />
                ))}
              </svg>
            </div>
          </div>
          <div aria-hidden className="inside">
            <Sigil size={76} />
            Welcome to the Great Hall
          </div>
          <span>Break the seal</span>
        </button>
        <button className="programme-link" disabled={opening} onClick={programme}>
          View programme without 3D
        </button>
      </div>
    </dialog>
  );
}

export function Wand() {
  useEffect(() => {
    if (!matchMedia('(any-pointer: fine)').matches || !Element.prototype.animate)
      return;
    let previous: PointerEvent | undefined;
    const pool: HTMLElement[] = [];
    const spark = (host: Element, x: number, y: number) => {
      const star = pool.pop() ?? document.createElement('i');
      star.className = 'wand-spark';
      star.style.left = x + 'px';
      star.style.top = y + 'px';
      host.append(star);
      star.animate(
        [
          { opacity: 1 },
          {
            opacity: 0,
            transform: `translate(${Math.random() * 20 - 10}px,24px) scale(.15)`,
          },
        ],
        520,
      ).onfinish = () => {
        star.remove();
        if (pool.length < 64) pool.push(star);
      };
    };
    let frame = 0;
    let latest: PointerEvent;
    const draw = () => {
      frame = 0;
      const e = latest;
      if (e.target instanceof Element && e.target.closest('.summons.unsealed')) return;
      const from = previous && e.timeStamp - previous.timeStamp < 120 ? previous : e;
      const dx = e.clientX - from.clientX;
      const dy = e.clientY - from.clientY;
      const distance = Math.hypot(dx, dy);
      if (distance < 8 && e.timeStamp - from.timeStamp < 32 && from !== e) return;
      previous = e;
      // Fill short gaps between samples without spawning a burst after a pause.
      const count = Math.min(6, Math.max(1, Math.ceil(distance / 14)));
      const host = (e.target instanceof Element && e.target.closest('dialog[open]')) || document.body;
      for (let i = 0; i < count; i++)
        spark(host, e.clientX - dx * i / count, e.clientY - dy * i / count);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      latest = e;
      if (!frame) frame = requestAnimationFrame(draw);
    };
    window.addEventListener('pointermove', move, true);
    return () => {
      window.removeEventListener('pointermove', move, true);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
