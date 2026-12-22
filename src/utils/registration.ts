export interface RegistrationInput {
  fullName: string;
  email: string;
  college: string;
  phone: string;
  yearOfStudy: string;
  selectedEventIds: string[];
  teamName?: string;
}

export interface RegistrationRecord extends RegistrationInput {
  passId: string;
  createdAt: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof RegistrationInput, string>>;
}

export const STORAGE_KEY_PASSES = 'cryptera_2027_passes_v1';
export const STORAGE_KEY_BOOKMARKS = 'cryptera_2027_bookmarks_v1';
export const STORAGE_KEY_ORB_SCORE = 'cryptera_2027_orb_score_v1';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_DIGITS_RE = /^\d{10,13}$/;

export function validateRegistration(input: RegistrationInput): ValidationResult {
  const errors: Partial<Record<keyof RegistrationInput, string>> = {};

  if (!input.fullName.trim() || input.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name (at least 2 characters).';
  }
  if (!input.email.trim() || !EMAIL_RE.test(input.email.trim())) {
    errors.email = 'Please enter a valid email address for your pass.';
  }
  if (!input.college.trim() || input.college.trim().length < 3) {
    errors.college = 'Please enter your college or institution name.';
  }
  const phoneDigits = input.phone.replace(/[\s\-+()]/g, '');
  if (!PHONE_DIGITS_RE.test(phoneDigits)) {
    errors.phone = 'Enter a valid 10 to 13 digit contact number.';
  }
  if (!input.yearOfStudy.trim()) {
    errors.yearOfStudy = 'Select your current year of study.';
  }
  if (!input.selectedEventIds || input.selectedEventIds.length === 0) {
    errors.selectedEventIds = 'Select at least one event or workshop to attend.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generatePassId(seed: string, timestamp = Date.now()): string {
  const clean = seed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X');
  const suffix = String(Math.abs(timestamp) % 100000).padStart(5, '0');
  return `CRY27-${clean}-${suffix}`;
}

export function serializePasses(passes: RegistrationRecord[]): string {
  return JSON.stringify(passes);
}

export function deserializePasses(raw: string | null): RegistrationRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RegistrationRecord =>
        item &&
        typeof item === 'object' &&
        typeof item.passId === 'string' &&
        typeof item.fullName === 'string' &&
        typeof item.email === 'string' &&
        Array.isArray(item.selectedEventIds),
    );
  } catch {
    return [];
  }
}

export function loadSavedPasses(): RegistrationRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    return deserializePasses(window.localStorage.getItem(STORAGE_KEY_PASSES));
  } catch {
    return [];
  }
}

export function savePasses(passes: RegistrationRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_PASSES, serializePasses(passes));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}
