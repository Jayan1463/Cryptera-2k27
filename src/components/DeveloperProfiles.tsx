import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { developers } from '../data/programme';
import { DeveloperCaption } from './DeveloperCaption';
import { portraits } from '../data/developerPortraits';
import { fireLayer } from '../world/fireLayer';
import { cardWidth, cardHeight, drawCard } from '../world/cardArt';
import './developer-profiles.css';

function PortraitCard({ index }: { index: number }) {
  const fire = useRef<HTMLCanvasElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = surface.current!.getContext('2d')!;
    drawCard(c, index);
    const photo = new Image();
    photo.onload = () => drawCard(c, index, photo);
    photo.src = '/portraits/' + portraits[index].file + '.webp';
    const layer = fire.current!;
    const firePainter = fireLayer(layer, index);
    let frame = 0;
    const update = (time: number) => {
      firePainter.draw(time / 1000);
      frame = requestAnimationFrame(update);
    };
    let visible = false;
    const sync = () => {
      cancelAnimationFrame(frame);
      if (!visible) return;
      if (document.documentElement.classList.contains('still')) firePainter.draw(0);
      else frame = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(layer);
    const motion = new MutationObserver(sync);
    motion.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => {
      observer.disconnect();
      motion.disconnect();
      cancelAnimationFrame(frame);
      firePainter.dispose();
      photo.onload = null;
    };
  }, [index]);
  return (
    <>
      <canvas
        ref={surface}
        width={cardWidth}
        height={cardHeight}
        aria-hidden="true"
      />
      <canvas
        ref={fire}
        className="card-fire"
        width={cardWidth / 2}
        height={cardHeight / 2}
        aria-hidden="true"
      />
    </>
  );
}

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
          return (
            <article key={p.name} className="architect developer-shield">
              <PortraitCard index={index} />
              <DeveloperCaption
                index={index}
                onOpen={
                  selected === null
                    ? () => {
                        select(index);
                        requestAnimationFrame(() => {
                          document
                            .getElementById('developers-heading')
                            ?.scrollIntoView({
                              block: 'start',
                              behavior: 'instant',
                            });
                          document
                            .querySelector<HTMLButtonElement>(
                              '.crest-switch button:nth-child(2)',
                            )
                            ?.focus({ preventScroll: true });
                        });
                      }
                    : undefined
                }
              />
            </article>
          );
        })}
      </div>
    </>
  );
}
