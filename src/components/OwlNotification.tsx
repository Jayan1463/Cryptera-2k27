import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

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
          className="parchment-surface owl-note pointer-events-none fixed right-3 z-[60]"
          data-tone={notice.tone}
        >
          <div className="flex items-center gap-2">
            <img
              src="/quill.webp"
              alt=""
              width="46"
              height="69"
              className="shrink-0 rotate-[18deg] drop-shadow-md"
            />
            <div className="min-w-0 flex-1 break-words">
              <p className="font-display text-base font-semibold leading-tight">{notice.title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#39200d]">{notice.body}</p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="pointer-events-auto absolute right-4 top-4 flex size-9 cursor-pointer items-center justify-center rounded-full text-[#572e15] hover:bg-[#8b492622] focus-visible:outline-2 focus-visible:outline-[#741922]"
            >
              <X className="size-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
