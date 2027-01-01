import guide from './events.json' with { type: 'json' };
import type { SymposiumEvent, HouseId } from './symposiumData';

export const eventDates = 'January 29–30, 2027';
export const opening = '2027-01-29T08:15:00+05:30';
export const pending = 'To be announced';
export const soon = 'Registration Opening Soon';
export const registration = { enabled: false, url: '' };
export const volumes = [
  'Technical',
  'Non-Technical',
  'Online',
  'Flagship',
] as const;
export type Volume = (typeof volumes)[number];
export const categories = [
  'Technical',
  'Non-Technical',
  'Flagship',
  'Online',
] as const;

const portraitFiles: Record<string, string> = {
  'Meghna J': 'IMG-20260630-WA0007(1) - Meghna J.jpg',
  'Suhashini S': 'suhasini.jpg',
  'Akshaya A': '20260131111315380 - AKSHAYA A.jpg',
  'MadhanKumar R': 'madan kumar r.jpeg',
  'Sudharsan R': 'IMG_4976.PNG',
  'Sri Shankar N': 'IMG_2887_-_SRI_SHANKAR_N.jpg',
  'Mrithyunjayan M':
    'f54b7719-da5d-46e6-ad96-4e4d25143d03 - MRITHYUNJAYAN M.jpeg',
  'Anujaya S': '1000103402 - ANUJAYA S.webp',
  'Adhikesavan K': 'adhikesavan.jpeg',
  'Nirmal Joshwin E':
    'EE4E8251-2257-4540-9AC7-73D8BBD36489 - Poojith Pranaav S.png',
  'Nandhana R L': 'Nandhana_Photo - NANDHANA R L.jpeg',
  'R. S. Ramkishor': 'IMG_20250817_081038 - RAMKISHOR R S.jpg',
  'Rohith Surya E':
    'Rohith Surya - Photo1 2024 (659 Kb) - Rohith Surya E_HzfHAJFbN.JPG',
  'Gokul K': 'IMG-20261226-WA0050 - GOKUL K.jpg',
  'Sasipriya S': 'photo - SASIPRIYA S.jpeg',
  'Kowshik A': 'IMG-20241116-WA0038 - KOWSHIK A.jpg',
  'Shree hari V': 'Shree hari.jpeg',
  'Krithick Rajan S': 'Krithick Rajan Photo - KRITHICK RAJAN S_KnORNfu8O.png',
  'Gowrish C': 'IMG_20240926_195632_098 - GOWRISH C.jpg',
  'Subha Shree D': 'IMG_20251119_185343_762 - SUBHA SHREE D.webp',
  'Kanishkkan V': 'Kanishkan.jpeg',
  'Kishorkumar V': 'kishorekumar.jpeg',
  'Poojith Pranaav S': 'POOJITH PRANAAV S.jpeg',
  'Shri Varsha P': 'SHRI VARSHA P.jpg',
  'Sowmiya S': 'SOWMIYA S.jpg',
  'Pradeepa S': 'images/Pradeepa S.jpeg',
  'Liayavarshine R': 'images/LIAYAVARSHINE R.jpeg',
  'Sudharshini S': 'images/SUDHARSHINI S.jpeg',
  'Shanjithvel G': 'images/SHANJITHVEL G.jpeg',
  'Vishnu M': 'images/Vishnu M.jpeg',
  'Pragadeeshwaran P': 'images/PRAGADEESHWARAN P.jpeg',
  'Ragavi Pandiaraj': 'images/RAGAVI P.jpeg',
  'Bernice Jenisha K': 'images/BERNICE JENISHA K.jpeg',
  'Darshana Baskar': 'images/DARSHANA BASKAR.jpeg',
  'Sanjay R': 'images/Sanjay R.jpeg',
  'Subharanjani D': 'images/SUBHARANJANI D.jpeg',
  'Rohith Raghav S': 'images/ROHITHRAGHAV S.jpeg',
  'Mukeshwar P': 'images/MUKESHWAR P.jpeg',
  'Hanish Muthukumar': 'images/HANISH MUTHUKUMAR.jpeg',
  'Ganyashree V': 'images/GANYASHREE V.jpeg',
  'Harikeshav Balan': 'images/HARIKESHAV B.jpeg',
  'Yeswanth S': 'Yeswanth_w0L3FifO6.jpeg',
  'Giri J': 'Giri J.jpeg',
};

function profile(name = '') {
  return {
    name,
    image: portraitFiles[name]
      ? 'https://ik.imagekit.io/Cryptera/Cryptera/' +
        encodeURI(portraitFiles[name])
      : '',
    role: '',
    designation: '',
    department: '',
    phone: '',
    linkedin: '',
  };
}
export type Profile = ReturnType<typeof profile>;
function bearer(
  designation: string,
  name: string,
  phone: string,
  linkedin = '',
): Profile {
  return {
    ...profile(name),
    department: 'Computer Science and Engineering',
    designation,
    phone,
    linkedin,
  };
}

const sanjay = bearer(
  'Treasurer',
  'Sanjay R',
  '7604954572',
  'https://www.linkedin.com/in/sanjay-ranganathan-6a016a326/',
);

export const officeBearers = [
  bearer(
    'President',
    'Mukeshwar P',
    '6382937023',
    'https://www.linkedin.com/in/mukeshwar-pachiyappan-26497631a',
  ),
  bearer(
    'Vice President',
    'Giri J',
    '7305149480',
    'https://www.linkedin.com/in/giri-j-58a221417',
  ),
  bearer(
    'Secretary',
    'Shanjithvel G',
    '9361676033',
    'https://www.linkedin.com/in/shanjithvel-gavaskar-368908325',
  ),
  bearer(
    'Joint Secretary',
    'Kishorkumar V',
    '7010098639',
    'https://www.linkedin.com/in/kishorkumar-v-418723326/',
  ),
  bearer(
    'Joint Secretary',
    'Liayavarshine R',
    '8667363863',
    'https://www.linkedin.com/in/liayavarshine',
  ),
  bearer(
    'Technical Head',
    'Adhikesavan K',
    '7358505576',
    'https://www.linkedin.com/in/adhikesavan-k/',
  ),
  bearer(
    'Technical Head',
    'Sudharshini S',
    '9786980253',
    'https://www.linkedin.com/in/sudharshini-s-317319332/',
  ),
  bearer(
    'Technical Head',
    'Bernice Jenisha K',
    '9629424199',
    'https://www.linkedin.com/in/bernice-jenisha-45735635b',
  ),
  bearer('Technical Head', 'Rohith Surya E', '9384476745'),
  bearer(
    'Joint Technical Head',
    'Subharanjani D',
    '9843820735',
    'https://www.linkedin.com/in/subharanjani-d-931baa33a',
  ),
  bearer(
    'Joint Technical Head',
    'MadhanKumar R',
    '8667754430',
    'https://www.linkedin.com/in/madhankumar-rajappa',
  ),
  bearer(
    'Non Technical Head',
    'Kanishkkan V',
    '9342059594',
    'https://www.linkedin.com/in/kanishkkan-v-502a5a35b/',
  ),
  bearer(
    'Non Technical Head',
    'Sasipriya S',
    '9363743193',
    'https://www.linkedin.com/in/sasipriya-saminathan07/',
  ),
  bearer(
    'Non Technical Head',
    'Gowrish C',
    '8883695226',
    'https://www.linkedin.com/in/gowrish-c-a71959445',
  ),
  bearer(
    'Non Technical Head',
    'Nandhana R L',
    '9789931435',
    'https://www.linkedin.com/in/nandhana-rl',
  ),
  bearer(
    'Non Technical Head',
    'Pragadeeshwaran P',
    '7538873217',
    'https://www.linkedin.com/in/pragadeeshwaran-p-8b90b8373',
  ),
  bearer(
    'Design Head',
    'Sudharsan R',
    '9677551320',
    'https://www.linkedin.com/in/sudharsan-r-32554a33b',
  ),
  bearer(
    'Design Head',
    'Yeswanth S',
    '6381537742',
    'https://www.linkedin.com/in/yeswanths05/',
  ),
  bearer(
    'Design Head',
    'Nirmal Joshwin E',
    '7010602982',
    'https://www.linkedin.com/in/nirmaljoshwin',
  ),
  bearer(
    'Design Head',
    'Poojith Pranaav S',
    '6364363839',
    'https://www.linkedin.com/in/poojith-pranaav-784592338',
  ),
  bearer(
    'PR Head',
    'Hanish Muthukumar',
    '9952743820',
    'https://www.linkedin.com/in/hanish-muthukumar-879573358',
  ),
  bearer(
    'PR Head',
    'Kowshik A',
    '6382696454',
    'https://www.linkedin.com/in/kowshik-a-42a9273a5',
  ),
  bearer(
    'PR Head',
    'Gokul K',
    '7397545179',
    'https://www.linkedin.com/in/gokul-k-7791213a6',
  ),
  bearer(
    'PR Head',
    'R. S. Ramkishor',
    '9342371837',
    'https://www.linkedin.com/in/ramkishor-r-s-b6477139a',
  ),
  bearer(
    'PR Head',
    'Harikeshav Balan',
    '9788314585',
    'https://www.linkedin.com/in/harikeshav-balan-12bb80320',
  ),
  sanjay,
  bearer(
    'Treasurer',
    'Pradeepa S',
    '9789350075',
    'https://www.linkedin.com/in/pradeepa-shanmugaraj-b86510373',
  ),
  bearer(
    'Event Coordinators',
    'Rohith Raghav S',
    '9443426267',
    'https://www.linkedin.com/in/rohithraghav-s',
  ),
  bearer(
    'Event Coordinators',
    'Shree hari V',
    '9500202490',
    'https://www.linkedin.com/in/shreehari-v-8022a0367/',
  ),
  bearer(
    'Event Coordinators',
    'Sowmiya S',
    '9344919048',
    'https://www.linkedin.com/in/sowmiya-selvam-5935a6326',
  ),
  bearer(
    'Event Coordinators',
    'Subha Shree D',
    '9597484871',
    'https://www.linkedin.com/in/subhashree89',
  ),
  bearer(
    'Event Coordinators',
    'Vishnu M',
    '6369750957',
    'https://www.linkedin.com/in/vishnu585',
  ),
  bearer(
    'Event Coordinators',
    'Krithick Rajan S',
    '9360597885',
    'https://www.linkedin.com/in/krithick-rajan',
  ),
  bearer(
    'Decoration Head',
    'Anujaya S',
    '9442580840',
    'https://www.linkedin.com/in/anujaya-s-424b6539a',
  ),
  bearer(
    'Decoration Head',
    'Ragavi Pandiaraj',
    '9363593455',
    'https://www.linkedin.com/in/ragavi-pandiaraj-199a48333',
  ),
  bearer(
    'Decoration Head',
    'Akshaya A',
    '9042125012',
    'https://www.linkedin.com/in/akshaya-a-085030344',
  ),
  bearer(
    'Decoration Head',
    'Suhashini S',
    '6379106425',
    'https://www.linkedin.com/in/suhashini-s-942582429',
  ),
  bearer(
    'Promotion Head',
    'Ganyashree V',
    '9342817530',
    'https://www.linkedin.com/in/ganyashree-v-b1b904333/',
  ),
  bearer(
    'Promotion Head',
    'Darshana Baskar',
    '9566263878',
    'https://www.linkedin.com/in/darshana-baskar-91b435371/',
  ),
  bearer(
    'Promotion Head',
    'Shri Varsha P',
    '9945739512',
    'https://www.linkedin.com/in/shri-varsha-p-005aba372',
  ),
  bearer(
    'Promotion Head',
    'Meghna J',
    '8925153138',
    'https://www.linkedin.com/in/meghna-jagadeesan-181249334',
  ),
];

export const heads = officeBearers.filter((p) =>
  ['President', 'Vice President', 'Secretary', 'Joint Secretary'].includes(
    p.designation,
  ),
);
export const developers: Profile[] = [
  {
    ...profile('Sri Shankar N'),
    role: 'Website Developer',
    phone: '9003301456',
    linkedin: 'https://www.linkedin.com/in/sri-shankar-n-43966931b',
  },
  {
    ...profile('Mrithyunjayan M'),
    role: 'Website Developer',
    phone: '9865177966',
    linkedin: 'https://www.linkedin.com/in/mrithyunjayanm/',
  },
  { ...sanjay, designation: 'Developer', role: 'Website Developer' },
];
// Keyed by coordinator ID (defaults to event ID). Add IDs here for shared or additional coordinators.
export const coordinators: Record<string, Partial<Profile>> = {};
export const announcements: {
  title: string;
  description: string;
  date: string;
  link?: string;
  important?: boolean;
}[] = [];
export const sponsors: {
  name: string;
  category: string;
  logo: string;
  url?: string;
}[] = [];

const price = 'XXX';
export const passes = [
  { name: 'Technical Pass', price, groups: ['Technical'], url: '' },
  { name: 'Non-Technical Pass', price, groups: ['Non-Technical'], url: '' },
  {
    name: 'All Rounder Pass',
    price,
    groups: ['Technical', 'Non-Technical'],
    url: '',
  },
]; // Append 'Online' to the relevant groups only once confirmed.

const defaults = {
  fee: price,
  prizes: [price, price, price],
  available: false,
  url: '',
  coordinatorIds: [] as string[],
};
type EventSchedule = {
  day: number;
  round?: string;
  start: string;
  end: string;
};
// Override per guide ID, e.g. chess: { coordinatorIds: ['chess','second'], available:true, url:'...' }
export const overrides: Record<string, Partial<typeof defaults>> = {};
export const events = guide.map((e) => ({
  ...e,
  ...defaults,
  coordinatorIds: [e.id],
  schedule: e.schedule as EventSchedule[],
  ...overrides[e.id],
}));
export type GuideEvent = (typeof events)[number];
export const group = (category: string) =>
  events.filter((e) => e.category === category);
export const staff = (e: GuideEvent) =>
  e.coordinatorIds.map((id) => ({ ...profile(), ...coordinators[id] }));

export const dayTitle = (day: number) =>
  day ? `Day ${day} (${28 + day}/01/2027)` : 'Schedule to Be Announced';
export const slotTime = (slot: EventSchedule) =>
  [slot.round, slot.start + ' – ' + slot.end].filter(Boolean).join(' · ');

function minutes(time: string) {
  const [hours, mins] = time.split(/[: ]/).map(Number);
  return ((hours % 12) + (time.endsWith('PM') ? 12 : 0)) * 60 + mins;
}

export const programmeDays = [1, 2, 0].map((day) => ({
  day,
  entries: events
    .flatMap((event) => {
      const slots: (EventSchedule | null)[] = event.schedule.length
        ? event.schedule
        : [null];
      return slots
        .filter((slot) => (slot?.day ?? 0) === day)
        .map((slot) => ({
          event,
          slot,
          key: event.id + (slot?.round ?? ''),
          title: event.name + (slot?.round ? ' — ' + slot.round : ''),
        }));
    })
    .sort(
      (a, b) =>
        minutes(a.slot?.start ?? '0:00') - minutes(b.slot?.start ?? '0:00'),
    ),
}));

// Adapt the guide for the existing castle shelves, search, bookmarks and sorting quiz.
export const catalogue: SymposiumEvent[] = events.map((e, index) => {
  const tags = /ctf|debug|imposter/.test(e.id)
    ? ['security']
    : /reverse|royale|chaos|cryptera-coding-contest/.test(e.id)
      ? ['algorithms']
      : /design|artistic|prompt/.test(e.id)
        ? ['design']
        : ['systems'];
  const house: HouseId = tags.includes('security')
    ? 'slytherin'
    : tags.includes('algorithms')
      ? 'ravenclaw'
      : tags.includes('design')
        ? 'hufflepuff'
        : 'gryffindor';
  return {
    id: e.id,
    title: e.name,
    code: String(index + 1).padStart(2, '0'),
    subtitle: e.subtitle,
    house,
    tags,
    category: e.category === 'Technical' ? 'technical' : 'competition',
    venue: e.venue,
    date:
      [...new Set(e.schedule.map((slot) => dayTitle(slot.day)))].join(', ') ||
      'TBA',
    time: e.schedule.map(slotTime).join(' / ') || 'TBA',
    teamSize: e.participation,
    prizePool: '₹' + e.prizes[0],
    difficulty: 'Apprentice',
    description: e.summary,
    highlights: e.judging,
    rules: e.rounds.map((r) => r.details),
    accentColor: '#d4a853',
    bookTone: '#451522',
    mascotTip: e.reg_tip,
  };
});
export const headsInGallery = heads
  .filter((p) => p.designation !== 'Joint Secretary')
  .map((p, i) => ({
    ...p,
    id: 'portrait-' + i,
    name: p.name || pending,
    role: p.designation,
    department: p.department || pending,
    quote: p.designation || pending,
    initials: p.name
      ? p.name
          .split(' ')
          .map((n) => n[0])
          .join('')
      : '✦',
    house: (['ravenclaw', 'slytherin', 'gryffindor'] as const)[i],
  }));
