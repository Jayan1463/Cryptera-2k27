import { useDialogFocus } from '../hooks/useDialogFocus';
import { useState, type MouseEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Sparkles, Feather, KeyRound, PenTool, Bookmark, Check, X } from 'lucide-react';
import { HOUSES, type SymposiumEvent } from '../data/symposiumData';
import { EnchantedButton } from './EnchantedButton';

interface GrimoireCardProps {
  event: SymposiumEvent;
  isBookmarked: boolean;
  isSelectedForReg: boolean;
  onOpen: (event: SymposiumEvent) => void;
  onToggleBookmark: (eventId: string) => void;
}

export function GrimoireCard({
  event,
  isBookmarked,
  isSelectedForReg,
  onOpen,
  onToggleBookmark,
}: GrimoireCardProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hover: false });
  const house = HOUSES[event.house];

  const Sigil =
    event.house === 'ravenclaw'
      ? Feather
      : event.house === 'slytherin'
        ? KeyRound
        : PenTool;
  const handleMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (document.documentElement.classList.contains('still')) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ rx: -py * 8, ry: px * 10, hover: true });
  };

  const actionLabel = isSelectedForReg
    ? 'Selected'
    : event.category === 'competition'
      ? 'Enter Portal'
      : event.category === 'workshop'
        ? 'Unroll Scroll'
        : 'Open Tome';

  const cardShapeStyle =
    event.category === 'competition'
      ? {
          background: `radial-gradient(ellipse at 50% 0%, ${event.accentColor}26 0%, transparent 62%), linear-gradient(165deg, #1E1B20 0%, #0E0F14 82%), url(/binding.webp) center/100% 100%`,
          boxShadow: tilt.hover
            ? `0 24px 48px rgba(0,0,0,0.68), inset 0 2px 0 ${event.accentColor}AA`
            : '0 12px 28px rgba(0,0,0,0.5), inset 0 2px 0 rgba(212,168,83,0.34)',
        }
      : event.category === 'workshop'
        ? {
            background: `linear-gradient(155deg, ${event.bookTone} 0%, #141715 76%), url(/binding.webp) center/100% 100%`,
            boxShadow: tilt.hover
              ? '0 22px 44px rgba(0,0,0,0.62), inset 0 4px 0 rgba(212,168,83,0.45), inset 0 -4px 0 rgba(212,168,83,0.45)'
              : '0 10px 26px rgba(0,0,0,0.45), inset 0 3px 0 rgba(212,168,83,0.28), inset 0 -3px 0 rgba(212,168,83,0.28)',
          }
        : {
            background: `linear-gradient(155deg, ${event.bookTone} 0%, #101218 75%), url(/binding.webp) center/100% 100%`,
            boxShadow: tilt.hover
              ? '0 22px 44px rgba(0,0,0,0.62), inset 6px 0 0 rgba(212,168,83,0.52)'
              : '0 10px 26px rgba(0,0,0,0.45), inset 4px 0 0 rgba(212,168,83,0.32)',
          };

  return (
    <div
      data-tome={event.id}
      className="relative h-full"
      style={{ perspective: '900px' }}
    >
      <button
        type="button"
        onClick={() => onOpen(event)}
        onMouseMove={handleMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0, hover: false })}
        title={`Open grimoire for ${event.title}`}
        className={`group relative flex h-full w-full flex-col justify-between overflow-hidden border border-[#D4A853]/30 p-6 text-left transition-shadow duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C176] cursor-pointer ${
          event.category === 'competition'
            ? 'rounded-t-2xl rounded-b-sm'
            : 'rounded-sm'
        }`}
        style={{
          ...cardShapeStyle,
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${tilt.hover ? -6 : 0}px)`,
          transition: tilt.hover
            ? 'transform 90ms ease-out, box-shadow 200ms ease-out'
            : 'transform 320ms cubic-bezier(0.16,1,0.3,1), box-shadow 200ms ease-out',
        }}
      >
        {/* Category artifact ornament */}
        {event.category === 'technical' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-4 left-1 w-[2px] bg-[#D4A853]/20"
          />
        )}
        {event.category === 'competition' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-[2px]"
            style={{
              background: `linear-gradient(90deg, transparent, ${event.accentColor}, transparent)`,
            }}
          />
        )}
        {event.category === 'workshop' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-14 top-0 h-5 w-2 rounded-b-sm bg-[#8B2635]/75"
          />
        )}

        <div>
          <div className="mb-3 flex items-center gap-2 pr-10 text-xs text-[#C7B99D]">
            <span className="font-mono" style={{ color: event.accentColor }}>
              {event.code}
            </span>
            <span aria-hidden="true">·</span>
            <span>{house.name}</span>
            <span aria-hidden="true">·</span>
            <span>{event.difficulty}</span>
          </div>

          {event.category === 'technical' && (
            <span className="engraving">
              <Sigil strokeWidth={1.2} size={34} />
            </span>
          )}
          <h3 className="font-display text-xl font-semibold leading-snug text-[#F5ECD9] group-hover:text-[#F8D996] transition-colors">
            {event.title}
          </h3>
          <p className="mt-1.5 text-sm text-[#CFC3AE]">{event.subtitle}</p>
          {event.category !== 'technical' && (
            <p className="mt-4 text-sm leading-relaxed text-[#B5A996] line-clamp-3">
              {event.description}
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-[#D4A853]/18 pt-4 text-xs">
          <div className="flex items-center gap-2 text-[#E5D7BC] font-mono">
            <span>{event.prizePool}</span>
            <span aria-hidden="true" className="text-[#8E7D63]">
              ·
            </span>
            <span className="font-body">{event.teamSize}</span>
          </div>
          <span className="font-medium text-[#DFB86B] group-hover:translate-x-0.5 transition-transform">
            {actionLabel}
          </span>
        </div>
      </button>

      {/* Independent bookmark button to avoid nested button HTML issues */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleBookmark(event.id);
        }}
        aria-label={
          isBookmarked
            ? `Remove ${event.title} from saved events`
            : `Save ${event.title}`
        }
        aria-pressed={isBookmarked}
        className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-sm border border-[#D4A853]/25 bg-[#0E1118]/90 text-[#D8C5A0] hover:border-[#D4A853] hover:text-[#F8D996] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C176] cursor-pointer"
      >
        <Bookmark
          className="h-3.5 w-3.5"
          fill={isBookmarked ? '#D4A853' : 'none'}
        />
      </button>
    </div>
  );
}

interface GrimoireModalProps {
  phone: boolean;
  event: SymposiumEvent | null;
  isSelectedForReg: boolean;
  onClose: () => void;
  onToggleSelect: (eventId: string) => void;
  onGoToRegister: () => void;
}

export function GrimoireModal({
  phone,
  event,
  isSelectedForReg,
  onClose,
  onToggleSelect,
  onGoToRegister,
}: GrimoireModalProps) {
  const dialogRef = useDialogFocus(Boolean(event), onClose);
  const house = event ? HOUSES[event.house] : null;

  return (
    <AnimatePresence>
      {event && house && (
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="grimoire-dialog-title"
          initial={phone ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: phone ? 0.15 : 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070B]/82 p-4 sm:p-6"
        >
          {/* Open book two-page parchment spread */}
          <motion.div
            initial={phone ? { opacity: 0, y: 14 } : { opacity: 0, scale: 0.9, rotateY: -22 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateY: 0 }}
            exit={phone ? { y: 8 } : { opacity: 0, scale: 0.94, rotateY: 16 }}
            transition={{ duration: phone ? 0.2 : 0.42, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{ transformOrigin: 'center center' }}
            className="parchment-surface relative grid max-h-[calc(100dvh-2rem)] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-sm border-4 border-[#2B1F16] md:grid-cols-2"
          >
            {phone ? (
              <header className="grimoire-bookmark">
                <button
                  type="button"
                  className="enchanted-action"
                  onClick={onClose}
                  aria-label="Back to previous view"
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                  Back
                </button>
                <Sparkles size={17} aria-hidden="true" />
              </header>
            ) : (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close grimoire"
                className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-sm border border-[#7C5A30]/40 bg-[#F3E7CE] text-[#3A2715] hover:bg-[#E7D3AC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E24] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {/* Left Page */}
            <div className="flex flex-col justify-between border-b border-[#8C6A3D]/30 p-7 sm:p-9 md:border-b-0 md:border-r md:shadow-[inset_-14px_0_24px_rgba(92,58,22,0.16)]">
              <div>
                <p className="text-xs text-[#6B4E2A] font-medium">
                  <span className="font-mono">{event.code}</span> · {house.name}{' '}
                  · {event.difficulty}
                </p>
                <h2
                  id="grimoire-dialog-title"
                  className="font-display mt-3 text-2xl font-semibold leading-tight text-[#25190E] sm:text-3xl"
                >
                  {event.title}
                </h2>
                <p className="text-xs text-[#632615]">
                  Provisional listing · Fees and eligibility pending
                  confirmation
                </p>
                <p className="mt-1.5 text-sm italic text-[#5B4227]">
                  {event.subtitle}
                </p>
                <p className="mt-5 text-[15px] leading-relaxed text-[#352618]">
                  {event.description}
                </p>

                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[#8C6A3D]/28 pt-5 text-sm">
                  <div>
                    <dt className="text-xs text-[#705532]">Date</dt>
                    <dd className="mt-0.5 font-semibold text-[#261A0E]">
                      {event.date}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#705532]">Time</dt>
                    <dd className="mt-0.5 font-mono text-xs font-medium text-[#261A0E]">
                      {event.time}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#705532]">Venue</dt>
                    <dd className="mt-0.5 font-semibold text-[#261A0E]">
                      {event.venue}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#705532]">Purse / Reward</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold text-[#7A202E]">
                      {event.prizePool}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-7 border-t border-[#8C6A3D]/25 pt-4">
                <p className="text-xs italic text-[#5E4528]">
                  Apprentice Note: &ldquo;{event.mascotTip}&rdquo;
                </p>
              </div>
            </div>

            {/* Right Page */}
            <div className="flex flex-col justify-between p-7 sm:p-9 md:shadow-[inset_14px_0_24px_rgba(92,58,22,0.12)]">
              <div>
                <h3 className="font-display text-base font-semibold tracking-wide text-[#2A1D12]">
                  Highlights
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-[#3A2A1B]">
                  {event.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#8B5E24]"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <h3 className="font-display mt-7 text-base font-semibold tracking-wide text-[#2A1D12]">
                  Chamber Rules
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-[#3A2A1B]">
                  {event.rules.map((rule) => (
                    <li key={rule} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6B4E2A]"
                      />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#8C6A3D]/28 pt-5">
                <EnchantedButton
                  variant={isSelectedForReg ? 'parchment' : 'brass'}
                  onClick={() => onToggleSelect(event.id)}
                >
                  {isSelectedForReg ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Selected for Pass
                    </>
                  ) : (
                    'Select for Registration'
                  )}
                </EnchantedButton>
                <EnchantedButton
                  variant="spell"
                  onClick={() => {
                    if (!isSelectedForReg) onToggleSelect(event.id);
                    onGoToRegister();
                  }}
                >
                  Proceed to Registration
                </EnchantedButton>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
