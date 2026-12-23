import { Sigil } from './Invitation';
import { useState } from 'react';
const places = [
  ['Main Gate', 'Campus entrance'],
  ['Auditorium', 'Assembly and presentations'],
  ['Main Block', 'Main academic building'],
  ['Library Block', 'Library and reading spaces'],
  ['IT Block', 'Information technology department'],
  ['Canteen', 'Food and refreshments'],
];
import { useDialogFocus } from '../hooks/useDialogFocus';
import { motion, AnimatePresence } from 'framer-motion';
import { Compass, X } from 'lucide-react';
import { ACADEMY_DESTINATIONS, type SectionId } from '../data/symposiumData';

interface AcademyMapModalProps {
  open: boolean;
  activeSection: SectionId;
  secrets?: { orbs: number; creatures: number; mascotClicks: number };
  onClose: () => void;
  onNavigate: (section: SectionId) => void;
}

export function AcademyMapModal({
  open,
  activeSection,
  secrets,
  onClose,
  onNavigate,
}: AcademyMapModalProps) {
  const [place, choose] = useState(0);
  const compact =
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer:coarse), (prefers-reduced-motion: reduce)')
      .matches;
  const dialogRef = useDialogFocus(open, onClose);
  const activeDest =
    ACADEMY_DESTINATIONS.find((d) => d.id === activeSection) ??
    ACADEMY_DESTINATIONS[0];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Enchanted Academy Map"
          initial={compact ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070B]/82 p-4"
        >
          <motion.div
            initial={compact ? false : { opacity: 0, scaleY: 0.18, y: 14 }}
            animate={{ opacity: 1, scaleY: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="parchment-surface relative w-full max-w-3xl max-h-[90svh] overflow-y-auto rounded-sm border-2 border-[#7C5A30]/70 p-6 sm:p-8"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close academy map"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-sm border border-[#7C5A30]/40 text-[#3B2816] hover:bg-[#E6D2AB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E24] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-5 pr-12">
              <div className="float-left mr-3 text-[#722820]">
                <Sigil />
              </div>
              <p className="text-xs font-medium tracking-[0.2em] text-[#6B4E2A]">
                ENCHANTED ACADEMY MAP
              </p>
              <h2 className="font-display mt-1 text-2xl font-semibold text-[#23170D]">
                Navigate CRYPTERA 2K27
              </h2>
            </div>

            <div className="campus">
              <h3>Campus · Schematic only</h3>
              <p>
                Positions are illustrative. Awaiting a verified campus plan.
              </p>
              <div>
                {places.map(([name], i) => (
                  <button
                    key={name}
                    aria-pressed={i === place}
                    onClick={() => choose(i)}
                  >
                    ✧ {name}
                  </button>
                ))}
              </div>
              <p role="status">{places[place].join(' · ')}</p>
            </div>
            <h3 className="text-amber-950 mb-3">
              Travel between virtual rooms
            </h3>
            {/* Interactive SVG parchment pathway map */}
            <div className="journey relative aspect-[16/10] w-full overflow-hidden rounded-sm border border-[#8C6A3D]/40 bg-[#EAD9B7]">
              <svg
                viewBox="0 0 100 62.5"
                className="absolute inset-0 h-full w-full text-[#7A5930]/55"
              >
                <path
                  d="M 50 12.5 L 22 26.2 L 28 46.2 L 52 36.2 L 78 27.5 L 76 47.5 L 52 36.2 M 50 12.5 L 78 27.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.6"
                  strokeDasharray="1.8 1.4"
                />
                {/* Subtle compass rose */}
                <circle
                  cx="12"
                  cy="52"
                  r="5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="0.4"
                />
                <path
                  d="M12 45 V59 M5 52 H19"
                  stroke="currentColor"
                  strokeWidth="0.35"
                />
              </svg>

              {/* Animated traveling wizard marker */}
              <motion.div
                animate={{
                  left: `${activeDest.xPercent}%`,
                  top: `${activeDest.yPercent}%`,
                }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-[140%]"
              >
                <span className="inline-flex items-center gap-1 rounded-sm bg-[#8B2635] px-2 py-0.5 text-[10px] font-semibold text-[#FFF4DE] shadow-md">
                  <Compass className="h-3 w-3" /> You are here
                </span>
              </motion.div>

              {ACADEMY_DESTINATIONS.map((dest) => {
                const isActive = dest.id === activeSection;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => {
                      onNavigate(dest.id as SectionId);
                      onClose();
                    }}
                    style={{
                      left: `${dest.xPercent}%`,
                      top: `${dest.yPercent}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-sm border px-3 py-1.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B2635] cursor-pointer ${
                      isActive
                        ? 'border-[#8B2635] bg-[#24170E] text-[#F5E7C8] shadow-lg'
                        : 'border-[#7C5A30]/55 bg-[#F8EFE0]/95 text-[#2C1E11] hover:border-[#8B2635] hover:bg-[#FFF9EE]'
                    }`}
                  >
                    <span className="font-display block text-xs font-semibold whitespace-nowrap">
                      {dest.label}
                    </span>
                    <span
                      className={`block text-[10px] whitespace-nowrap ${isActive ? 'text-[#D6B882]' : 'text-[#6D5232]'}`}
                    >
                      {dest.chamber}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              className="mt-4 font-display text-[#612029] underline"
              onClick={() => {
                onClose();
                onNavigate('register');
              }}
            >
              Registration parchment →
            </button>
            {secrets && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#7C5A30]/30 pt-3 text-xs text-[#594022]">
                <span className="font-display tracking-wider uppercase text-[11px] text-[#6E4F28]">
                  Academy Secrets Found
                </span>
                <div className="flex flex-wrap items-center gap-4 font-mono">
                  <span>Orbs: {secrets.orbs}</span>
                  <span>Moon-cat: {secrets.creatures}</span>
                  <span>Wizard chats: {secrets.mascotClicks}</span>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
