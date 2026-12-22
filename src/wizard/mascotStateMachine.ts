import type { SectionId } from '../data/symposiumData';

export type MascotAnimState =
  | 'idle'
  | 'greeting'
  | 'walking'
  | 'mounting'
  | 'flying'
  | 'landing'
  | 'guiding'
  | 'pointing'
  | 'casting'
  | 'reading'
  | 'sitting'
  | 'sleeping'
  | 'struggling_scroll'
  | 'encouraging_register'
  | 'surprised'
  | 'confused'
  | 'excited'
  | 'adjusting_glasses'
  | 'celebrating'
  | 'apologizing';

export interface MascotContext {
  state: MascotAnimState;
  previousState: MascotAnimState;
  activeSection: SectionId;
  visitedSections: SectionId[];
  focusedEventId: string | null;
  targetAnchor: { x: number; y: number; side: 'left' | 'right' };
  whisper: string | null;
  scrollDwellMs: number;
  inactivityMs: number;
  stateElapsedMs: number;
  hasApologizedOnce: boolean;
  lastReactionAt: number;
  clickCount: number;
}

export interface MascotAction {
  type:
    | 'TICK'
    | 'SCROLL_MOVE'
    | 'RAPID_SCROLL'
    | 'SECTION_ENTER'
    | 'USER_ACTIVITY'
    | 'HOVER_REGISTER'
    | 'MASCOT_CLICK'
    | 'FOCUS_EVENT'
    | 'OPEN_BOOK'
    | 'OPEN_COMPETITION'
    | 'CAST_SPELL'
    | 'CATCH_ORB'
    | 'CREATURE_FOUND'
    | 'REGISTER_SUCCESS'
    | 'VALIDATION_ERROR'
    | 'ADJUST_GLASSES'
    | 'DISMISS_WHISPER'
    | 'PLAY_APOLOGY';
  dtMs?: number;
  nowMs?: number;
  section?: SectionId;
  eventId?: string | null;
  eventTitle?: string;
  whisper?: string;
  viewportWidth?: number;
}

export const DWELL_THRESHOLD_MS = 1500;
export const SLEEP_THRESHOLD_MS = 16000;
export const FLY_DURATION_MS = 850;
export const LAND_DURATION_MS = 480;
export const MOUNT_DURATION_MS = 280;
export const REACTION_COOLDOWN_MS = 1100;

export const SECTION_WHISPERS: Record<SectionId, string> = {
  'great-hall':
    'Welcome to CRYPTERA 2027! Scroll down or open the Academy Map to explore.',
  library:
    'The Grand Library holds our technical grimoires. Hover and turn any book to read its rules.',
  arena:
    'The Duelling Arena! Click a glowing chess piece to inspect championship rounds.',
  lab: 'Brew two ingredients in the Potion Lab to uncover matching hands-on workshops.',
  oracle:
    'Try the Sorting Hat, or whisper a spell like "Lumos" into the Enchanted Mirror.',
  'owl-tower':
    'Flying letters carry fresh symposium notices. Click any envelope to break its wax seal.',
  register:
    'Check the registration status here before filling in your details.',
};

const RETURN_WHISPERS: Record<SectionId, string> = {
  'great-hall':
    'Back in the Great Hall! Ready for another lap through the academy?',
  library:
    'Returning to the Grand Library! Did you catch the cipher challenge yet?',
  arena: 'Back to the Duelling Arena—I knew those prizes would pull you back.',
  lab: 'Returning to the Potion Lab! Try mixing Emerald Moss for the Rust workshop.',
  oracle:
    'Back before the Enchanted Mirror. Try casting "Alohomora" or "Expecto"!',
  'owl-tower':
    'Back in the Owl Tower. Keep an eye out for the peeking moon-cat!',
  register:
    'Welcome back to your invitation scroll! Ready to stamp that crimson seal?',
};

const CLICK_QUIPS = [
  'Careful, you nearly knocked my spectacles crooked! Click any book to begin.',
  'Need a shortcut? Open the Academy Map from Home!',
  'Secret tip: type "Wingardium" into the Enchanted Mirror to see my favorite trick.',
  'Try catching the Golden Winged Orb gliding in the upper-right sky!',
];

/**
 * Computes a safe viewport-corner anchor (normalized -1..1 for 3D placement)
 * so the mascot stays 100% inside the frame and away from center cards/buttons.
 */
export function computeSafeAnchor(
  section: SectionId,
  viewportWidth = 1440,
): { x: number; y: number; side: 'left' | 'right' } {
  const isCompact = viewportWidth < 768;
  // Keep mascot strictly on the left corner when whisper/utility dock occupies bottom-right
  const side: 'left' | 'right' =
    section === 'arena' || section === 'oracle' ? 'right' : 'left';

  if (isCompact) {
    return { x: -0.76, y: -0.74, side: 'left' };
  }

  return {
    x: side === 'right' ? 0.81 : -0.81,
    y: -0.68,
    side,
  };
}

export function createInitialMascotContext(
  initialSection: SectionId = 'great-hall',
): MascotContext {
  return {
    state: 'greeting',
    previousState: 'idle',
    activeSection: initialSection,
    visitedSections: [initialSection],
    focusedEventId: null,
    targetAnchor: computeSafeAnchor(initialSection, 1440),
    whisper: null,
    scrollDwellMs: 0,
    inactivityMs: 0,
    stateElapsedMs: 0,
    hasApologizedOnce: false,
    lastReactionAt: 0,
    clickCount: 0,
  };
}

function transition(
  ctx: MascotContext,
  next: MascotAnimState,
  whisper?: string | null,
): MascotContext {
  return {
    ...ctx,
    previousState: ctx.state === next ? ctx.previousState : ctx.state,
    state: next,
    stateElapsedMs: 0,
    whisper: whisper === undefined ? ctx.whisper : whisper,
  };
}

function recordVisit(
  ctx: MascotContext,
  section: SectionId,
): { visited: SectionId[]; isReturn: boolean } {
  const isReturn =
    ctx.visitedSections.includes(section) && ctx.activeSection !== section;
  const visited = ctx.visitedSections.includes(section)
    ? ctx.visitedSections
    : [...ctx.visitedSections, section];
  return { visited, isReturn };
}

export function mascotReducer(
  ctx: MascotContext,
  action: MascotAction,
): MascotContext {
  const now = action.nowMs ?? 0;

  switch (action.type) {
    case 'USER_ACTIVITY': {
      if (ctx.state === 'sleeping') {
        return {
          ...transition(
            ctx,
            'surprised',
            'Oh! I was just resting my eyes—where shall we fly next?',
          ),
          inactivityMs: 0,
        };
      }
      return { ...ctx, inactivityMs: 0 };
    }

    case 'RAPID_SCROLL': {
      const nextSection = action.section ?? ctx.activeSection;
      const { visited } = recordVisit(ctx, nextSection);
      return {
        ...transition(
          ctx,
          'struggling_scroll',
          'Whoa—slow down, my hat is slipping!',
        ),
        activeSection: nextSection,
        visitedSections: visited,
        targetAnchor: computeSafeAnchor(
          nextSection,
          action.viewportWidth ?? 1440,
        ),
        scrollDwellMs: 0,
        inactivityMs: 0,
      };
    }

    case 'SCROLL_MOVE': {
      const nextSection = action.section ?? ctx.activeSection;
      const sectionChanged = nextSection !== ctx.activeSection;
      const updatedAnchor = computeSafeAnchor(
        nextSection,
        action.viewportWidth ?? 1440,
      );
      if (sectionChanged) {
        const { visited } = recordVisit(ctx, nextSection);
        return {
          ...transition(ctx, 'mounting', null),
          activeSection: nextSection,
          visitedSections: visited,
          targetAnchor: updatedAnchor,
          focusedEventId: null,
          scrollDwellMs: 0,
          inactivityMs: 0,
        };
      }
      return {
        ...ctx,
        scrollDwellMs: 0,
        inactivityMs: 0,
      };
    }

    case 'SECTION_ENTER': {
      const nextSection = action.section ?? ctx.activeSection;
      if (nextSection === ctx.activeSection && ctx.state !== 'greeting') {
        return ctx;
      }
      const { visited, isReturn } = recordVisit(ctx, nextSection);
      return {
        ...transition(
          ctx,
          'mounting',
          isReturn ? RETURN_WHISPERS[nextSection] : null,
        ),
        activeSection: nextSection,
        visitedSections: visited,
        targetAnchor: computeSafeAnchor(
          nextSection,
          action.viewportWidth ?? 1440,
        ),
        focusedEventId: null,
        scrollDwellMs: 0,
        inactivityMs: 0,
      };
    }

    case 'TICK': {
      const dt = Math.max(0, action.dtMs ?? 0);
      const nextElapsed = ctx.stateElapsedMs + dt;
      const nextInactive = ctx.inactivityMs + dt;
      let nextDwell = ctx.scrollDwellMs;

      if (ctx.state === 'greeting' && nextElapsed >= 2600) {
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'idle',
        );
      }

      if (ctx.state === 'mounting' && nextElapsed >= MOUNT_DURATION_MS) {
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'flying',
        );
      }

      if (ctx.state === 'flying' && nextElapsed >= FLY_DURATION_MS) {
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'landing',
        );
      }

      if (ctx.state === 'struggling_scroll' && nextElapsed >= 1100) {
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'landing',
        );
      }

      if (ctx.state === 'landing' && nextElapsed >= LAND_DURATION_MS) {
        const msg = ctx.whisper ?? SECTION_WHISPERS[ctx.activeSection];
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'pointing',
          msg,
        );
      }

      if (
        (ctx.state === 'casting' ||
          ctx.state === 'surprised' ||
          ctx.state === 'confused' ||
          ctx.state === 'excited' ||
          ctx.state === 'adjusting_glasses' ||
          ctx.state === 'encouraging_register' ||
          ctx.state === 'apologizing') &&
        nextElapsed >= 2600
      ) {
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'idle',
        );
      }

      if (ctx.state === 'celebrating' && nextElapsed >= 4400) {
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'idle',
        );
      }

      if (ctx.state === 'pointing' && nextElapsed >= 5500) {
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'sitting',
        );
      }

      if (
        (ctx.state === 'idle' ||
          ctx.state === 'sitting' ||
          ctx.state === 'reading') &&
        nextInactive >= SLEEP_THRESHOLD_MS
      ) {
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'sleeping',
          'Zzz... Wake me with a scroll or click whenever you are ready.',
        );
      }

      if (ctx.state === 'idle' || ctx.state === 'sitting') {
        nextDwell += dt;
        if (nextDwell >= DWELL_THRESHOLD_MS && !ctx.whisper) {
          return transition(
            { ...ctx, scrollDwellMs: 0, inactivityMs: nextInactive },
            'guiding',
            SECTION_WHISPERS[ctx.activeSection],
          );
        }
        if (ctx.state === 'idle' && nextElapsed >= 7800) {
          return transition(
            { ...ctx, scrollDwellMs: nextDwell, inactivityMs: nextInactive },
            ctx.clickCount % 2 === 0 ? 'adjusting_glasses' : 'reading',
          );
        }
      }

      if (ctx.state === 'guiding' && nextElapsed >= 5200) {
        return transition(
          { ...ctx, stateElapsedMs: nextElapsed, inactivityMs: nextInactive },
          'reading',
        );
      }

      return {
        ...ctx,
        stateElapsedMs: nextElapsed,
        scrollDwellMs: nextDwell,
        inactivityMs: nextInactive,
      };
    }

    case 'HOVER_REGISTER': {
      if (now - ctx.lastReactionAt < 3500 && now !== 0) return ctx;
      return {
        ...transition(
          ctx,
          'encouraging_register',
          'Choose your events before submitting the form.',
        ),
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'MASCOT_CLICK': {
      const nextCount = ctx.clickCount + 1;
      const quip = CLICK_QUIPS[(nextCount - 1) % CLICK_QUIPS.length];
      return {
        ...transition(
          ctx,
          nextCount % 2 === 1 ? 'adjusting_glasses' : 'greeting',
          quip,
        ),
        clickCount: nextCount,
        inactivityMs: 0,
        lastReactionAt: now,
      };
    }

    case 'CREATURE_FOUND': {
      return {
        ...transition(
          ctx,
          'surprised',
          'Aha! You spotted our shy academy moon-cat hiding by the stone ledge!',
        ),
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'OPEN_BOOK': {
      return {
        ...transition(
          ctx,
          'reading',
          action.eventTitle
            ? `Inspecting "${action.eventTitle}". Check team size and rules inside!`
            : 'Great pick—check the rules on the right page.',
        ),
        focusedEventId: action.eventId ?? null,
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'OPEN_COMPETITION': {
      return {
        ...transition(
          ctx,
          'excited',
          action.eventTitle
            ? `Ooh, ${action.eventTitle}! That is one of our fiercest trials.`
            : 'Competition time! Sharpen your algorithms.',
        ),
        focusedEventId: action.eventId ?? null,
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'FOCUS_EVENT': {
      if (now - ctx.lastReactionAt < REACTION_COOLDOWN_MS && now !== 0) {
        return ctx;
      }
      return {
        ...transition(
          ctx,
          action.eventId ? 'flying' : 'pointing',
          action.whisper ?? ctx.whisper,
        ),
        focusedEventId: action.eventId ?? null,
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'CAST_SPELL': {
      return {
        ...transition(
          ctx,
          'casting',
          action.whisper ?? 'Spell cast! Watch the embers fly.',
        ),
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'CATCH_ORB': {
      return {
        ...transition(
          ctx,
          'surprised',
          action.whisper ?? 'You caught the Golden Winged Orb! Sharp reflexes.',
        ),
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'REGISTER_SUCCESS': {
      return {
        ...transition(
          ctx,
          'celebrating',
          'Your invitation is sealed in crimson wax! See you at CRYPTERA 2027.',
        ),
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'VALIDATION_ERROR': {
      return {
        ...transition(
          ctx,
          'confused',
          action.whisper ??
            'Hmm, a rune looks incomplete on your invitation scroll.',
        ),
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'ADJUST_GLASSES': {
      return {
        ...transition(ctx, 'adjusting_glasses', action.whisper),
        inactivityMs: 0,
      };
    }

    case 'PLAY_APOLOGY': {
      if (ctx.hasApologizedOnce) return ctx;
      return {
        ...transition(
          ctx,
          'apologizing',
          'Oops—excuse my broomstick drift! Let me clear the way for you.',
        ),
        hasApologizedOnce: true,
        lastReactionAt: now,
        inactivityMs: 0,
      };
    }

    case 'DISMISS_WHISPER': {
      return { ...ctx, whisper: null };
    }

    default:
      return ctx;
  }
}
