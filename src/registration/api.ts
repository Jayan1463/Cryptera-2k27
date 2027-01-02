export const tracks = {
  tech: 'Technical Pass',
  nontech: 'Non-Technical Pass',
  general: 'All Rounder Pass',
  workshop: 'Workshops',
  online: 'Online Events',
  flagship: 'Flagship Events',
};
export type Track = keyof typeof tracks;
export type EntryPoint = { track: Track; event?: string };
export type Availability = 'open' | 'closed' | 'soon';
export interface Status {
  maintenance_mode: boolean;
  registrations_open: boolean;
  spot_booking_only: boolean;
  forms: Record<Track, Availability>;
  prices: Record<string, number>;
}
export interface EventOption {
  id: number;
  slug: string;
  title: string;
  is_open: number;
  fee: number;
  fee_type: 'per_person' | 'per_team';
  min_team_size: number;
  max_team_size: number;
  event_date: string;
  venue: string;
}
export interface Meta extends Pick<Status, 'forms' | 'prices'> {
  status: Pick<Status, 'maintenance_mode'>;
  active_qr: null | {
    id: number;
    version: number;
    image_url: string;
    owner_name: string;
    phone: string;
  };
  events: Record<
    'technical' | 'non_technical' | 'workshops' | 'online' | 'flagship',
    EventOption[]
  >;
}
export const blankProfile = {
  name: '',
  email: '',
  phone: '',
  college: '',
  department: '',
  year_of_study: '',
};
export type Profile = typeof blankProfile;
export type Participant = Profile & { cryptera_id: string };
export interface Order {
  order_code: string;
  pass_name?: string;
  event_title?: string;
  track: Track;
  expected_amount: number;
  payment_status: string;
  team_members?: Pick<Participant, 'name' | 'cryptera_id'>[];
}
export interface Confirmation {
  participant: Participant;
  registrations: Order[];
}

export async function request<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw Error(
      data?.error || 'Registration service unavailable. Please try again.',
    );
  return data;
}

export function optionsFor(track: Track, events: Meta['events']) {
  switch (track) {
    case 'general':
      return [...events.technical, ...events.non_technical];
    case 'tech':
      return events.technical;
    case 'nontech':
      return events.non_technical;
    case 'workshop':
      return events.workshops;
    default:
      return events[track];
  }
}

export function priceFor(
  track: Track,
  prices: Status['prices'],
  selected: EventOption[],
  teamSize: number,
) {
  if (track === 'flagship') {
    const event = selected[0];
    if (!event || !['per_team', 'per_person'].includes(event.fee_type))
      return 0;
    return event.fee * (event.fee_type === 'per_person' ? teamSize : 1);
  }
  return prices[track === 'workshop' ? 'workshop_' + selected.length : track];
}
export const money = (amount?: number) =>
  amount && Number.isSafeInteger(amount) && amount > 0
    ? '₹' + amount
    : 'Fee unavailable';
export function formLabel(value?: Availability) {
  return value === 'open'
    ? 'Register'
    : value === 'closed'
      ? 'Registrations closed'
      : value === 'soon'
        ? 'Opening soon'
        : 'Check availability';
}

export function profileOnly(profile: Profile): Profile {
  const { name, email, phone, college, department, year_of_study } = profile;
  return {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    college: college?.trim() || '',
    department: department?.trim() || '',
    year_of_study: year_of_study?.trim() || '',
  };
}
const key = 'cryptera_participant';
export function saveParticipant(person: Participant | null) {
  const value = person
    ? JSON.stringify({
        ...profileOnly(person),
        cryptera_id: person.cryptera_id,
      })
    : '';
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* Private browsing can restrict storage. */
  }
  try {
    document.cookie =
      key +
      '=' +
      encodeURIComponent(value) +
      '; Max-Age=' +
      (value ? 7776000 : 0) +
      '; Path=/; SameSite=Lax' +
      (location.protocol === 'https:' ? '; Secure' : '');
  } catch {
    /* The pass can still be downloaded. */
  }
}
export function loadParticipant(): Participant | null {
  for (const read of [
    () => localStorage.getItem(key),
    () =>
      decodeURIComponent(
        document.cookie
          .split('; ')
          .find((item) => item.startsWith(key + '='))
          ?.slice(key.length + 1) || '',
      ),
  ]) {
    try {
      const saved = JSON.parse(read() || 'null');
      if (typeof saved?.cryptera_id === 'string' && saved.cryptera_id)
        return { ...profileOnly(saved), cryptera_id: saved.cryptera_id };
    } catch {
      /* Ignore damaged or inaccessible entries. */
    }
  }
  return null;
}

export async function compressReceipt(source: File): Promise<File> {
  if (!['image/webp', 'image/png', 'image/jpeg'].includes(source.type))
    throw Error('Choose a JPEG, PNG or WebP receipt.');
  const image = await createImageBitmap(source).catch(() => {
    throw Error('Cannot read that image. Choose another receipt.');
  });
  try {
    let width = Math.min(image.width, 1080);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw Error('Image compression is unavailable.');
    for (let resize = 0; resize < 5; resize++) {
      canvas.width = width;
      canvas.height = Math.max(
        1,
        Math.round((image.height * width) / image.width),
      );
      context.fillStyle = 'white';
      context.fillRect(0, 0, width, canvas.height);
      context.drawImage(image, 0, 0, width, canvas.height);
      // Safari may return a PNG when asked to encode WebP.
      for (const quality of [0.82, 0.76, 0.7, 0.64, 0.58, 0.52, 0.46]) {
        let blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/webp', quality),
        );
        if (blob?.type !== 'image/webp')
          blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', quality),
          );
        if (blob && blob.size > 0 && blob.size <= 150 * 1024) {
          return new File(
            [blob],
            blob.type === 'image/webp' ? 'receipt.webp' : 'receipt.jpg',
            { type: blob.type },
          );
        }
      }
      width = Math.max(1, Math.floor(width * 0.8));
    }
  } finally {
    image.close();
  }
  throw Error('Receipt still exceeds 150 KiB. Choose a smaller image.');
}
