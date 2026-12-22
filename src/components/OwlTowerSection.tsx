import { useDialogFocus } from '../hooks/useDialogFocus';
import { useState, type MouseEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, X } from 'lucide-react';
import {
  ANNOUNCEMENT_LETTERS,
  FACULTY_PORTRAITS,
  HOUSES,
  type AnnouncementLetter,
} from '../data/symposiumData';

interface OwlTowerSectionProps {
  portrait: (index: number) => void;
  onLetterOpen: (subject: string) => void;
}

function MovingPortrait({
  open,
  name,
  role,
  department,
  quote,
  initials,
  accent,
}: {
  open: () => void;
  name: string;
  role: string;
  department: string;
  quote: string;
  initials: string;
  accent: string;
}) {
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const handleMove = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setShift({
      x: ((e.clientX - r.left) / r.width - 0.5) * 10,
      y: ((e.clientY - r.top) / r.height - 0.5) * 8,
    });
  };

  return (
    <button
      type="button"
      onClick={open}
      onMouseMove={handleMove}
      onMouseLeave={() => setShift({ x: 0, y: 0 })}
      className="flex items-start gap-4 rounded-sm border border-[#D4A853]/28 bg-[#131620]/90 p-5 transition-colors hover:border-[#D4A853]/55"
    >
      <div
        className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-sm border-2 bg-[#1D1B1A]"
        style={{ borderColor: `${accent}AA` }}
      >
        <span
          className="font-display text-lg font-semibold text-[#F4EAD4] transition-transform duration-150 ease-out"
          style={{ transform: `translate(${shift.x}px, ${shift.y}px)` }}
        >
          {initials}
        </span>
      </div>
      <div className="min-w-0">
        <p className="font-display text-base font-semibold text-[#F4EAD6]">
          {name}
        </p>
        <p className="text-xs text-[#C8B99D]">
          {role} · {department}
        </p>
        <p className="mt-2 text-xs italic leading-relaxed text-[#A89A82]">
          &ldquo;{quote}&rdquo;
        </p>
      </div>
    </button>
  );
}

export function OwlTowerSection({
  onLetterOpen,
  portrait,
}: OwlTowerSectionProps) {
  const [openLetter, setOpenLetter] = useState<AnnouncementLetter | null>(null);

  const letterRef = useDialogFocus(!!openLetter, () => setOpenLetter(null));
  return (
    <section
      id="owl-tower"
      aria-labelledby="tower-heading"
      className="relative overflow-hidden border-t border-[#D4A853]/15 py-24 sm:py-28"
    >
      <div className="relative z-10 mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.22em] text-[#D4A853]">
            CHAPTER V · THE OWL TOWER
          </p>
          <h2
            id="tower-heading"
            className="font-display text-balance mt-2 text-3xl font-semibold text-[#F6ECDA] sm:text-4xl"
          >
            Dispatches &amp; Moving Portraits
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#CFC3AE]">
            Preview only. These letters, names and roles await confirmation from
            CIT.
          </p>
        </div>

        {/* Flying letter announcements */}
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {ANNOUNCEMENT_LETTERS.map((letter) => (
            <button
              key={letter.id}
              type="button"
              onClick={() => {
                setOpenLetter(letter);
                onLetterOpen(letter.subject);
              }}
              className="group parchment-surface flex flex-col justify-between rounded-sm border border-[#B89558]/70 p-6 text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C176] cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#6B4E2A]">
                  <span>
                    {letter.category} · {letter.date}
                  </span>
                  <Mail className="h-4 w-4 text-[#8B2635]" />
                </div>
                <h3 className="font-display mt-3 text-lg font-semibold leading-snug text-[#25180E]">
                  {letter.subject}
                </h3>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[#8C6A3D]/25 pt-3 text-xs">
                <span className="text-[#5C4326]">{letter.sender}</span>
                <span className="font-semibold text-[#8B2635] group-hover:translate-x-0.5 transition-transform">
                  Break Seal
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Moving Faculty & Organizer Portraits */}
        <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
          {FACULTY_PORTRAITS.map((person, j) => (
            <MovingPortrait
              open={() => portrait(j)}
              key={person.id}
              name={person.name}
              role={person.role}
              department={person.department}
              quote={person.quote}
              initials={person.initials}
              accent={HOUSES[person.house].accent}
            />
          ))}
        </div>

        {/* Contact strip */}
        <div className="mt-12 grid grid-cols-1 gap-6 border-t border-[#D4A853]/18 pt-8 text-sm text-[#CFC3AE] sm:grid-cols-3">
          <div>
            <p className="text-xs text-[#D4A853]">Venue</p>
            <p className="mt-1">Coimbatore Institute of Technology</p>
          </div>
          <div>
            <p className="text-xs text-[#D4A853]">Secretariat Email</p>
            <p className="mt-1 font-mono text-xs text-[#F1E5CF]">
              Awaiting CIT confirmation
            </p>
          </div>
          <div>
            <p className="text-xs text-[#D4A853]">Dates &amp; Check-In</p>
            <p className="mt-1">
              Provisional · February 19–20, 2027 · Gates open 08:15 IST
            </p>
          </div>
        </div>
      </div>

      {/* Unfolding Letter Modal */}
      <AnimatePresence>
        {openLetter && (
          <motion.div
            ref={letterRef}
            role="dialog"
            aria-modal="true"
            aria-label={openLetter.subject}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpenLetter(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070B]/80 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scaleY: 0.72, y: 12 }}
              animate={{ opacity: 1, scaleY: 1, y: 0 }}
              exit={{ opacity: 0, scaleY: 0.85 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="parchment-surface relative max-h-[85svh] overflow-auto w-full max-w-xl rounded-sm border-2 border-[#7C5A30]/75 p-7 sm:p-9"
            >
              <button
                type="button"
                onClick={() => setOpenLetter(null)}
                aria-label="Close letter"
                className="sticky float-right top-0 bg-amber-100 flex h-11 w-11 items-center justify-center rounded-sm border border-[#7C5A30]/35 text-[#3B2816] hover:bg-[#E4CFA8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              <p className="text-xs font-medium text-[#6B4E2A]">
                {openLetter.sender} · {openLetter.date}
              </p>
              <h3 className="font-display mt-2 text-2xl font-semibold text-[#23170D] pr-8">
                {openLetter.subject}
              </h3>
              <p className="mt-5 text-[15px] leading-relaxed text-[#352517]">
                {openLetter.body}
              </p>
              <div className="mt-8 flex items-center justify-end border-t border-[#8C6A3D]/25 pt-4">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#8B2635] font-display text-xs font-semibold text-[#FFEED2] shadow-md">
                  C27
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
