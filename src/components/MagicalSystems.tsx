import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock } from 'lucide-react';
import {
  SYMPOSIUM_EVENTS,
  SECTION_ORDER,
  type SectionId,
} from '../data/symposiumData';

const STEP_LABELS: Record<SectionId, string> = {
  pass:'Passes', sponsors:'Sponsors', contact:'Contacts', developers:'Developers',
  'great-hall': 'Great Hall',
  library: 'Library',
  arena: 'Arena',
  lab: 'Potion Lab',
  oracle: 'Oracle',
  'owl-tower': 'Owl Tower',
  register: 'Register',
};

/**
 * Slim left-margin Floating Staircase chapter indicator linking academy sections.
 */
export function FloatingStaircaseNav({
  activeSection,
  onNavigate,
}: {
  activeSection: SectionId;
  onNavigate: (section: SectionId) => void;
}) {
  return (
    <nav
      aria-label="Academy staircase chapters"
      className="fixed left-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-1.5 xl:flex"
    >
      {SECTION_ORDER.map((id, idx) => {
        const active = activeSection === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onNavigate(id)}
            aria-label={`Jump to ${STEP_LABELS[id]}`}
            aria-current={active ? 'step' : undefined}
            className="group flex items-center gap-2 py-0.5 text-left focus-visible:outline-none cursor-pointer"
          >
            <span
              className="block h-[2px] transition-all duration-200"
              style={{
                width: active ? 22 : 8 + (idx % 2) * 4,
                backgroundColor: active ? '#E4BC6B' : 'rgba(212,168,83,0.3)',
              }}
            />
            <span
              className={`font-display text-[10px] tracking-wider transition-opacity duration-200 whitespace-nowrap ${
                active
                  ? 'opacity-100 text-[#F2CA78]'
                  : 'opacity-0 text-[#BEB19B] group-hover:opacity-100'
              }`}
            >
              {STEP_LABELS[id]}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

interface ScheduleSlot {
  time: string;
  hourAngle: number;
  minuteAngle: number;
  title: string;
  chamber: string;
}

function schedule(day: number): ScheduleSlot[] {
  return SYMPOSIUM_EVENTS.filter((e) => e.date.startsWith('Jan ' + (28 + day)))
    .map((e) => {
      const time = e.time.slice(0, 5),
        [h, m] = time.split(':').map(Number);
      return {
        time,
        hourAngle: (h % 12) * 30 + m / 2,
        minuteAngle: m * 6,
        title: e.title,
        chamber: e.venue,
      };
    })
    .sort((a, b) => a.time.localeCompare(b.time));
}

export function EnchantedScheduleClock() {
  const [day, setDay] = useState<1 | 2>(1);
  const [slotIndex, setSlotIndex] = useState(0);
  const slots = schedule(day);
  const current = slots[slotIndex] ?? slots[0];

  return (
    <div className="mt-14 grid grid-cols-1 gap-6 rounded-sm border border-[#D4A853]/28 bg-[#121620]/90 p-6 sm:p-8 md:grid-cols-12 md:items-center">
      <div className="flex flex-col items-center md:col-span-4">
        <div className="relative flex h-36 w-36 items-center justify-center rounded-full border-2 border-[#D4A853]/65 bg-[#0D1017] shadow-[inset_0_0_26px_rgba(212,168,83,0.16)]">
          {/* Dial ticks */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(
            (deg) => (
              <span
                key={deg}
                aria-hidden="true"
                className="absolute h-2 w-[1.5px] bg-[#D4A853]/60"
                style={{ transform: `rotate(${deg}deg) translateY(-60px)` }}
              />
            ),
          )}
          {/* Hour hand */}
          <motion.span
            animate={{ rotate: current.hourAngle }}
            transition={{ type: 'spring', stiffness: 120, damping: 16 }}
            className="absolute bottom-1/2 h-9 w-1 origin-bottom rounded-full bg-[#E5BD6A]"
          />
          {/* Minute hand */}
          <motion.span
            animate={{ rotate: current.minuteAngle }}
            transition={{ type: 'spring', stiffness: 110, damping: 16 }}
            className="absolute bottom-1/2 h-12 w-[2px] origin-bottom rounded-full bg-[#F5E7C6]"
          />
          <span className="absolute h-3 w-3 rounded-full bg-[#8B2635] ring-2 ring-[#E5BD6A]" />
        </div>
        <p className="font-mono mt-3 text-xs text-[#DFBA70]">
          {current.time} IST
        </p>
      </div>

      <div className="md:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#D4A853]">
            <Clock className="h-3.5 w-3.5" />
            <span className="font-medium tracking-[0.18em]">
              ENCHANTED TIMETABLE
            </span>
          </div>
          <div
            role="group"
            aria-label="Choose symposium day"
            className="flex gap-1 rounded-sm border border-[#D4A853]/25 bg-[#0C0E14] p-0.5"
          >
            {([1, 2] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={day === d}
                onClick={() => {
                  setDay(d);
                  setSlotIndex(0);
                }}
                className={`rounded-sm px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  day === d
                    ? 'bg-[#C99B49] text-[#140F0A]'
                    : 'text-[#C8B99D] hover:text-[#F6ECDA]'
                }`}
              >
                Day {d}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {slots.map((slot, idx) => {
            const active = idx === slotIndex;
            return (
              <button
                key={slot.title}
                type="button"
                onClick={() => setSlotIndex(idx)}
                className={`flex flex-col rounded-sm border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#E2B967] bg-[#211B13] text-[#FAF0DA]'
                    : 'border-[#D4A853]/18 bg-[#0E1118] text-[#C6B8A0] hover:border-[#D4A853]/48'
                }`}
              >
                <span className="font-mono text-[11px] text-[#DFB86B]">
                  {slot.time}
                </span>
                <span className="mt-0.5 text-sm font-semibold">
                  {slot.title}
                </span>
                <span className="text-[11px] text-[#9E907A]">
                  {slot.chamber}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Shy magical moon-cat creature that occasionally peeks above the footer ledge.
 * Clicking it unlocks a discovery secret and notifies the wizard mascot.
 */
export function PeekingCreature({
  onDiscovered,
  foundCount,
}: {
  onDiscovered: () => void;
  foundCount: number;
}) {
  const [peeking, setPeeking] = useState(false);

  useEffect(() => {
    let hideTimer = 0;
    const triggerPeek = () => {
      setPeeking(true);
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setPeeking(false), 6200);
    };
    const showTimer = window.setInterval(triggerPeek, 19000);
    const first = window.setTimeout(triggerPeek, 6500);
    return () => {
      window.clearInterval(showTimer);
      window.clearTimeout(first);
      window.clearTimeout(hideTimer);
    };
  }, []);

  return (
    <AnimatePresence>
      {peeking && (
        <motion.button
          type="button"
          onClick={() => {
            setPeeking(false);
            onDiscovered();
          }}
          initial={{ y: 44, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 44, opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          aria-label={`Playful moon-cat creature peeking out (${foundCount} spotted)`}
          className="fixed bottom-0 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-t-md border border-b-0 border-[#D4A853]/45 bg-[#161318] px-3 py-1.5 text-[11px] text-[#E6C57D] shadow-[0_-6px_22px_rgba(0,0,0,0.55)] hover:bg-[#231D24] cursor-pointer"
        >
          <svg viewBox="0 0 32 22" className="h-4 w-6" aria-hidden="true">
            <path
              d="M5 20 L8 4 L13 11 L19 11 L24 4 L27 20 Z"
              fill="#0B0C12"
              stroke="#D4A853"
              strokeWidth="1"
              strokeOpacity="0.65"
            />
            <circle cx="12.5" cy="14" r="1.8" fill="#F8D268" />
            <circle cx="19.5" cy="14" r="1.8" fill="#F8D268" />
            <path
              d="M15.2 16.5 L16 17.5 L16.8 16.5"
              stroke="#D4A853"
              strokeWidth="1"
              fill="none"
            />
          </svg>
          <span className="font-display tracking-wide">Psst...</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
