import { useState } from 'react';
import { motion } from 'framer-motion';
import { FlaskConical, RotateCcw } from 'lucide-react';
import {
  POTION_INGREDIENTS,
  SYMPOSIUM_EVENTS,
  type SymposiumEvent,
} from '../data/symposiumData';
import { matchWorkshopFromIngredients } from '../utils/recommender';
import { EnchantedButton } from './EnchantedButton';
import { GrimoireCard } from './GrimoireCard';

interface PotionLabSectionProps {
  bookmarks: string[];
  selectedForReg: string[];
  onOpenEvent: (event: SymposiumEvent) => void;
  onToggleBookmark: (id: string) => void;
  onBrew: (workshopTitle: string) => void;
}

export function PotionLabSection({
  bookmarks,
  selectedForReg,
  onOpenEvent,
  onToggleBookmark,
  onBrew,
}: PotionLabSectionProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(['amber-resin']);
  const [bubbleBurst, setBubbleBurst] = useState(0);

  const workshops = SYMPOSIUM_EVENTS.filter((e) => e.category === 'workshop');
  const matchedWorkshop = matchWorkshopFromIngredients(selectedIds);
  const liquidColor =
    POTION_INGREDIENTS.find((i) => i.id === selectedIds[selectedIds.length - 1])
      ?.color ?? '#D4A853';

  const toggleIngredient = (id: string) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds.slice(-1), id];
    const resolved = next.length > 0 ? next : [id];
    setSelectedIds(resolved);
    setBubbleBurst((c) => c + 1);
    onBrew(matchWorkshopFromIngredients(resolved).title);
  };

  return (
    <section
      id="lab"
      aria-labelledby="lab-heading"
      className="relative overflow-hidden border-t border-[#D4A853]/15 py-24 sm:py-28"
    >
      <div className="relative z-10 mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.22em] text-[#D4A853]">
            CHAPTER III · THE POTION LABORATORY
          </p>
          <h2
            id="lab-heading"
            className="font-display text-balance mt-2 text-3xl font-semibold text-[#F6ECDA] sm:text-4xl"
          >
            Hands-On Technical Workshops
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#CFC3AE]">
            Select up to two apothecary ingredients to brew a live cauldron
            mixture and uncover the best-fit workshop track.
          </p>
        </div>

        {/* Interactive Cauldron + Ingredient Shelf */}
        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {POTION_INGREDIENTS.map((ing) => {
              const active = selectedIds.includes(ing.id);
              return (
                <button
                  key={ing.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleIngredient(ing.id)}
                  className={`flex flex-col justify-between rounded-sm border p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C176] cursor-pointer ${
                    active
                      ? 'border-[#E2BA6A] bg-[#211C15] shadow-[0_12px_28px_rgba(0,0,0,0.5)]'
                      : 'border-[#D4A853]/22 bg-[#13161F]/90 hover:border-[#D4A853]/55'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <FlaskConical
                      className="h-5 w-5"
                      style={{ color: ing.color }}
                    />
                    <span className="font-mono text-[10px] text-[#BFB29B]">
                      {active ? 'Added' : 'Add'}
                    </span>
                  </div>
                  <div className="mt-4">
                    <p className="font-display text-sm font-semibold text-[#F4EAD6]">
                      {ing.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#C7B79B]">
                      {ing.domain}
                    </p>
                    <p className="mt-2 text-[11px] leading-relaxed text-[#9C8F7B]">
                      {ing.note}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="bound-panel lg:col-span-5 flex flex-col justify-between rounded-sm border border-[#D4A853]/30 bg-[#141720]/92 p-7">
            {/* Animated cauldron SVG */}
            <div className="relative mx-auto flex h-44 w-full max-w-xs items-end justify-center overflow-hidden">
              {[0, 1, 2, 3, 4].map((idx) => (
                <motion.span
                  key={`${bubbleBurst}-${idx}`}
                  initial={{ y: 0, opacity: 0.8, scale: 0.5 }}
                  animate={{ y: -110 - idx * 14, opacity: 0, scale: 1.15 }}
                  transition={{
                    duration: 1.8 + idx * 0.25,
                    repeat: Infinity,
                    delay: idx * 0.28,
                    ease: 'easeOut',
                  }}
                  style={{
                    left: `${36 + idx * 7}%`,
                    backgroundColor: liquidColor,
                  }}
                  className="pointer-events-none absolute bottom-16 h-3 w-3 rounded-full opacity-70"
                />
              ))}

              <svg
                viewBox="0 0 220 150"
                className="h-36 w-52"
                aria-hidden="true"
              >
                <ellipse
                  cx="110"
                  cy="64"
                  rx="68"
                  ry="16"
                  fill={liquidColor}
                  opacity="0.88"
                />
                <ellipse
                  cx="110"
                  cy="64"
                  rx="52"
                  ry="9"
                  fill="#FFF7DF"
                  opacity="0.28"
                />
                <path
                  d="M38 66 C34 114, 62 142, 110 142 C158 142, 186 114, 182 66"
                  fill="#1C191A"
                  stroke="#D4A853"
                  strokeWidth="2"
                  strokeOpacity="0.45"
                />
                <ellipse
                  cx="110"
                  cy="66"
                  rx="72"
                  ry="14"
                  fill="none"
                  stroke="#8C6D38"
                  strokeWidth="4"
                />
                <path
                  d="M58 134 L48 147 M162 134 L172 147"
                  stroke="#181515"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className="mt-4 border-t border-[#D4A853]/20 pt-5">
              <p className="text-xs text-[#D4A853] font-medium">
                Recommended Workshop Match
              </p>
              <h3 className="font-display mt-1 text-xl font-semibold text-[#F6ECDA]">
                {matchedWorkshop.title}
              </h3>
              <p className="mt-1.5 text-sm text-[#C7B9A2]">
                {matchedWorkshop.venue} · {matchedWorkshop.date}
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <EnchantedButton
                  variant="crystal"
                  size="sm"
                  onClick={() => onOpenEvent(matchedWorkshop)}
                >
                  Inspect Spellbook
                </EnchantedButton>
                <EnchantedButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedIds(['amber-resin']);
                    setBubbleBurst((c) => c + 1);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear
                </EnchantedButton>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {workshops.map((event) => (
            <GrimoireCard
              key={event.id}
              event={event}
              isBookmarked={bookmarks.includes(event.id)}
              isSelectedForReg={selectedForReg.includes(event.id)}
              onOpen={onOpenEvent}
              onToggleBookmark={onToggleBookmark}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
