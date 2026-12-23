import { useRef, useState, type PointerEvent } from 'react';
import { Sigil, sigilId } from './Invitation';
import { preference, remember } from './Hall';
import { academyAudio } from '../utils/audio';

const marks = [
  [34, 95],
  [110, 21],
  [186, 95],
  [34, 95],
];
export function Rune({ unlock }: { unlock: () => void }) {
  const step = useRef(0);
  const [line, draw] = useState('');
  const [hint, say] = useState(
    'Trace the triangle from the left star to the top, then right and back.',
  );
  function trace(e: PointerEvent<SVGSVGElement>) {
    const svg = e.currentTarget;
    if (!svg.hasPointerCapture(e.pointerId)) return;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    );
    const [a, b] = marks[step.current];
    if (Math.hypot(x - a, y - b) < 17) step.current++;
    draw([...marks.slice(0, step.current), [x, y]].join(' '));
    if (step.current === marks.length) {
      svg.releasePointerCapture(e.pointerId);
      step.current = 0;
      say('The Star Vault is open.');
      unlock();
    }
  }
  return (
    <div className="mt-5 text-center text-sm text-amber-100">
      <p aria-live="polite">{hint}</p>
      <svg
        viewBox="0 0 220 120"
        className="mx-auto w-60 max-w-full touch-none cursor-crosshair"
        aria-hidden
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          step.current = 0;
          e.currentTarget.setPointerCapture(e.pointerId);
          trace(e);
        }}
        onPointerMove={trace}
        onPointerUp={(e) => {
          if (step.current) {
            say('Start at the left star and connect all three in one stroke.');
            draw('');
            step.current = 0;
          }
        }}
      >
        <path
          d="M34 95L110 21 186 95Z"
          stroke="#cfa667"
          strokeDasharray="3 6"
          fill="none"
        />
        <polyline points={line} fill="none" stroke="#ffeeb2" strokeWidth="3" />
        {marks.slice(0, 3).map(([x, y]) => (
          <path
            key={x}
            transform={`translate(${x} ${y})`}
            d="M0 -12L3 -3 10 0 3 3 0 12 -3 3 -10 0 -3 -3Z"
            fill="#ffdc8b"
          />
        ))}
      </svg>
      <p>Or type Alohomora above.</p>
    </div>
  );
}

export function StarVault() {
  const [played, set] = useState<number[]>([]);
  const notes = [0, 1, 2, 3, 4].map(
    (i) => [60, 62, 64, 67, 69, 72, 74, 76][parseInt(sigilId[i], 16) % 8],
  );
  return (
    <section className="vault mt-5 text-center text-amber-100">
      <h3 className="font-display text-3xl">The Star Vault</h3>
      <div className="flex justify-center">
        <Sigil size={92} />
      </div>
      <p className="text-sm">
        {played.length === 5
          ? 'Your constellation is complete.'
          : 'Light all five stars to play your sigil’s melody.'}
      </p>
      {notes.map((note, i) => (
        <button
          key={i}
          aria-label={'Star ' + (i + 1)}
          aria-pressed={played.includes(i)}
          className="p-3 cursor-pointer"
          onClick={() => {
            const next = Array.from(new Set([...played, i]));
            set(next);
            academyAudio.star(note);
            if (next.length === 5) {
              if (!preference('constellation', '')) {
                remember('constellation', 'yes');
                remember('stars', '9');
              }
              notes.forEach((n, j) => academyAudio.star(n, 0.45 + j * 0.32));
            }
          }}
        >
          <svg width="22" height="26" viewBox="-11 -13 22 26">
            <path
              d="M0 -12L3 -3 10 0 3 3 0 12 -3 3 -10 0 -3 -3Z"
              stroke="currentColor"
              fill={played.includes(i) ? '#ffdd81' : 'none'}
            />
          </svg>
        </button>
      ))}
      {!academyAudio.isEnabled() && (
        <p className="text-sm">Turn on sound to hear the stars.</p>
      )}
    </section>
  );
}
