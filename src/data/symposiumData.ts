export type EventCategory = 'technical' | 'competition' | 'workshop';
export type HouseId = 'gryffindor' | 'ravenclaw' | 'slytherin' | 'hufflepuff';

export interface SymposiumEvent {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  category: EventCategory;
  house: HouseId;
  venue: string;
  date: string;
  time: string;
  teamSize: string;
  prizePool: string;
  difficulty: 'Apprentice' | 'Adept' | 'Master';
  tags: string[];
  description: string;
  highlights: string[];
  rules: string[];
  accentColor: string;
  bookTone: string;
  mascotTip: string;
}

export interface HouseProfile {
  id: HouseId;
  name: string;
  motto: string;
  trait: string;
  accent: string;
  surface: string;
  description: string;
}

export interface AnnouncementLetter {
  id: string;
  sealTitle: string;
  date: string;
  subject: string;
  sender: string;
  body: string;
  category: 'Schedule' | 'Alert' | 'Notice';
}

export interface ChessMatch {
  square: string;
  piece: string;
  symbol: string;
  title: string;
  round: string;
  time: string;
  eventId: string;
  summary: string;
}

export interface PotionIngredient {
  id: string;
  name: string;
  domain: string;
  color: string;
  note: string;
}

export interface FacultyPortrait {
  id: string;
  name: string;
  role: string;
  department: string;
  house: HouseId;
  quote: string;
  initials: string;
}

export interface AcademyDestination {
  id: string;
  label: string;
  chamber: string;
  xPercent: number;
  yPercent: number;
  summary: string;
}

export const ACADEMY_IMAGES = {
  hero: '/src/assets/images/hero.webp',
  library: '/src/assets/images/library.webp',
  arena: '/src/assets/images/duelling.webp',
  lab: '/src/assets/images/potion.webp',
  tower: '/src/assets/images/owl.webp',
} as const;

export const HOUSES: Record<HouseId, HouseProfile> = {
  gryffindor: {
    id: 'gryffindor',
    name: 'Ignis Guild',
    motto: 'Bold Builds Under Pressure',
    trait: 'Competitive Sprint & Live Debugging',
    accent: '#C94B5A',
    surface: '#2A1217',
    description: 'Home to fearless hackers, speed-coders, and rapid prototypers who thrive when the hourglass runs low.',
  },
  ravenclaw: {
    id: 'ravenclaw',
    name: 'Aether Archive',
    motto: 'Elegance in Every Proof',
    trait: 'Algorithms, Systems & Research',
    accent: '#5B89C7',
    surface: '#111A28',
    description: 'Scholars of graph theory, compilers, ML architectures, and deep technical paper presentations.',
  },
  slytherin: {
    id: 'slytherin',
    name: 'Obsidian Vault',
    motto: 'Outthink Every Defense',
    trait: 'Cybersecurity, CTF & Strategy',
    accent: '#4FA381',
    surface: '#0F1F1A',
    description: 'Cunning strategists drawn to binary exploitation, cryptography puzzles, and red-team defense.',
  },
  hufflepuff: {
    id: 'hufflepuff',
    name: 'Brass Foundry',
    motto: 'Craft That Endures',
    trait: 'Workshops, Design & Hardware',
    accent: '#D4A853',
    surface: '#211A0F',
    description: 'Makers, shader artists, and collaborative builders turning complex ideas into tactile reality.',
  },
};

export const SYMPOSIUM_EVENTS: SymposiumEvent[] = [
  {
    id: 'arcane-papers',
    code: 'LIB-101',
    title: 'Arcane Paper Presentation',
    subtitle: 'Original Computing Research & Live Defense',
    category: 'technical',
    house: 'ravenclaw',
    venue: 'North Cloister Reading Room',
    date: 'Feb 19, 2027',
    time: '09:30 – 12:30',
    teamSize: '1–3 members',
    prizePool: '₹35,000',
    difficulty: 'Master',
    tags: ['research', 'algorithms', 'systems', 'presentation'],
    description: 'Present peer-reviewed prototypes or breakthrough architectures in distributed systems, cryptography, and neural synthesis before faculty judges.',
    highlights: ['10-minute presentation + 5-minute cross-examination', 'IEEE-style abstract submission window', 'Fast-track mentorship with industry reviewers'],
    rules: ['Bring slides in PDF format', 'Working demo encouraged for bonus clarity', 'Maximum 3 co-authors per scroll'],
    accentColor: '#5B89C7',
    bookTone: '#1A263A',
    mascotTip: 'Clear proofs beat flashy slides in this hall. Keep your demo ready!',
  },
  {
    id: 'cipher-manuscripts',
    code: 'LIB-204',
    title: 'Cryptic Code Chronicles',
    subtitle: 'Reverse Engineering & Algorithmic Puzzles',
    category: 'technical',
    house: 'slytherin',
    venue: 'Restricted Stack Wing',
    date: 'Feb 19, 2027',
    time: '13:30 – 16:30',
    teamSize: '1–2 members',
    prizePool: '₹30,000',
    difficulty: 'Adept',
    tags: ['security', 'crypto', 'puzzles', 'logic'],
    description: 'Decode layered ciphers, untangle obfuscated bytecode, and recover hidden keys from ancient digital artifacts before rivals finish.',
    highlights: ['Three progressive cipher chambers', 'Live scoreboard updates every 5 minutes', 'Physical brass key awards for top three'],
    rules: ['No automated DDoS or infrastructure scanning', 'Personal laptops required', 'All languages permitted'],
    accentColor: '#4FA381',
    bookTone: '#142620',
    mascotTip: 'Check the margins twice—most ciphers hide their key in plain sight.',
  },
  {
    id: 'ui-grimoire',
    code: 'LIB-309',
    title: 'Grimoire of Interfaces',
    subtitle: 'Interactive Design & Motion Challenge',
    category: 'technical',
    house: 'hufflepuff',
    venue: 'East Gallery Studio',
    date: 'Feb 20, 2027',
    time: '10:00 – 13:00',
    teamSize: '1–2 members',
    prizePool: '₹28,000',
    difficulty: 'Adept',
    tags: ['design', 'frontend', 'webgl', 'motion'],
    description: 'Craft an accessible, tactile web interface from a surprise brief in three hours, judged on typography, spatial hierarchy, and motion restraint.',
    highlights: ['Surprise domain brief revealed at start', 'Live browser review with design directors', 'Accessibility & mobile reflow scored'],
    rules: ['Open-source CSS/icon libraries allowed', 'No pre-built full page templates', 'Must deploy or run locally offline'],
    accentColor: '#D4A853',
    bookTone: '#2A2114',
    mascotTip: 'Restraint makes magic believable. Keep contrast crisp and interactions snappy!',
  },
  {
    id: 'spell-hackathon',
    code: 'ARN-001',
    title: 'Triwizard 24-Hour Hackathon',
    subtitle: 'Flagship Full-Stack & AI Build Sprint',
    category: 'competition',
    house: 'gryffindor',
    venue: 'Main Duelling Hall',
    date: 'Feb 19–20, 2027',
    time: '18:00 – 18:00',
    teamSize: '2–4 members',
    prizePool: '₹1,50,000',
    difficulty: 'Master',
    tags: ['hackathon', 'fullstack', 'ai', 'team'],
    description: 'Build a working software or hardware product across three surprise checkpoints spanning real-time systems, civic tech, and resilient tooling.',
    highlights: ['Overnight mentor office hours', 'Midnight cauldron coffee service', 'Live stage pitch to engineering leaders'],
    rules: ['Fresh repository created at kickoff', 'Commit history audited at finale', 'All team members present during judging'],
    accentColor: '#C94B5A',
    bookTone: '#2C1519',
    mascotTip: 'My favorite trial! Ship one sharp end-to-end flow before adding polish.',
  },
  {
    id: 'obsidian-ctf',
    code: 'ARN-108',
    title: 'Obsidian Vault CTF',
    subtitle: 'Jeopardy-Style Cybersecurity Duel',
    category: 'competition',
    house: 'slytherin',
    venue: 'Lower Dungeon Labs',
    date: 'Feb 20, 2027',
    time: '09:00 – 17:00',
    teamSize: '2–3 members',
    prizePool: '₹60,000',
    difficulty: 'Master',
    tags: ['security', 'ctf', 'web', 'binary'],
    description: 'Compete across web exploitation, forensics, reverse engineering, and pwn challenges on an isolated academy lab network.',
    highlights: ['Dynamic scoring rewards early solves', 'Isolated per-team sandbox containers', 'Post-match writeup bounty'],
    rules: ['Strict scope inside assigned subnet', 'Zero flag sharing across teams', 'Written solution required for prizes'],
    accentColor: '#4FA381',
    bookTone: '#13241D',
    mascotTip: 'Start with recon and forensics—they build steady momentum early.',
  },
  {
    id: 'blitz-duel',
    code: 'ARN-212',
    title: 'Midnight Code Duel',
    subtitle: '1v1 Bracketed Algorithmic Combat',
    category: 'competition',
    house: 'gryffindor',
    venue: 'Stone Amphitheatre',
    date: 'Feb 19, 2027',
    time: '14:00 – 17:30',
    teamSize: 'Solo',
    prizePool: '₹40,000',
    difficulty: 'Adept',
    tags: ['algorithms', 'speed', 'solo', 'cp'],
    description: 'Face opponents head-to-head in rapid 15-minute algorithmic rounds projected live across the hall until one champion remains.',
    highlights: ['Single-elimination 32-coder bracket', 'Live commentary and test-case reveal', 'Fastest clean AC breaks ties'],
    rules: ['No external snippets or templates', 'Standard C++/Python/Rust/Java toolchains', 'Check in 15 minutes before bracket draw'],
    accentColor: '#C94B5A',
    bookTone: '#2E161B',
    mascotTip: 'Read constraints first—a simple O(n log n) often beats clever guesswork.',
  },
  {
    id: 'shader-alchemy',
    code: 'LAB-110',
    title: 'WebGL & GLSL Shader Alchemy',
    subtitle: 'Hands-On Real-Time Graphics Workshop',
    category: 'workshop',
    house: 'hufflepuff',
    venue: 'Copper Still Workshop 2',
    date: 'Feb 19, 2027',
    time: '10:30 – 13:00',
    teamSize: 'Individual',
    prizePool: 'Certificate',
    difficulty: 'Apprentice',
    tags: ['webgl', 'shaders', '3d', 'design'],
    description: 'Learn signed distance fields, volumetric fog, procedural stone textures, and frame-rate-independent animation in Three.js from scratch.',
    highlights: ['Starter template repo provided', 'Interactive lighting & PBR lab', 'Take home your own live shader canvas'],
    rules: ['Laptop with WebGL2 browser required', 'Prior basic JS knowledge helpful', 'Seats capped at 60 attendees'],
    accentColor: '#D4A853',
    bookTone: '#281F12',
    mascotTip: 'Try mixing Amber Resin and Starlight Glass in the cauldron for this lab!',
  },
  {
    id: 'neural-potions',
    code: 'LAB-220',
    title: 'Applied Local ML Distillation',
    subtitle: 'Edge Inference & Small Model Optimization',
    category: 'workshop',
    house: 'ravenclaw',
    venue: 'Vaulted Cellar Lab A',
    date: 'Feb 20, 2027',
    time: '10:00 – 12:30',
    teamSize: 'Individual',
    prizePool: 'Certificate',
    difficulty: 'Adept',
    tags: ['ai', 'systems', 'python', 'optimization'],
    description: 'Quantize, prune, and benchmark compact neural models to run smoothly in resource-constrained browsers and embedded devices.',
    highlights: ['Quantization shootout on real datasets', 'Latency & memory profiling guide', 'Guided notebook walkthrough'],
    rules: ['Python 3.11+ environment recommended', 'Offline model weights distributed on USB', 'Certificate requires finished benchmark'],
    accentColor: '#5B89C7',
    bookTone: '#172336',
    mascotTip: 'Smaller models mean faster magic. Bring your profiling mindset.',
  },
  {
    id: 'rust-wards',
    code: 'LAB-305',
    title: 'Memory-Safe Systems in Rust',
    subtitle: 'Zero-Cost Concurrency & Binary Hardening',
    category: 'workshop',
    house: 'slytherin',
    venue: 'Ironworks Lab C',
    date: 'Feb 20, 2027',
    time: '14:00 – 16:30',
    teamSize: 'Individual',
    prizePool: 'Certificate',
    difficulty: 'Adept',
    tags: ['systems', 'security', 'rust', 'concurrency'],
    description: 'Build a fault-tolerant network proxy with ownership guarantees, async Tokio pipelines, and fuzz-tested parsers.',
    highlights: ['Live borrow-checker clinics', 'Fuzzing lab uncovering real buffer bugs', 'Production deployment checklist'],
    rules: ['Pre-install rustup before arrival', 'Bring charged laptop and adapter', 'Open to all undergraduate years'],
    accentColor: '#4FA381',
    bookTone: '#12221C',
    mascotTip: 'Once the compiler blesses your spell, runtime surprises nearly vanish.',
  },
];

export const CHESS_MATCHES: ChessMatch[] = [
  {
    square: 'd4',
    piece: 'King',
    symbol: '♔',
    title: 'Triwizard 24-Hour Hackathon',
    round: 'Finals · Stage Pitch',
    time: 'Feb 20, 16:30',
    eventId: 'spell-hackathon',
    summary: 'Top 8 teams defend their live builds before the engineering council for the ₹1,50,000 grand purse.',
  },
  {
    square: 'e5',
    piece: 'Queen',
    symbol: '♕',
    title: 'Obsidian Vault CTF',
    round: 'Round 2 · Live Exploitation',
    time: 'Feb 20, 13:00',
    eventId: 'obsidian-ctf',
    summary: 'Dynamic wave of binary and web defense targets unlocked inside the academy sandbox.',
  },
  {
    square: 'f3',
    piece: 'Knight',
    symbol: '♘',
    title: 'Midnight Code Duel',
    round: 'Quarterfinals · 1v1',
    time: 'Feb 19, 15:45',
    eventId: 'blitz-duel',
    summary: 'Lightning 15-minute graph and DP skirmishes projected live across the Duelling Arena.',
  },
  {
    square: 'c4',
    piece: 'Bishop',
    symbol: '♗',
    title: 'Cryptic Code Chronicles',
    round: 'Chamber II · Ciphers',
    time: 'Feb 19, 14:45',
    eventId: 'cipher-manuscripts',
    summary: 'Reverse-engineering gauntlet testing steganography, custom hashes, and assembly reading.',
  },
];

export const POTION_INGREDIENTS: PotionIngredient[] = [
  { id: 'amber-resin', name: 'Amber Resin', domain: '3D & Shaders', color: '#D4A853', note: 'Warms light math and GLSL noise fields.' },
  { id: 'starlight-glass', name: 'Starlight Glass', domain: 'WebGL & Optics', color: '#6DA4D9', note: 'Refracts interactive surfaces and motion.' },
  { id: 'silver-mercury', name: 'Quicksilver Drop', domain: 'Edge ML', color: '#A3B6CC', note: 'Shrinks heavy models to nimble speed.' },
  { id: 'emerald-moss', name: 'Emerald Moss', domain: 'Rust & Safety', color: '#4FA381', note: 'Seals memory leaks and race conditions.' },
  { id: 'ember-ash', name: 'Ember Ash', domain: 'Hackathon Fuel', color: '#C94B5A', note: 'Ignites late-night systems architecture.' },
  { id: 'sage-ink', name: 'Distilled Sage', domain: 'Algorithms', color: '#8F7CC4', note: 'Sharpens proofs and asymptotic clarity.' },
];

export const ANNOUNCEMENT_LETTERS: AnnouncementLetter[] = [
  {
    id: 'letter-1',
    sealTitle: 'Early Owl',
    date: 'Jan 12, 2027',
    subject: 'Early-Bird Registration & Hostel Allocation',
    sender: 'Symposium Secretariat',
    category: 'Schedule',
    body: 'Passes registered before February 1 receive guaranteed seating in all morning labs and priority accommodation inside the North Wing guest residences. Bring your valid college ID card to the Courtyard Gate upon arrival.',
  },
  {
    id: 'letter-2',
    sealTitle: 'Hackathon',
    date: 'Jan 28, 2027',
    subject: 'Triwizard Problem Statements Sealed Until Kickoff',
    sender: 'Arena Committee',
    category: 'Alert',
    body: 'Three hardware-and-software challenge tracks will be unsealed inside the Main Duelling Hall at 18:00 sharp on February 19. High-speed ethernet drops, power strips, and midnight refreshments are provided for every team table.',
  },
  {
    id: 'letter-3',
    sealTitle: 'Papers',
    date: 'Feb 04, 2027',
    subject: 'Abstract Deadline Extended by 48 Hours',
    sender: 'Grand Library Board',
    category: 'Notice',
    body: 'Due to strong submissions across distributed systems and applied cryptography, authors may submit updated PDF abstracts until February 10 at 23:59 IST. Shortlisted teams will be notified by courier owl email.',
  },
];

export const FACULTY_PORTRAITS: FacultyPortrait[] = [
  {
    id: 'portrait-1',
    name: 'Dr. Kavitha Subramanian',
    role: 'Symposium Chair',
    department: 'Department of Computer Science',
    house: 'ravenclaw',
    quote: 'Curiosity outlasts every framework.',
    initials: 'KS',
  },
  {
    id: 'portrait-2',
    name: 'Prof. Arvind Narayanan',
    role: 'Arena Marshal',
    department: 'Systems & Security Lab',
    house: 'slytherin',
    quote: 'Break it honestly, then rebuild it stronger.',
    initials: 'AN',
  },
  {
    id: 'portrait-3',
    name: 'Meera Sundaram',
    role: 'Student Convener',
    department: 'CRYPTERA 2027 Guild',
    house: 'gryffindor',
    quote: 'Two days of craft, friendly rivalry, and late-night breakthroughs.',
    initials: 'MS',
  },
];

export const ACADEMY_DESTINATIONS: AcademyDestination[] = [
  { id: 'great-hall', label: 'Great Hall', chamber: 'Opening & Keynote', xPercent: 50, yPercent: 20, summary: 'Main symposium welcome, dates, and highlights.' },
  { id: 'library', label: 'Library', chamber: 'Technical Events', xPercent: 22, yPercent: 42, summary: 'Papers, ciphers, and interface challenges.' },
  { id: 'arena', label: 'Duelling Arena', chamber: 'Competitions', xPercent: 78, yPercent: 44, summary: '24-hour hackathon, CTF, and live 1v1 duels.' },
  { id: 'lab', label: 'Potion Lab', chamber: 'Workshops', xPercent: 28, yPercent: 74, summary: 'Hands-on shaders, edge ML, and Rust labs.' },
  { id: 'oracle', label: 'Oracle Chamber', chamber: 'Sorting & Mirror', xPercent: 52, yPercent: 58, summary: 'Personalized recommendations & secret spells.' },
  { id: 'owl-tower', label: 'Owl Tower', chamber: 'Notices & Register', xPercent: 76, yPercent: 76, summary: 'Announcements, faculty portraits, and pass scroll.' },
];

export const SECTION_ORDER = ['great-hall', 'library', 'arena', 'lab', 'oracle', 'owl-tower', 'register'] as const;
export type SectionId = (typeof SECTION_ORDER)[number];
