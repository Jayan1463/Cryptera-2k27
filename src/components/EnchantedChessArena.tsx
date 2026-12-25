import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CHESS_MATCHES,
  SYMPOSIUM_EVENTS,
  type SymposiumEvent,
} from '../data/symposiumData';
import { EnchantedButton } from './EnchantedButton';
import { GrimoireCard } from './GrimoireCard';

interface EnchantedChessArenaProps {
  bookmarks: string[];
  selectedForReg: string[];
  onOpenEvent: (event: SymposiumEvent) => void;
  onToggleBookmark: (id: string) => void;
  onPieceInspect: (title: string) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f'];
const RANKS = ['6', '5', '4', '3'];

export function EnchantedChessArena({
  bookmarks,
  selectedForReg,
  onOpenEvent,
  onToggleBookmark,
  onPieceInspect,
}: EnchantedChessArenaProps) {
  const [activeSquare, setActiveSquare] = useState(CHESS_MATCHES[0].square);
  const competitions = SYMPOSIUM_EVENTS.filter(
    (e) => e.category === 'competition',
  );
  const activeMatch =
    CHESS_MATCHES.find((m) => m.square === activeSquare) ?? CHESS_MATCHES[0];
  const linkedEvent =
    SYMPOSIUM_EVENTS.find((e) => e.id === activeMatch.eventId) ??
    competitions[0];

  return (
    <section
      id="arena"
      aria-labelledby="arena-heading"
      className="relative overflow-hidden border-t border-[#D4A853]/15 py-24 sm:py-28"
    >
      <div className="relative z-10 mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.22em] text-[#D4A853]">
            CHAPTER II · THE DUELLING ARENA
          </p>
          <h2
            id="arena-heading"
            className="font-display text-balance mt-2 text-3xl font-semibold text-[#F6ECDA] sm:text-4xl"
          >
            Competitions &amp; Enchanted Chess
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#CFC3AE]">
            Select any occupied square on the arena board to inspect
            championship rounds, or open a competition grimoire directly.
          </p>
        </div>

        {/* Interactive Chessboard + Live Round Briefing */}
        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-6 flex items-center justify-center">
            <div
              role="group"
              aria-label="Interactive enchanted chessboard of tournament rounds"
              className="grid w-full max-w-md grid-cols-6 overflow-hidden rounded-sm border-2 border-[#D4A853]/45 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
            >
              {RANKS.map((rank, rIdx) =>
                FILES.map((file, fIdx) => {
                  const sq = `${file}${rank}`;
                  const match = CHESS_MATCHES.find((m) => m.square === sq);
                  const isLight = (rIdx + fIdx) % 2 === 0;
                  const isActive = sq === activeSquare;

                  return (
                    <button
                      key={sq}
                      type="button"
                      disabled={!match}
                      onClick={() => {
                        if (match) {
                          setActiveSquare(match.square);
                          onPieceInspect(match.title);
                        }
                      }}
                      aria-label={
                        match
                          ? `${match.piece} at ${sq}: ${match.title}`
                          : `Empty square ${sq}`
                      }
                      className={`relative flex aspect-square items-center justify-center text-2xl transition-colors sm:text-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F5D080] ${
                        isLight ? 'bg-[#2C2520]' : 'bg-[#13141B]'
                      } ${match ? 'cursor-pointer hover:bg-[#3D2E1D]' : 'cursor-default'} ${
                        isActive
                          ? 'ring-2 ring-inset ring-[#E5BD6A] bg-[#45311A]'
                          : ''
                      }`}
                    >
                      <span className="sr-only">{sq}</span>
                      {match && (
                        <motion.span
                          animate={{
                            y: isActive ? -3 : 0,
                            scale: isActive ? 1.12 : 1,
                          }}
                          transition={{ duration: 0.2 }}
                          className="select-none text-[#F2CB78] drop-shadow-[0_4px_10px_rgba(212,168,83,0.45)]"
                        >
                          {match.symbol}
                        </motion.span>
                      )}
                      {match && (
                        <span className="pointer-events-none absolute bottom-1 right-1 font-mono text-[9px] text-[#F3DBAF]">
                          {sq}
                        </span>
                      )}
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          <div className="bound-panel lg:col-span-6 flex flex-col justify-between rounded-sm border border-[#D4A853]/30 bg-[#141720]/90 p-7 sm:p-8">
            <div>
              <p className="font-mono text-xs text-[#D4A853]">
                Square {activeMatch.square.toUpperCase()} · {activeMatch.piece}{' '}
                · {activeMatch.time}
              </p>
              <h3 className="font-display mt-3 text-2xl font-semibold text-[#F6ECDA]">
                {activeMatch.title}
              </h3>
              <p className="mt-1 text-sm text-[#D9B875]">{activeMatch.round}</p>
              <p className="mt-4 text-sm leading-relaxed text-[#CFC3AE]">
                {activeMatch.summary}
              </p>
              <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-[#D4A853]/18 pt-5 text-sm">
                <div>
                  <dt className="text-xs text-[#9E9078]">Prize Pool</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#F2CE82]">
                    {linkedEvent.prizePool}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#9E9078]">Format</dt>
                  <dd className="mt-0.5 font-medium text-[#EDE2CE]">
                    {linkedEvent.teamSize}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <EnchantedButton
                variant="rune"
                onClick={() => onOpenEvent(linkedEvent)}
              >
                Open Competition Rules
              </EnchantedButton>
            </div>
          </div>
        </div>

        {/* Competitive Event Cards */}
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {competitions.map((event) => (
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
