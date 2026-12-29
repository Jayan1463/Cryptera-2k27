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
import { X } from 'lucide-react';
interface AcademyMapModalProps {
  open: boolean;
  onClose: () => void;
}

export function AcademyMapModal({
  open,
  onClose,
}: AcademyMapModalProps) {
  const [place, choose] = useState(0);
  const compact =
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer:coarse), (prefers-reduced-motion: reduce)')
      .matches;
  const dialogRef = useDialogFocus(open, onClose);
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
            className="parchment-surface academy-map relative w-full"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close academy map"
              className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-sm border border-[#7C5A30]/40 text-[#3B2816] hover:bg-[#E6D2AB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E24] cursor-pointer"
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

            <div className="map-scroll">
              <div className="map-layout" style={{ gridTemplateColumns: "1fr" }}>
                <section className="campus">
                  <h3>Campus Schematic</h3>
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
                </section>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
