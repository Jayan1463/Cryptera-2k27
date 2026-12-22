import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { EnchantedButton } from './EnchantedButton';
import { ACADEMY_IMAGES } from '../data/symposiumData';

interface EntranceGatesProps {
  open: boolean;
  onEnter: () => void;
}

export function EntranceGates({ open, onEnter }: EntranceGatesProps) {
  const gateRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const siblings = Array.from(document.querySelectorAll<HTMLElement>('header, main, footer, [aria-label="Academy quick controls"]'));
    const original = siblings.map(node => node.inert);
    siblings.forEach(node => { node.inert = true; });
    gateRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return () => {
      document.body.style.overflow = overflow;
      siblings.forEach((node, index) => { node.inert = original[index]; });
      previous?.focus();
    };
  }, [open]);
  return (
    <AnimatePresence>
      {!open && (
        <motion.div
          ref={gateRef}
          onKeyDown={(event) => { if (event.key === "Tab") { event.preventDefault(); gateRef.current?.querySelector<HTMLButtonElement>("button")?.focus(); } }}
          role="dialog"
          aria-modal="true"
          aria-label="CRYPTERA 2027 Entrance Gates"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.75, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#080A0F]"
        >
          {/* Ambient preview behind gates */}
          <img
            src={ACADEMY_IMAGES.hero}
            alt="Candlelit academy great hall"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#080A0F]/80 via-[#080A0F]/55 to-[#080A0F]/90" />

          {/* Left wrought-iron gate leaf */}
          <motion.div
            initial={{ x: 0 }}
            exit={{ x: '-100%', transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } }}
            className="absolute inset-y-0 left-0 w-1/2 border-r-2 border-[#C99B49]/60 bg-[#0D1018]/92 shadow-[24px_0_60px_rgba(0,0,0,0.85)]"
          >
            <svg viewBox="0 0 200 400" preserveAspectRatio="none" className="h-full w-full opacity-25 text-[#D4A853]">
              <path d="M20 0 V400 M60 0 V400 M100 0 V400 M140 0 V400 M180 0 V400" stroke="currentColor" strokeWidth="2.5" />
              <path d="M0 90 H200 M0 200 H200 M0 310 H200" stroke="currentColor" strokeWidth="2" />
              <circle cx="100" cy="200" r="36" fill="none" stroke="currentColor" strokeWidth="2.2" />
            </svg>
          </motion.div>

          {/* Right wrought-iron gate leaf */}
          <motion.div
            initial={{ x: 0 }}
            exit={{ x: '100%', transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } }}
            className="absolute inset-y-0 right-0 w-1/2 border-l-2 border-[#C99B49]/60 bg-[#0D1018]/92 shadow-[-24px_0_60px_rgba(0,0,0,0.85)]"
          >
            <svg viewBox="0 0 200 400" preserveAspectRatio="none" className="h-full w-full opacity-25 text-[#D4A853]">
              <path d="M20 0 V400 M60 0 V400 M100 0 V400 M140 0 V400 M180 0 V400" stroke="currentColor" strokeWidth="2.5" />
              <path d="M0 90 H200 M0 200 H200 M0 310 H200" stroke="currentColor" strokeWidth="2" />
              <circle cx="100" cy="200" r="36" fill="none" stroke="currentColor" strokeWidth="2.2" />
            </svg>
          </motion.div>

          {/* Center crest & Enter action */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-w-lg flex-col items-center px-6 text-center"
          >
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#D4A853]/70 bg-[#141720] shadow-[0_0_40px_rgba(212,168,83,0.22)]">
              <span className="font-display text-2xl font-semibold text-[#E2BC72]">C</span>
            </div>
            <p className="mb-2 text-xs tracking-[0.28em] text-[#D4A853]">THE ACADEMY AWAITS · 2027</p>
            <h1 className="font-display text-balance text-4xl font-semibold tracking-wider text-[#F4EBD7] sm:text-5xl">
              CRYPTERA 2027
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#CFC4B0] sm:text-base">
              National College Technical Symposium. Step past the gates into the Great Hall, Library, Duelling Arena, and Potion Laboratory.
            </p>
            <div className="mt-8">
              <EnchantedButton variant="brass" size="lg" onClick={onEnter}>
                Enter the Academy
              </EnchantedButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
