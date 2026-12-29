import { catalogue } from '../data/programme';
import {Rune,StarVault} from './StarVault'
import {preference,remember} from './Hall'
import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Wand2 } from 'lucide-react';
import {

  type SymposiumEvent,
} from '../data/symposiumData';
import {
  assignHouse,
  getAllSpellHints,
  parseSecretSpell,
  type SortingAnswers,
  type SortingResult,
  type SpellEffect,
} from '../utils/recommender';
import { EnchantedButton } from './EnchantedButton';

interface OracleChamberProps {
  bookmarks: string[];
  onCastSpell: (effect: SpellEffect) => void;
  onSorted: (result: SortingResult) => void;
  onOpenEvent: (event: SymposiumEvent) => void;
}

export function OracleChamber({
  bookmarks,
  onCastSpell,
  onSorted,
  onOpenEvent,
}: OracleChamberProps) {
  const [answers, setAnswers] = useState<SortingAnswers>({
    interest: 'algorithms',
    pace: 'deep',
    goal: 'prize',
  });
  const [sortingResult, setSortingResult] = useState<SortingResult | null>(null);
  const [spellInput, setSpellInput] = useState('');
  const [spellFeedback, setSpellFeedback] = useState<string | null>(null);

  const bookmarkedEvents = catalogue.filter((e) => bookmarks.includes(e.id));

  const handleSort = () => {
    const result = assignHouse(answers, catalogue);
    setSortingResult(result);
    onSorted(result);
  };

  const [vault,reveal]=useState(()=>!!preference('vault',''))
  const handleSpellSubmit = (e: FormEvent) => {
    e.preventDefault();
    cast(spellInput)
  }
  function cast(name:string){
    const effect = parseSecretSpell(name);
    if(effect?.id==='alohomora'){reveal(true);remember('vault','yes')}
    if (effect) {
      setSpellFeedback(`${effect.incantation}: ${effect.message}`);
      onCastSpell(effect);
      setSpellInput('');
    } else {
      setSpellFeedback('Unknown incantation. Try Lumos, Nox, Alohomora, Wingardium, Expecto, or Incendio.');
    }
  };

  return (
    <section
      id="oracle"
      aria-labelledby="oracle-heading"
      className="relative border-t border-[#D4A853]/15 bg-[#0F1219] py-24 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.22em] text-[#D4A853]">CHAPTER IV · THE ORACLE CHAMBER</p>
          <h2 id="oracle-heading" className="font-display text-balance mt-2 text-3xl font-semibold text-[#F6ECDA] sm:text-4xl">
            Sorting Hat &amp; Enchanted Mirror
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#CFC3AE]">
            Discover which symposium guild matches your craft, inspect your saved events in the mirror, or cast a hidden spell.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Sorting Hat Panel */}
          <div className="bound-panel lg:col-span-6 flex flex-col justify-between rounded-sm border border-[#D4A853]/30 bg-[#151822] p-7 sm:p-8">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#F4E9D4]">
                The Sorting Hat
              </h3>
              <p className="mt-1.5 text-sm text-[#BFB29B]">
                Choose your instincts below and let the hat assign your CRYPTERA 2027 guild.
              </p>

              <fieldset className="mt-6">
                <legend className="text-xs font-medium text-[#D9B875]">1. Primary craft</legend>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(
                    [
                      ['algorithms', 'Algorithms & Research'],
                      ['security', 'Security & CTF'],
                      ['design', 'UI & WebGL'],
                      ['building', 'Hackathon Builds'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={answers.interest === value}
                      onClick={() => setAnswers((a) => ({ ...a, interest: value }))}
                      className={`rounded-sm border px-3 py-2 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        answers.interest === value
                          ? 'border-[#E2B967] bg-[#2D2315] text-[#F9E8C4]'
                          : 'border-[#D4A853]/22 bg-[#10131B] text-[#C4B7A1] hover:border-[#D4A853]/55'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-5">
                <legend className="text-xs font-medium text-[#D9B875]">2. Preferred pace</legend>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(
                    [
                      ['sprint', 'Fast Sprint'],
                      ['deep', 'Deep Focus'],
                      ['collab', 'Hands-On Lab'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={answers.pace === value}
                      onClick={() => setAnswers((a) => ({ ...a, pace: value }))}
                      className={`rounded-sm border px-3 py-2 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        answers.pace === value
                          ? 'border-[#E2B967] bg-[#2D2315] text-[#F9E8C4]'
                          : 'border-[#D4A853]/22 bg-[#10131B] text-[#C4B7A1] hover:border-[#D4A853]/55'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="mt-5">
                <legend className="text-xs font-medium text-[#D9B875]">3. Symposium goal</legend>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(
                    [
                      ['prize', 'Win Prizes'],
                      ['learn', 'Learn New Tech'],
                      ['publish', 'Present Ideas'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={answers.goal === value}
                      onClick={() => setAnswers((a) => ({ ...a, goal: value }))}
                      className={`rounded-sm border px-3 py-2 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        answers.goal === value
                          ? 'border-[#E2B967] bg-[#2D2315] text-[#F9E8C4]'
                          : 'border-[#D4A853]/22 bg-[#10131B] text-[#C4B7A1] hover:border-[#D4A853]/55'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="mt-8">
              <EnchantedButton variant="brass" onClick={handleSort}>
                <Sparkles className="h-3.5 w-3.5" />
                Reveal My Guild
              </EnchantedButton>
            </div>
          </div>

          {/* Enchanted Mirror Panel */}
          <div className="bound-panel lg:col-span-6 flex flex-col justify-between rounded-sm border-2 border-[#B9924A]/50 bg-[#10151F] p-7 shadow-[inset_0_0_50px_rgba(91,137,199,0.12)] sm:p-8">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#F4E9D4]">
                Enchanted Mirror
              </h3>

              {sortingResult ? (
                <motion.div
                  key={sortingResult.house}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 rounded-sm border p-4"
                  style={{ borderColor: `${sortingResult.accent}66`, backgroundColor: '#131823' }}
                >
                  <p className="text-xs font-medium" style={{ color: sortingResult.accent }}>
                    {sortingResult.houseName} · {sortingResult.motto}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#CFC3AE]">
                    {sortingResult.description}
                  </p>
                  <div className="mt-4 space-y-2">
                    {sortingResult.recommendations.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onOpenEvent(ev)}
                        className="flex w-full items-center justify-between border-b border-[#D4A853]/15 py-2 text-left text-sm text-[#F0E5D1] hover:text-[#F5CC77] transition-colors cursor-pointer"
                      >
                        <span>{ev.title}<small className="block text-[#C7B38E]">
                          {ev.date === 'TBA' ? 'Schedule to Be Announced' : [ev.date, ev.time, ev.venue].join(' · ')}
                        </small></span>
                        <span className="font-mono text-xs text-[#C7B38E]">{ev.prizePool}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <div className="mt-4 border-t border-b border-[#D4A853]/18 py-5 text-sm text-[#BFB29B]">
                  {bookmarkedEvents.length > 0 ? (
                    <div>
                      <p className="mb-3 text-xs font-medium text-[#D9B875]">
                        Your Saved Grimoires ({bookmarkedEvents.length})
                      </p>
                      <div className="space-y-2">
                        {bookmarkedEvents.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => onOpenEvent(ev)}
                            className="flex w-full items-center justify-between py-1.5 text-left text-sm text-[#F0E5D1] hover:text-[#F5CC77] cursor-pointer"
                          >
                            <span>{ev.title}<small className="block text-[#C7B38E]">
                          {ev.date === 'TBA' ? 'Schedule to Be Announced' : [ev.date, ev.time, ev.venue].join(' · ')}
                        </small></span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p>
                      Consult the Sorting Hat or bookmark any event book to reflect tailored picks inside this mirror.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Secret Spell Prompt */}
            <div className="mt-7 border-t border-[#D4A853]/20 pt-5">
              <form onSubmit={handleSpellSubmit} className="flex flex-col gap-2.5 sm:flex-row">
                <label htmlFor="secret-spell-input" className="sr-only">
                  Cast a secret spell
                </label>
                <input
                  id="secret-spell-input"
                  type="text"
                  value={spellInput}
                  onChange={(e) => setSpellInput(e.target.value)}
                  placeholder="Whisper a spell (e.g. Lumos, Wingardium)..."
                  className="flex-1 rounded-sm border border-[#D4A853]/30 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-[#F4EAD6] placeholder:text-[#7D7362] focus:border-[#E2B967] focus:outline-none"
                />
                <EnchantedButton variant="spell" type="submit">
                  <Wand2 className="h-3.5 w-3.5" />
                  Cast Spell
                </EnchantedButton>
              </form>
              {vault?<StarVault/>:<Rune unlock={()=>cast('Alohomora')}/>}
              {spellFeedback && (
                <p role="status" className="mt-2.5 text-xs text-[#E4C27D]">
                  {spellFeedback}
                </p>
              )}
              <p className="mt-2.5 text-[11px] text-[#8E816D]">
                Hints: {getAllSpellHints().join(' · ')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
