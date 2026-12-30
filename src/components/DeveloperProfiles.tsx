import { useState } from 'react';
import { Sun, MoonStar, Leaf, ChevronLeft, ChevronRight } from 'lucide-react';
import { developers } from '../data/programme';
import { MemberDetails, MemberPortrait } from './MemberProfile';
import './developer-profiles.css';

const crests = {
  'Sri Shankar N': { icon: Sun, tone: 'ruby' },
  'Mrithyunjayan M': { icon: MoonStar, tone: 'sapphire' },
  'Sanjay R': { icon: Leaf, tone: 'emerald' },
};

function Astrolabe() {
  return (
    <svg
      className="portrait-ring"
      viewBox="0 0 240 240"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      <circle cx="120" cy="120" r="115" strokeWidth=".7" />
      <circle
        cx="120"
        cy="120"
        r="110"
        strokeDasharray="1 5.4"
        strokeWidth="4"
      />
      <circle cx="120" cy="120" r="103" strokeWidth=".7" />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${30 * i} 120 120)`}>
          <path d="M120 2l4 8-4 8-4-8z" fill="#241822" />
          <path d="M94 21Q120 40 146 21" strokeWidth=".6" />
        </g>
      ))}
      <g className="orbit-light" fill="#fff4c7" stroke="none">
        <path d="M120 0l2 9 9 2-9 2-2 9-2-9-9-2 9-2Z" />
        <circle cx="120" cy="229" r="3" />
      </g>
    </svg>
  );
}

export function DeveloperProfiles({ initial }: { initial: number | null }) {
  const [selected, select] = useState(initial);
  const turn = (by: number) =>
    select(
      (current) =>
        ((current ?? 0) + by + developers.length) % developers.length,
    );
  return (
    <>
      <div className="celestial-vault" aria-hidden="true">
        <Astrolabe />
      </div>
      {selected !== null && (
        <nav className="crest-switch" aria-label="Developer profiles">
          <button onClick={() => turn(-1)} aria-label="Previous developer">
            <ChevronLeft />
          </button>
          <button onClick={() => select(null)}>All developers</button>
          <button onClick={() => turn(1)} aria-label="Next developer">
            <ChevronRight />
          </button>
        </nav>
      )}
      <div
        className="triptych"
        aria-live="polite"
        data-solo={selected !== null || undefined}
      >
        {developers.map((p, index) => {
          if (selected !== null && selected !== index) return null;
          const { icon: Crest, tone } =
            crests[p.name as keyof typeof crests] ?? crests['Sri Shankar N'];
          return (
            <article
              key={p.name}
              className={`profile architect ${tone}`}
              onPointerMove={(e) => {
                if (
                  e.pointerType !== 'mouse' ||
                  document.documentElement.classList.contains('still') ||
                  matchMedia('(prefers-reduced-motion: reduce)').matches
                )
                  return;
                const card = e.currentTarget;
                const rect = card.getBoundingClientRect();
                const x = (e.clientX - rect.left) / rect.width;
                const y = (e.clientY - rect.top) / rect.height;
                card.style.setProperty('--turn', `${(x - 0.5) * 10}deg`);
                card.style.setProperty('--pitch', `${(0.5 - y) * 7}deg`);
                card.style.setProperty('--light', `${x * 100}% ${y * 100}%`);
              }}
              onPointerLeave={(e) => {
                for (const key of ['--turn', '--pitch'])
                  e.currentTarget.style.removeProperty(key);
              }}
            >
              <div className="portrait-dial">
                <Astrolabe />
                {selected === null && (
                  <button
                    className="open-architect"
                    aria-label={'View ' + p.name + '’s profile'}
                    onClick={() => {
                      select(index);
                      requestAnimationFrame(() => {
                        const heading = document.querySelector<HTMLElement>(
                          '#developers-heading',
                        );
                        heading?.scrollIntoView({
                          block: 'start',
                          behavior: 'instant',
                        });
                        document
                          .querySelector<HTMLButtonElement>(
                            '.crest-switch button:nth-child(2)',
                          )
                          ?.focus({ preventScroll: true });
                      });
                    }}
                  />
                )}
                <MemberPortrait
                  p={p}
                  initials={p.name
                    .split(' ')
                    .map((word) => word[0])
                    .join('')}
                />
                <span className="crest" aria-hidden="true">
                  <Crest size={24} strokeWidth={1.5} />
                </span>
              </div>
              <h3>{p.name}</h3>
              <div className="ribbon">{p.role}</div>
              <MemberDetails p={p} />
              <span className="card-shine" aria-hidden="true" />
            </article>
          );
        })}
      </div>
    </>
  );
}
