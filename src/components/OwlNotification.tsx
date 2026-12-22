import { motion, AnimatePresence } from 'framer-motion';
import { Feather, X } from 'lucide-react';

export interface NotificationMessage {
  id: number;
  title: string;
  body: string;
  tone: 'gold' | 'error' | 'success';
}

interface OwlNotificationProps {
  notice: NotificationMessage | null;
  onDismiss: () => void;
}

export function OwlNotification({ notice, onDismiss }: OwlNotificationProps) {
  return (
    <AnimatePresence>
      {notice && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, x: 48, y: -10, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          exit={{ opacity: 0, x: 40, scale: 0.96 }}
          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="fixed right-4 top-20 z-[60] pointer-events-none w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-sm border border-[#B89558] parchment-surface p-4"
        >
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border ${
                notice.tone === 'error'
                  ? 'border-[#8B2635]/40 bg-[#8B2635]/15 text-[#7B1E2C]'
                  : notice.tone === 'success'
                    ? 'border-[#1E5945]/40 bg-[#1E5945]/15 text-[#184B39]'
                    : 'border-[#9D7A3C]/40 bg-[#D4A853]/20 text-[#664616]'
              }`}
            >
              <Feather className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 pr-5">
              <p className="font-display text-sm font-semibold text-[#23170D]">{notice.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#45321F]">{notice.body}</p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="pointer-events-auto absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-sm text-[#5C4326] hover:bg-[#DEC89F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E24] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
