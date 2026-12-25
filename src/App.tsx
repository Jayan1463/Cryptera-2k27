import { usePhoneLayout } from './hooks/usePhoneLayout';
import { Invitation, Wand } from './components/Invitation';
import { Countdown, Portrait } from './components/AcademyExtras';
import {
  Component,
  type ReactNode,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Hall, SkyNav, preference, remember, Mixer } from './components/Hall';
import { MotionConfig } from 'framer-motion';
import {
  SECTION_ORDER,
  SYMPOSIUM_EVENTS,
  type SectionId,
  type SymposiumEvent,
} from './data/symposiumData';
import {
  createInitialMascotContext,
  mascotReducer,
  type MascotContext,
} from './wizard/mascotStateMachine';
const World = lazy(() => import('./world/World'));
import { GrimoireCard, GrimoireModal } from './components/GrimoireCard';
import { EnchantedChessArena } from './components/EnchantedChessArena';
import { PotionLabSection } from './components/PotionLabSection';
import { OracleChamber } from './components/OracleChamber';
import { OwlTowerSection } from './components/OwlTowerSection';
import { RegistrationScroll } from './components/RegistrationScroll';
import { AcademyMapModal } from './components/AcademyMapModal';
import {
  OwlNotification,
  type NotificationMessage,
} from './components/OwlNotification';
import { MascotWhisperBubble } from './components/MascotWhisperBubble';
import {
  EnchantedScheduleClock,
  PeekingCreature,
} from './components/MagicalSystems';
import {
  STORAGE_KEY_BOOKMARKS,
  STORAGE_KEY_ORB_SCORE,
  loadSavedPasses,
  savePasses,
  type RegistrationRecord,
} from './utils/registration';
import type {
  SecretSpellId,
  SortingResult,
  SpellEffect,
} from './utils/recommender';
import { academyAudio } from './utils/audio';

const STORAGE_KEY_CREATURES = 'cryptera_2027_creatures_v1';

function readInitialBookmarks(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_BOOKMARKS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string')
      : [];
  } catch {
    return [];
  }
}

function readInitialOrbScore(): number {
  if (typeof window === 'undefined') return 0;
  try {
    return Number(window.localStorage.getItem(STORAGE_KEY_ORB_SCORE) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function readInitialCreatureScore(): number {
  if (typeof window === 'undefined') return 0;
  try {
    return Number(window.localStorage.getItem(STORAGE_KEY_CREATURES) ?? 0) || 0;
  } catch {
    return 0;
  }
}

class Recovery extends Component<
  { fail: () => void; children: ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch(e: Error) {
    console.error(e);
    this.props.fail();
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}

export default function App() {
  const phone = usePhoneLayout();
  const [gatesOpen, setGatesOpen] = useState(
    () => new URLSearchParams(location.search).get('autostart') === '1',
  );
  const [lit, setLit] = useState(false);
  const [guide, setGuide] = useState(() => preference('guide3', '3D'));
  const [quality, setQuality] = useState(() => preference('quality', 'Auto'));
  const [tier, setTier] = useState(quality === 'Auto' ? 'Medium' : quality);
  const finish = useCallback(() => {
    remember('summoned', 'yes');
    setGatesOpen(true);
  }, []);
  const [portrait, setPortrait] = useState<number | null>(null);
  const [detail, setDetail] = useState(false);
  const [reading, setReading] = useState(false);
  const [destination, setDestination] = useState<SectionId>('great-hall');

  const [activeSection, setActiveSection] = useState<SectionId>('great-hall');
  const [mapOpen, setMapOpen] = useState(false);
  const [openEvent, setOpenEvent] = useState<SymposiumEvent | null>(null);
  const [libraryFilter, setLibraryFilter] = useState<
    'all' | 'ravenclaw' | 'slytherin' | 'hufflepuff'
  >('all');
  const [bookmarks, setBookmarks] = useState<string[]>(readInitialBookmarks);
  const [selectedForReg, setSelectedForReg] = useState<string[]>([]);
  const [savedPasses, setSavedPasses] =
    useState<RegistrationRecord[]>(loadSavedPasses);
  const [orbScore, setOrbScore] = useState<number>(readInitialOrbScore);
  const [creatureScore, setCreatureScore] = useState<number>(
    readInitialCreatureScore,
  );
  const [mascotClicks, setMascotClicks] = useState<number>(0);
  const [portalFlash, setPortalFlash] = useState<boolean>(false);
  const [audioOn, setAudioOn] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return (
      preference('motion', '') === 'still' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  });
  const [activeSpell, setActiveSpell] = useState<SecretSpellId | null>(null);
  const [webglReady, setWebglReady] = useState(true);

  const [burstSignal, setBurstSignal] = useState({ count: 0, color: 0xffd06e });
  const [owlSignal, setOwlSignal] = useState(0);
  const [notice, setNotice] = useState<NotificationMessage | null>(null);
  const [mascotUi, setMascotUi] = useState<{
    whisper: string | null;
    side: 'left' | 'right';
    state: MascotContext['state'];
  }>({ whisper: null, side: 'left', state: 'greeting' });

  const mascotRef = useRef<MascotContext>(
    createInitialMascotContext('great-hall'),
  );
  const noticeTimerRef = useRef<number | null>(null);
  const portalTimerRef = useRef<number | null>(null);
  const activeSectionRef = useRef<SectionId>('great-hall');

  const syncMascotUi = useCallback(() => {
    const m = mascotRef.current;
    setMascotUi((prev) => {
      if (
        prev.whisper === m.whisper &&
        prev.side === m.targetAnchor.side &&
        prev.state === m.state
      ) {
        return prev;
      }
      return { whisper: m.whisper, side: m.targetAnchor.side, state: m.state };
    });
  }, []);

  const showNotice = useCallback(
    (
      title: string,
      body: string,
      tone: NotificationMessage['tone'] = 'gold',
    ) => {
      const id = Date.now();
      setNotice({ id, title, body, tone });
      setOwlSignal((s) => s + 1);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = window.setTimeout(() => {
        setNotice((curr) => (curr && curr.id === id ? null : curr));
      }, 5200);
    },
    [],
  );

  const triggerBurst = useCallback((color = 0xffd06e) => {
    setBurstSignal((b) => ({ count: b.count + 1, color }));
  }, []);

  // Update body attributes for testable state & secret spell visual tints
  useEffect(() => {
    document.body.setAttribute('data-state', gatesOpen ? 'ready' : 'gates');
    document.body.setAttribute('data-section', activeSection);
    document.body.setAttribute('data-webgl', webglReady ? 'ready' : 'fallback');
    if (activeSpell) {
      document.body.setAttribute('data-spell', activeSpell);
    } else {
      document.body.removeAttribute('data-spell');
    }
  }, [gatesOpen, activeSection, activeSpell, webglReady]);

  // Mascot animation state machine ticker (runs at ~8Hz for smooth dwell & transitions without 60Hz React churn)
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (
        document.hidden ||
        guide === 'Off' ||
        document.querySelector('.journey3d')
      )
        return;
      mascotRef.current = mascotReducer(mascotRef.current, {
        type: 'TICK',
        dtMs: 120,
        nowMs: Date.now(),
        viewportWidth: window.innerWidth,
      });
      syncMascotUi();
    }, 120);
    return () => window.clearInterval(interval);
  }, [syncMascotUi, guide]);

  // Wake sleeping wizard & reset inactivity on pointer/keyboard interaction
  useEffect(() => {
    let lastWakePing = 0;
    const handleActivity = () => {
      const now = Date.now();
      if (mascotRef.current.state === 'sleeping') {
        mascotRef.current = mascotReducer(mascotRef.current, {
          type: 'USER_ACTIVITY',
          nowMs: now,
        });
        syncMascotUi();
        lastWakePing = now;
      } else if (now - lastWakePing > 1800) {
        mascotRef.current = mascotReducer(mascotRef.current, {
          type: 'USER_ACTIVITY',
          nowMs: now,
        });
        lastWakePing = now;
      }
    };
    window.addEventListener('pointerdown', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
    };
  }, [syncMascotUi]);

  // Track visible section while scrolling so wizard flies intelligently or struggles on rapid scroll
  useEffect(() => {
    let lastScrollY = window.scrollY;
    let lastScrollAt = Date.now();
    let lastRapidAt = 0;

    const handleScroll = () => {
      if (document.querySelector('.journey3d')) return;
      const now = Date.now();
      const currentY = window.scrollY;
      const dt = Math.max(now - lastScrollAt, 16);
      const speed = Math.abs(currentY - lastScrollY) / dt;
      lastScrollY = currentY;
      lastScrollAt = now;

      let bestId: SectionId = activeSectionRef.current;
      let bestDist = Infinity;
      const probeY = window.innerHeight * 0.38;

      for (const id of SECTION_ORDER) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height * 0.35;
        const dist = Math.abs(center - probeY);
        if (
          rect.top <= window.innerHeight * 0.72 &&
          rect.bottom >= 120 &&
          dist < bestDist
        ) {
          bestDist = dist;
          bestId = id;
        }
      }

      if (gatesOpen && speed > 3.2 && now - lastRapidAt > 2600) {
        lastRapidAt = now;
        activeSectionRef.current = bestId;
        setActiveSection(bestId);
        mascotRef.current = mascotReducer(mascotRef.current, {
          type: 'RAPID_SCROLL',
          section: bestId,
          viewportWidth: window.innerWidth,
          nowMs: now,
        });
        syncMascotUi();
      } else if (bestId !== activeSectionRef.current) {
        activeSectionRef.current = bestId;
        setActiveSection(bestId);
        mascotRef.current = mascotReducer(mascotRef.current, {
          type: 'SCROLL_MOVE',
          section: bestId,
          viewportWidth: window.innerWidth,
          nowMs: now,
        });
        syncMascotUi();
      } else {
        mascotRef.current = mascotReducer(mascotRef.current, {
          type: 'SCROLL_MOVE',
          section: bestId,
          viewportWidth: window.innerWidth,
          nowMs: now,
        });
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [gatesOpen, syncMascotUi]);

  const scrollSection = useCallback(
    (section: SectionId) => {
      if (!reducedMotion) {
        setPortalFlash(true);
        if (portalTimerRef.current) window.clearTimeout(portalTimerRef.current);
        portalTimerRef.current = window.setTimeout(
          () => setPortalFlash(false),
          520,
        );
      }
      const target = document.getElementById(section);
      if (target) {
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      }
      activeSectionRef.current = section;
      setActiveSection(section);
      mascotRef.current = mascotReducer(mascotRef.current, {
        type: 'SECTION_ENTER',
        section,
        viewportWidth: window.innerWidth,
        nowMs: Date.now(),
      });
      syncMascotUi();
    },
    [reducedMotion, syncMascotUi],
  );

  const inCastle = webglReady && !reading;
  useEffect(() => {
    academyAudio.setReading(detail || !!openEvent || mapOpen || reading);
  }, [detail, openEvent, mapOpen, reading]);
  const panel = inCastle && detail;
  const failCastle = useCallback(() => setWebglReady(false), []);
  useEffect(() => {
    if (!inCastle) {
      setLit(false);
      return;
    }
    // A stalled model or module request may never reach the error boundary.
    if (!gatesOpen || lit) return;
    const timer = window.setTimeout(failCastle, 20000);
    return () => window.clearTimeout(timer);
  }, [inCastle, gatesOpen, lit, failCastle]);

  // Keep the current room reachable when the graphics context is lost.
  useEffect(() => {
    if (webglReady || !gatesOpen || reading) return;
    document.getElementById(registering ? 'register' : destination)
      ?.scrollIntoView({ behavior: 'instant' });
  }, [webglReady, gatesOpen]);
  useEffect(() => {
    if (!panel) return;
    const close = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !document.querySelector('dialog[open],[role=dialog]')
      ) {
        setDetail(false);
        setRegistering(false);
        origin.current = null;
        window.dispatchEvent(new Event('cancel-schedule'));
      }
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [panel]);
  const origin = useRef<{
    room: SectionId;
    detail: boolean;
    castle: boolean;
    top: number;
    event: SymposiumEvent | null;
    focus: HTMLElement | null;
  } | null>(null);
  const [registering, setRegistering] = useState(false);
  function readSection(id: SectionId) {
    if (id !== 'register' && registering) {
      setRegistering(false);
      origin.current = null;
      window.dispatchEvent(new Event('cancel-schedule'));
    }
    if (id === 'register' && (!registering || openEvent)) {
      origin.current = {
        room: inCastle ? destination : activeSection,
        detail,
        castle: inCastle,
        top: panel
          ? document.getElementById('main-content')!.scrollTop
          : window.scrollY,
        event: openEvent,
        focus: document.activeElement as HTMLElement,
      };
      setRegistering(true);
    }
    if (!inCastle) {
      scrollSection(id);
      return;
    }
    setDetail(true);
    if (id !== 'register') setDestination(id);
    setActiveSection(id);
    requestAnimationFrame(() => {
      const main = document.getElementById('main-content');
      main?.scrollTo({ top: 0, behavior: 'instant' });
      main?.focus({ preventScroll: true });
    });
  }
  const navigateToSection = useCallback(
    (section: SectionId) => {
      window.dispatchEvent(new Event('cancel-schedule'));
      origin.current = null;
      setRegistering(false);
      setDestination(section);
      if (!webglReady || reading) {
        scrollSection(section);
        return;
      }
      setDetail(false);
      setReading(false);
      setActiveSection(section);
      activeSectionRef.current = section;
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [webglReady, reading, scrollSection],
  );
  const returnToCastle = () => {
    setReading(false);
    setDetail(false);
    setRegistering(false);
    origin.current = null;
    window.dispatchEvent(new Event('cancel-schedule'));
    const room = reading ? activeSection : destination;
    setDestination(room);
    setActiveSection(room);
    activeSectionRef.current = room;
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('.sky .brand')?.focus({ preventScroll: true });
    });
  };
  const programme = (id: SectionId) => {
    setDetail(false);
    setDestination(id);
    setRegistering(false);
    origin.current = null;
    setReading(true);
    finish();
    requestAnimationFrame(() => {
      const section = document.getElementById(id);
      if (section) {
        section.tabIndex = -1;
        section.focus({ preventScroll: true });
      }
      section?.scrollIntoView({ behavior: 'instant' });
      scrollSection(id);
    });
  };
  useEffect(() => {
    document.documentElement.classList.toggle('still', reducedMotion);
    remember('guide3', guide);
    remember('quality', quality);
  }, [guide, reducedMotion, quality]);
  useEffect(() => {
    setTier(quality === 'Auto' ? 'Medium' : quality);
  }, [quality]);
  useEffect(() => {
    document.documentElement.dataset.quality = tier;
  }, [tier]);

  const seen = useRef(new Set<string>());
  useEffect(() => {
    if (phone || inCastle || guide === 'Off' || openEvent || mapOpen) return;
    let timer = 0;
    function check() {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (
          document.hidden ||
          document.querySelector('dialog[open],[role=dialog]')
        )
          return;
        const cards = [
          ...document.querySelectorAll<HTMLElement>('[data-tome]'),
        ].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.top < innerHeight * 0.62 && r.bottom > innerHeight * 0.4;
        });
        const card =
          cards.find((el) => el.matches(':hover,:focus-within')) ?? cards[0];
        const event = SYMPOSIUM_EVENTS.find((e) => e.id === card?.dataset.tome);
        if (!event || seen.current.has(event.id)) return;
        mascotRef.current = mascotReducer(mascotRef.current, {
          type: 'FOCUS_EVENT',
          eventId: event.id,
          whisper: event.title + ' — ' + event.mascotTip,
          nowMs: Date.now(),
        });
        if (mascotRef.current.focusedEventId === event.id && card) {
          const r = card.getBoundingClientRect();
          const side = r.left + r.width / 2 < innerWidth / 2 ? 'left' : 'right';
          mascotRef.current.targetAnchor = {
            side,
            x: side === 'left' ? -0.85 : 0.85,
            y: Math.max(
              -0.75,
              Math.min(0.25, 0.72 - ((r.top + r.height / 2) * 2) / innerHeight),
            ),
          };
          seen.current.add(event.id);
        }
        syncMascotUi();
      }, 2900);
    }
    check();
    window.addEventListener('scroll', check);
    window.addEventListener('focusin', check);
    window.addEventListener('pointerover', check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', check);
      window.removeEventListener('focusin', check);
      window.removeEventListener('pointerover', check);
    };
  }, [phone, inCastle, guide, openEvent, mapOpen, syncMascotUi]);
  const handleOpenEvent = useCallback(
    (event: SymposiumEvent) => {
      setOpenEvent(event);
      academyAudio.playParchmentFlip();
      triggerBurst(
        parseInt(event.accentColor.replace('#', ''), 16) || 0xd4a853,
      );
      mascotRef.current = mascotReducer(mascotRef.current, {
        type:
          event.category === 'competition' ? 'OPEN_COMPETITION' : 'OPEN_BOOK',
        eventId: event.id,
        eventTitle: event.title,
        nowMs: Date.now(),
      });
      syncMascotUi();
    },
    [syncMascotUi, triggerBurst],
  );

  const handleToggleBookmark = useCallback((eventId: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(eventId)
        ? prev.filter((id) => id !== eventId)
        : [...prev, eventId];
      try {
        window.localStorage.setItem(
          STORAGE_KEY_BOOKMARKS,
          JSON.stringify(next),
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
    academyAudio.playSpellChime();
  }, []);

  const handleToggleSelectForReg = useCallback((eventId: string) => {
    setSelectedForReg((prev) =>
      prev.includes(eventId)
        ? prev.filter((id) => id !== eventId)
        : [...prev, eventId],
    );
  }, []);

  const addStar = () =>
    remember(
      'stars',
      String(Math.min(9, Number(preference('stars', '0')) + 1)),
    );
  const handleOrbCaught = useCallback(() => {
    setOrbScore((prev) => {
      const next = prev + 1;
      try {
        window.localStorage.setItem(STORAGE_KEY_ORB_SCORE, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    addStar();
    academyAudio.playOrbCatch();
    triggerBurst(0xffe17c);
    mascotRef.current = mascotReducer(mascotRef.current, {
      type: 'CATCH_ORB',
      nowMs: Date.now(),
    });
    syncMascotUi();
    showNotice(
      'Golden Winged Orb Caught',
      'Sharp eyes! Bonus sparkle unlocked from the academy vault.',
      'gold',
    );
  }, [showNotice, syncMascotUi, triggerBurst]);

  const handleMascotClick = useCallback(() => {
    triggerBurst(0xf7d06b);
    mascotRef.current = mascotReducer(mascotRef.current, {
      type: 'MASCOT_CLICK',
      nowMs: Date.now(),
    });
    setMascotClicks(mascotRef.current.clickCount);
    syncMascotUi();
  }, [syncMascotUi, triggerBurst]);

  const handleCreatureFound = useCallback(() => {
    setCreatureScore((prev) => {
      const next = prev + 1;
      try {
        window.localStorage.setItem(STORAGE_KEY_CREATURES, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    addStar();
    academyAudio.playOrbCatch();
    triggerBurst(0xa8c8ff);
    mascotRef.current = mascotReducer(mascotRef.current, {
      type: 'CREATURE_FOUND',
      nowMs: Date.now(),
    });
    syncMascotUi();
    showNotice(
      'Moon-Cat Spotted',
      'The shy academy familiar retreated behind the archway with a purr.',
      'gold',
    );
  }, [showNotice, syncMascotUi, triggerBurst]);

  const handleCastSpell = useCallback(
    (effect: SpellEffect) => {
      addStar();
      setActiveSpell(effect.id);
      academyAudio.playSpellChime();
      triggerBurst(
        effect.id === 'incendio'
          ? 0xff7b38
          : effect.id === 'lumos'
            ? 0xfff0b0
            : 0xd4a853,
      );
      mascotRef.current = mascotReducer(mascotRef.current, {
        type: 'CAST_SPELL',
        whisper: `${effect.incantation}! ${effect.message}`,
        nowMs: Date.now(),
      });
      syncMascotUi();
      showNotice(effect.effectTitle, effect.message, 'gold');
    },
    [showNotice, syncMascotUi, triggerBurst],
  );

  const handleSorted = useCallback(
    (result: SortingResult) => {
      academyAudio.playSpellChime();
      triggerBurst(parseInt(result.accent.replace('#', ''), 16) || 0xd4a853);
      mascotRef.current = mascotReducer(mascotRef.current, {
        type: 'OPEN_COMPETITION',
        eventTitle: result.houseName,
        nowMs: Date.now(),
      });
      syncMascotUi();
      showNotice(`Sorted into ${result.houseName}`, result.motto, 'gold');
    },
    [showNotice, syncMascotUi, triggerBurst],
  );

  const handleRegisterSuccess = useCallback(() => {
    academyAudio.playWaxStamp();
    triggerBurst(0xffe08a);
    mascotRef.current = mascotReducer(mascotRef.current, {
      type: 'REGISTER_SUCCESS',
      nowMs: Date.now(),
    });
    syncMascotUi();
    showNotice(
      'Registration recorded',
      'Your receipt is available in Registration.',
      'success',
    );
    const back = origin.current;
    origin.current = null;
    setRegistering(false);
    if (!back) return;
    setDetail(back.detail);
    setDestination(back.room);
    setActiveSection(back.room);
    activeSectionRef.current = back.room;
    setOpenEvent(back.event);
    requestAnimationFrame(() => {
      const target =
        back.castle && back.detail
          ? document.getElementById('main-content')
          : window;
      target?.scrollTo({ top: back.top, behavior: 'instant' });
      if (!back.event && back.focus?.isConnected)
        back.focus.focus({ preventScroll: true });
    });
  }, [showNotice, syncMascotUi, triggerBurst]);

  const handleDeletePass = useCallback((passId: string) => {
    setSavedPasses((prev) => {
      const next = prev.filter((p) => p.passId !== passId);
      savePasses(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!gatesOpen || preference('sound', 'off') !== 'on') return;
    function resume(e: PointerEvent) {
      if ((e.target as Element).closest('[aria-pressed]')) return;
      academyAudio.setEnabled(true);
      setAudioOn(true);
    }
    window.addEventListener('pointerdown', resume, { once: true });
    return () => window.removeEventListener('pointerdown', resume);
  }, []);
  const handleToggleAudio = () => {
    const next = !audioOn;
    remember('sound', next ? 'on' : 'off');
    setAudioOn(next);
    academyAudio.setEnabled(next);
    if (next) academyAudio.playSpellChime();
  };

  const libraryEvents = SYMPOSIUM_EVENTS.filter((e) => {
    if (e.category !== 'technical') return false;
    if (libraryFilter === 'all') return true;
    return e.house === libraryFilter;
  });

  return (
    <div data-phone={phone || undefined} className="relative min-h-screen bg-[#0C0E14] text-[#EDE4D3]">
      {!gatesOpen && (
        <Invitation
          finish={finish}
          still={reducedMotion}
          ready={lit || !webglReady}
          programme={() => programme('library')}
          sound={(on) => {
            setAudioOn(on);
            academyAudio.setEnabled(on);
            remember('sound', on ? 'on' : 'off');
          }}
        />
      )}
      {!reducedMotion && <Wand />}
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          if (inCastle) {
            e.preventDefault();
            programme('library');
          }
        }}
      >
        Skip to programme
      </a>
      {/* Subtle spell tint layer */}
      <div
        aria-hidden="true"
        className="spell-overlay-tint pointer-events-none fixed inset-0 z-10 transition-colors duration-500"
      />
      {/* Drifting candlelight & starlight atmosphere */}
      <div
        aria-hidden="true"
        className="academy-atmosphere pointer-events-none fixed inset-0 z-[1]"
      />
      {/* Brief chamber portal shimmer on navigation */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-30 transition-opacity duration-500 ${
          portalFlash ? 'opacity-100 portal-flash-ring' : 'opacity-0'
        }`}
      />

      {inCastle && (
        <Recovery fail={failCastle}>
          <Suspense
            fallback={
              <div className="grid h-svh place-items-center font-display bg-[url(/academy.jpg)] bg-center bg-cover">
                Entering the Great Hall…
              </div>
            }
          >
            <World
              phone={phone}
              index={SECTION_ORDER.indexOf(destination)}
              go={navigateToSection}
              read={() => readSection(destination)}
              open={handleOpenEvent}
              quality={tier}
              adapt={quality === 'Auto' ? setTier : undefined}
              register={(event) => {
                if (event)
                  setSelectedForReg((ids) =>
                    ids.includes(event.id) ? ids : [...ids, event.id],
                  );
                readSection('register');
              }}
              portrait={setPortrait}
              guide={guide}
              still={reducedMotion}
              map={() => setMapOpen(true)}
              audio={audioOn}
              sound={handleToggleAudio}
              fail={failCastle}
              lit={setLit}
              paused={!gatesOpen || panel || mapOpen || !!openEvent}
              orb={handleOrbCaught}
              chat={handleMascotClick}
            />
          </Suspense>
        </Recovery>
      )}
      {((reading && webglReady) || panel) && (
        <button
          className="backworld"
          onClick={returnToCastle}
        >
          ← Return to castle
        </button>
      )}

      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'never'}>
        <Portrait index={portrait} close={() => setPortrait(null)} />
        <SkyNav
          phone={phone}
          go={(id) => {
            if (id === 'register' || (phone && id !== 'great-hall')) {
              readSection(id);
            } else {
              navigateToSection(id);
            }
          }}
          current={inCastle ? destination : activeSection}
          open={handleOpenEvent}
          configure={
            <>
              <label className="row">
                Graphics
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value)}
                >
                  {['Auto', 'Ultra', 'High', 'Medium', 'Low'].map((q) => (
                    <option key={q} value={q}>
                      {q === 'Auto' ? 'Auto · ' + tier : q}
                    </option>
                  ))}
                </select>
              </label>
              <label className="row">
                Guide
                <select
                  value={guide}
                  onChange={(e) => setGuide(e.target.value)}
                >
                  <option>Tips</option>
                  <option value="3D">3D apprentice</option>
                  <option>Off</option>
                </select>
              </label>
              <p className="text-xs">
                The wizard travels with you in castle view.{' '}
                {!webglReady && 'WebGL unavailable.'}
              </p>
              <button
                className="row"
                onClick={() => {
                  remember('motion', reducedMotion ? 'full' : 'still');
                  setReducedMotion(!reducedMotion);
                }}
              >
                {reducedMotion ? 'Enable motion' : 'Reduce motion'}
              </button>
              <button className="row" onClick={handleToggleAudio}>
                {audioOn ? 'Mute' : 'Enable sound'}
              </button>
              <Mixer />
              <button
                className="row"
                onClick={() => {
                  document
                    .querySelector<HTMLDialogElement>('dialog[open]')
                    ?.close();
                  setGatesOpen(false);
                }}
              >
                Replay invitation
              </button>
              {webglReady && (
                <button
                  className="row"
                  onClick={() => {
                    document
                      .querySelector<HTMLDialogElement>('dialog[open]')
                      ?.close();
                    inCastle
                      ? programme(destination)
                      : returnToCastle();
                  }}
                >
                  {inCastle
                    ? 'Open accessible programme'
                    : 'Explore the castle'}
                </button>
              )}
              {guide !== 'Off' && (
                <p className="mt-4 text-sm text-amber-100">
                  {mascotUi.whisper ||
                    'Use Schedule to search all rooms by subject, event or date.'}
                </p>
              )}
              <button
                className="row"
                onClick={() => {
                  document
                    .querySelector<HTMLDialogElement>('dialog[open]')
                    ?.close();
                  setMapOpen(true);
                }}
              >
                Academy map · {orbScore} orbs
              </button>
            </>
          }
        />

        <main
          tabIndex={-1}
          data-room={
            panel ? (registering ? 'register' : destination) : undefined
          }
          hidden={inCastle && !panel}
          id="main-content"
          className="relative z-10"
        >
          {!inCastle && (
            <Hall
              explore={() => {
                if (phone) window.dispatchEvent(new Event('open-schedule'));
                else navigateToSection('library');
              }}
              go={navigateToSection}
              map={() => setMapOpen(true)}
              audio={audioOn}
              toggle={handleToggleAudio}
              intro={false}
              finish={finish}
            />
          )}
          {!inCastle && <Countdown />}
          {/* CHAPTER I: The Grand Library (Technical Events) */}
          <section
            id="library"
            aria-labelledby="library-heading"
            className="relative overflow-hidden border-t border-[#D4A853]/15 py-24 sm:py-28"
          >
            <div className="relative z-10 mx-auto max-w-6xl px-6">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <p className="text-xs font-medium tracking-[0.22em] text-[#D4A853]">
                    CHAPTER I · THE GRAND LIBRARY
                  </p>
                  <h2
                    id="library-heading"
                    className="font-display text-balance mt-2 text-3xl font-semibold text-[#F6ECDA] sm:text-4xl"
                  >
                    Technical Event Grimoires
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-[#CFC3AE]">
                    {phone
                      ? 'Tap a book for rules, timings and venue.'
                      : 'Hover to levitate each tome, or click to turn its parchment pages and inspect full rules and schedules.'}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Filter technical events by guild"
                  className="flex flex-wrap gap-1.5 rounded-sm border border-[#D4A853]/25 bg-[#12151E] p-1"
                >
                  {(
                    [
                      ['all', 'All'],
                      ['ravenclaw', 'Aether'],
                      ['slytherin', 'Obsidian'],
                      ['hufflepuff', 'Brass'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={libraryFilter === key}
                      onClick={() => setLibraryFilter(key)}
                      className={`rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        libraryFilter === key
                          ? 'bg-[#C99B49] text-[#140F0A]'
                          : 'text-[#CFC3AE] hover:text-[#F6ECDA]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
                {libraryEvents.map((event) => (
                  <GrimoireCard
                    key={event.id}
                    event={event}
                    isBookmarked={bookmarks.includes(event.id)}
                    isSelectedForReg={selectedForReg.includes(event.id)}
                    onOpen={handleOpenEvent}
                    onToggleBookmark={handleToggleBookmark}
                  />
                ))}
              </div>

              <EnchantedScheduleClock />
            </div>
          </section>

          {/* CHAPTER II: Duelling Arena & Enchanted Chess */}
          <EnchantedChessArena
            bookmarks={bookmarks}
            selectedForReg={selectedForReg}
            onOpenEvent={handleOpenEvent}
            onToggleBookmark={handleToggleBookmark}
            onPieceInspect={(title) => {
              triggerBurst(0xd4a853);
              mascotRef.current = mascotReducer(mascotRef.current, {
                type: 'OPEN_COMPETITION',
                eventTitle: title,
                nowMs: Date.now(),
              });
              syncMascotUi();
            }}
          />

          {/* CHAPTER III: Potion Laboratory (Workshops) */}
          <PotionLabSection
            bookmarks={bookmarks}
            selectedForReg={selectedForReg}
            onOpenEvent={handleOpenEvent}
            onToggleBookmark={handleToggleBookmark}
            onBrew={(workshopTitle) => {
              academyAudio.playBubble();
              triggerBurst(0x4fa381);
              mascotRef.current = mascotReducer(mascotRef.current, {
                type: 'CAST_SPELL',
                whisper: `Cauldron brewed! Check out ${workshopTitle}.`,
                nowMs: Date.now(),
              });
              syncMascotUi();
            }}
          />

          {/* CHAPTER IV: Oracle Chamber (Sorting Hat, Mirror & Secret Spells) */}
          <OracleChamber
            bookmarks={bookmarks}
            onCastSpell={handleCastSpell}
            onSorted={handleSorted}
            onOpenEvent={handleOpenEvent}
          />

          {/* CHAPTER V: Owl Tower (Letters & Moving Portraits) */}
          <OwlTowerSection
            portrait={setPortrait}
            onLetterOpen={(subject) => {
              academyAudio.playParchmentFlip();
              setOwlSignal((s) => s + 1);
              mascotRef.current = mascotReducer(mascotRef.current, {
                type: 'FOCUS_EVENT',
                whisper: `Reading owl dispatch: ${subject}`,
                nowMs: Date.now(),
              });
              syncMascotUi();
            }}
          />

          {/* CHAPTER VI: Registration Parchment Chamber */}
          <RegistrationScroll
            selectedEventIds={selectedForReg}
            onToggleEvent={handleToggleSelectForReg}
            savedPasses={savedPasses}
            onRegisterSuccess={handleRegisterSuccess}
            onValidationError={(msg) => {
              mascotRef.current = mascotReducer(mascotRef.current, {
                type: 'VALIDATION_ERROR',
                whisper: msg,
                nowMs: Date.now(),
              });
              syncMascotUi();
              showNotice('Invitation Incomplete', msg, 'error');
            }}
            onDeletePass={handleDeletePass}
          />
        </main>

        <footer
          hidden={inCastle}
          className="relative z-10 border-t border-[#D4A853]/18 bg-[#090B10] py-10"
        >
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-xs text-[#A89A82] sm:flex-row">
            <img
              src="/cryptera.webp"
              width="94"
              height="94"
              alt="CRYPTERA 2K27"
            />
            <p>
              Department of Computer Science & Engineering · Annual Technical
              Symposium
            </p>
            <p className="font-mono">© 2027 CRYPTERA</p>
          </div>
        </footer>

        {!inCastle &&
          gatesOpen &&
          !reducedMotion &&
          activeSection !== 'great-hall' &&
          activeSection !== 'register' &&
          !openEvent &&
          !mapOpen && (
            <PeekingCreature
              onDiscovered={handleCreatureFound}
              foundCount={creatureScore}
            />
          )}
        {!inCastle &&
          gatesOpen &&
          !phone &&
          guide !== 'Off' &&
          activeSection !== 'great-hall' &&
          activeSection !== 'register' &&
          !openEvent &&
          !mapOpen && (
            <MascotWhisperBubble
              whisper={mascotUi.whisper}
              side={mascotUi.side}

              onDismiss={() => {
                mascotRef.current = mascotReducer(mascotRef.current, {
                  type: 'DISMISS_WHISPER',
                });
                syncMascotUi();
              }}
            />
          )}

        {/* Modals & Notifications */}
        <GrimoireModal
          phone={phone}
          event={openEvent}
          isSelectedForReg={
            openEvent ? selectedForReg.includes(openEvent.id) : false
          }
          onClose={() => {
            setOpenEvent(null);
            window.dispatchEvent(new Event('restore-schedule'));
          }}
          onToggleSelect={handleToggleSelectForReg}
          onGoToRegister={() => {
            readSection('register');
            setOpenEvent(null);
          }}
        />
        <AcademyMapModal
          open={mapOpen}
          activeSection={activeSection}
          secrets={{ orbs: orbScore, creatures: creatureScore, mascotClicks }}
          onClose={() => setMapOpen(false)}
          onNavigate={(id) =>
            id === 'register' ? readSection(id) : navigateToSection(id)
          }
        />
        <OwlNotification notice={notice} onDismiss={() => setNotice(null)} />
      </MotionConfig>
    </div>
  );
}
