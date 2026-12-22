import {
  HOUSES,
  SYMPOSIUM_EVENTS,
  type HouseId,
  type SymposiumEvent,
} from '../data/symposiumData';

export interface SortingAnswers {
  interest: 'algorithms' | 'security' | 'design' | 'building';
  pace: 'sprint' | 'deep' | 'collab';
  goal: 'prize' | 'learn' | 'publish';
}

export interface SortingResult {
  house: HouseId;
  houseName: string;
  motto: string;
  description: string;
  accent: string;
  recommendations: SymposiumEvent[];
}

export type SecretSpellId =
  | 'lumos'
  | 'nox'
  | 'alohomora'
  | 'wingardium'
  | 'expecto'
  | 'incendio'
  | 'revelio';

export interface SpellEffect {
  id: SecretSpellId;
  incantation: string;
  effectTitle: string;
  message: string;
}

const SPELL_BOOK: Record<SecretSpellId, SpellEffect> = {
  lumos: {
    id: 'lumos',
    incantation: 'Lumos',
    effectTitle: 'Wand Illumination',
    message: 'Warm lantern light intensifies across the academy chambers.',
  },
  nox: {
    id: 'nox',
    incantation: 'Nox',
    effectTitle: 'Midnight Veil',
    message: 'Candles dim to reveal deeper twilight shadows across the hall.',
  },
  alohomora: {
    id: 'alohomora',
    incantation: 'Alohomora',
    effectTitle: 'Secret Vault Unlocked',
    message: 'Hidden pass code revealed: early check-in opens at 08:15 at the North Gate.',
  },
  wingardium: {
    id: 'wingardium',
    incantation: 'Wingardium Leviosa',
    effectTitle: 'Levitation Charm',
    message: 'The wizard performs a celebratory hover spin overhead!',
  },
  expecto: {
    id: 'expecto',
    incantation: 'Expecto Patronum',
    effectTitle: 'Silver Shield Burst',
    message: 'A bright cascade of golden sparks erupts across the viewport.',
  },
  incendio: {
    id: 'incendio',
    incantation: 'Incendio',
    effectTitle: 'Brazier Flame',
    message: 'Ember glow warms the stone hall like the Duelling Arena braziers.',
  },
  revelio: {
    id: 'revelio',
    incantation: 'Revelio',
    effectTitle: 'Hidden Tracks Revealed',
    message: 'The Enchanted Mirror highlights all flagship competitions and prize pools.',
  },
};

export function assignHouse(answers: SortingAnswers): SortingResult {
  const scores: Record<HouseId, number> = {
    gryffindor: 0,
    ravenclaw: 0,
    slytherin: 0,
    hufflepuff: 0,
  };

  if (answers.interest === 'algorithms') scores.ravenclaw += 3;
  if (answers.interest === 'security') scores.slytherin += 3;
  if (answers.interest === 'design') scores.hufflepuff += 3;
  if (answers.interest === 'building') scores.gryffindor += 3;

  if (answers.pace === 'sprint') scores.gryffindor += 2;
  if (answers.pace === 'deep') {
    scores.ravenclaw += 2;
    scores.slytherin += 1;
  }
  if (answers.pace === 'collab') scores.hufflepuff += 2;

  if (answers.goal === 'prize') {
    scores.gryffindor += 2;
    scores.slytherin += 1;
  }
  if (answers.goal === 'learn') scores.hufflepuff += 2;
  if (answers.goal === 'publish') scores.ravenclaw += 2;

  const ranked = (Object.keys(scores) as HouseId[]).sort((a, b) => scores[b] - scores[a]);
  const houseId = ranked[0];
  const house = HOUSES[houseId];

  const recommendations = SYMPOSIUM_EVENTS
    .map((event) => {
      let fit = event.house === houseId ? 3 : 0;
      if (answers.interest === 'security' && event.tags.includes('security')) fit += 2;
      if (answers.interest === 'algorithms' && event.tags.includes('algorithms')) fit += 2;
      if (answers.interest === 'design' && (event.tags.includes('design') || event.tags.includes('webgl'))) fit += 2;
      if (answers.interest === 'building' && (event.tags.includes('hackathon') || event.tags.includes('systems'))) fit += 2;
      if (answers.goal === 'learn' && event.category === 'workshop') fit += 1;
      if (answers.goal === 'prize' && event.category === 'competition') fit += 1;
      if (answers.goal === 'publish' && event.category === 'technical') fit += 1;
      return { event, fit };
    })
    .sort((a, b) => b.fit - a.fit)
    .slice(0, 3)
    .map((entry) => entry.event);

  return {
    house: houseId,
    houseName: house.name,
    motto: house.motto,
    description: house.description,
    accent: house.accent,
    recommendations,
  };
}

export function matchWorkshopFromIngredients(selectedIds: string[]): SymposiumEvent {
  const has = (id: string) => selectedIds.includes(id);
  if (has('amber-resin') || has('starlight-glass')) {
    return SYMPOSIUM_EVENTS.find((e) => e.id === 'shader-alchemy')!;
  }
  if (has('emerald-moss')) {
    return SYMPOSIUM_EVENTS.find((e) => e.id === 'rust-wards')!;
  }
  return SYMPOSIUM_EVENTS.find((e) => e.id === 'neural-potions')!;
}

export function parseSecretSpell(rawInput: string): SpellEffect | null {
  const normalized = rawInput.trim().toLowerCase().replace(/[^a-z\s]/g, '');
  if (!normalized) return null;
  if (normalized.includes('lumos')) return SPELL_BOOK.lumos;
  if (normalized === 'nox' || normalized.includes('nox ')) return SPELL_BOOK.nox;
  if (normalized.includes('alohomora')) return SPELL_BOOK.alohomora;
  if (normalized.includes('wingardium') || normalized.includes('leviosa')) return SPELL_BOOK.wingardium;
  if (normalized.includes('expecto') || normalized.includes('patronum')) return SPELL_BOOK.expecto;
  if (normalized.includes('incendio')) return SPELL_BOOK.incendio;
  if (normalized.includes('revelio')) return SPELL_BOOK.revelio;
  return null;
}

export function getAllSpellHints(): string[] {
  return ['Lumos', 'Nox', 'Alohomora', 'Wingardium', 'Expecto', 'Incendio', 'Revelio'];
}
