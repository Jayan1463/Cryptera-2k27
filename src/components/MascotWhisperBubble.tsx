import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface MascotWhisperBubbleProps {
  whisper: string | null;
  side: 'left' | 'right';

  onDismiss: () => void;
}

export function MascotWhisperBubble({
  whisper,
  side: _side,

  onDismiss,
}: MascotWhisperBubbleProps) {
  const [visible, show] = useState(true);
  useEffect(() => {
    show(true);
    const t = setTimeout(() => show(false), 6500);
    return () => clearTimeout(t);
  }, [whisper]);
  return (
    <AnimatePresence>
      {visible && whisper && (
        <motion.aside
          aria-live="polite"
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.96 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className={`fixed bottom-2 pointer-events-none ${_side === 'left' ? 'right-20' : 'left-3'} z-30 hidden max-w-[270px] rounded-sm border border-[#B89558]/80 bg-[#12100E]/96 p-3.5 text-[#F0E4CE] shadow-[0_14px_34px_rgba(0,0,0,0.68)] lg:block`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="font-display text-[11px] font-semibold tracking-wide text-[#DFB86B]">
              Apprentice Guide
            </span>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Hide guide tip"
              className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-sm text-[#AFA088] hover:text-[#F5E9D3] cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#E2D6C0]">
            {whisper}
          </p>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
