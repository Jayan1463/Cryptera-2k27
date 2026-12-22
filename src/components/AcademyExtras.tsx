import { useEffect, useRef, useState } from 'react';
import { FACULTY_PORTRAITS } from '../data/symposiumData';
import { X } from 'lucide-react';

export const opening = '2027-02-19T08:15:00+05:30';
export function Countdown() {
  const [now, time] = useState(Date.now);
  const clock = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) {
        time(Date.now());
        timer = window.setInterval(() => time(Date.now()), 1000);
      }
    });
    observer.observe(clock.current!);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, []);
  const left = Math.max(0, Math.ceil((Date.parse(opening) - now) / 1000));
  return (
    <div ref={clock} className="astrolabe">
      <span aria-hidden="true" className="dial">
        <i
          style={{ transform: 'rotate(' + ((now / 1000) % 60) * 6 + 'deg)' }}
        />
      </span>
      <div>
        <small>
          Provisional ·{' '}
          {new Date(opening).toLocaleString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Asia/Kolkata',
          })}{' '}
          IST
        </small>
        <div role="timer">
          {left
            ? [86400, 3600, 60, 1].map((unit, i) => (
                <span key={unit}>
                  {String(
                    Math.floor(left / unit) % [Infinity, 24, 60, 60][i],
                  ).padStart(2, '0')}
                  <em>{'dhms'[i]}</em>{' '}
                </span>
              ))
            : 'The symposium has begun'}
        </div>
      </div>
    </div>
  );
}
export function Portrait({
  index,
  close,
}: {
  index: number | null;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const person = index === null ? null : FACULTY_PORTRAITS[index];
  useEffect(() => {
    if (person) ref.current?.showModal();
  }, [person]);
  return (
    <dialog
      ref={ref}
      className="atlas portrait"
      aria-label={person?.name}
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      {person && (
        <div>
          <button
            aria-label="Close portrait"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
          <span className="seal">{person.initials}</span>
          <h2>{person.name}</h2>
          <p>
            {person.role} · {person.department}
          </p>
          <blockquote>“{person.quote}”</blockquote>
          <small>Provisional · Awaiting CIT confirmation</small>
        </div>
      )}
    </dialog>
  );
}
type Sponsor = { tier: string; name: string; logo: string; url?: string };
const sponsors: Sponsor[] = [];
export function Patrons() {
  return (
    <article className="patrons">
      <small>CRYPTERA 2K27</small>
      <h1>Hall of Patrons</h1>
      {[
        'Title sponsors',
        'Platinum sponsors',
        'Gold sponsors',
        'Silver sponsors',
        'Supporting partners',
      ].map((tier) => {
        const entries = sponsors.filter((s) => s.tier === tier);
        return (
          <section key={tier}>
            <h2>{tier}</h2>
            {entries.length ? (
              entries.map((s) => (
                <a key={s.name} href={s.url}>
                  <img src={s.logo} alt={s.name} />
                </a>
              ))
            ) : (
              <p>To be announced</p>
            )}
          </section>
        );
      })}
      <h2>Sponsorship enquiries</h2>
      <p>
        Contact details will be published once confirmed by the CIT secretariat.
      </p>
    </article>
  );
}
