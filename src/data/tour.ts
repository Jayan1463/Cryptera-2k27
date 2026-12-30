// The navbar, scroll sequence and room controls all follow this order.
export const tour = [
  { id: 'great-hall', nav: 'Home', title: 'Great Hall', action: 'Explore events', landing: [1.04, 2.95] },
  { id: 'library', nav: 'Events', title: 'Enchanted Library', action: 'Browse all books', landing: [1.36, 1.86] },
  { id: 'pass', nav: 'Pass', title: 'Passes', action: 'Compare passes', landing: [1.45, 2.05] },
  { id: 'lab', nav: 'Workshop', title: 'Workshop', action: 'Workshop details', landing: [1.37, 2.04] },
  { id: 'owl-tower', nav: 'Team', title: 'Team', action: 'View office bearers', landing: [1.33, 1.86] },
  { id: 'sponsors', nav: 'Sponsors', title: 'Sponsors', action: 'View sponsors', landing: [1.32, 2.16] },
  { id: 'contact', nav: 'Contacts', title: 'Contacts', action: 'Contact the team', landing: [1.35, 2.1] },
  { id: 'developers', nav: 'Developers', title: 'Developers', action: 'Meet the developers', landing: [1.96, 2.04] },
  { id: 'register', nav: 'Register', title: 'Registration', action: 'View registration', landing: [1.35, 2.1] },
] as const;
export const SECTION_ORDER = tour.map(room => room.id);
export type TourId = typeof SECTION_ORDER[number];
