import { Sigil, sigilId } from './Invitation';
import { useEffect, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2 } from 'lucide-react';
import { SYMPOSIUM_EVENTS } from '../data/symposiumData';
import {
  validateRegistration,
  type RegistrationInput,
  type RegistrationRecord,
} from '../utils/registration';
import { EnchantedButton } from './EnchantedButton';

interface RegistrationScrollProps {
  selectedEventIds: string[];
  onToggleEvent: (eventId: string) => void;
  savedPasses: RegistrationRecord[];
  onRegisterSuccess: (record: RegistrationRecord) => void;
  onValidationError: (message: string) => void;
  onDeletePass: (passId: string) => void;
}

export function RegistrationScroll({
  selectedEventIds,
  onToggleEvent,
  savedPasses,
  onRegisterSuccess,
  onValidationError,
  onDeletePass,
}: RegistrationScrollProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [college, setCollege] = useState('');
  const [phone, setPhone] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('3rd Year');
  const [teamName, setTeamName] = useState('');
  const [activeField, setActiveField] = useState<string>('fullName');
  const [errors, setErrors] = useState<
    Partial<Record<keyof RegistrationInput, string>>
  >({});
  const [latestSealedPass, setLatestSealedPass] =
    useState<RegistrationRecord | null>(null);

  const [enabled, enable] = useState<boolean | null>(null);
  const [attempt, retry] = useState(0);
  const [offline, setOffline] = useState(false);
  const [busy, pending] = useState(false);
  const [consent, agree] = useState(false);
  const [failure, fail] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setOffline(false);
    fetch('/api/registration', {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
    })
      .then((r) => {
        if (!r.ok) throw Error('Registration unavailable');
        return r.json();
      })
      .then((data) => enable(data.enabled === true))
      .catch(() => {
        if (!controller.signal.aborted) setOffline(true);
      });
    return () => controller.abort();
  }, [attempt]);
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!enabled || busy || !consent) return;
    fail('');
    const payload: RegistrationInput = {
      fullName,
      email,
      college,
      phone,
      yearOfStudy,
      teamName: teamName.trim() || undefined,
      selectedEventIds,
    };

    const validation = validateRegistration(payload);
    if (!validation.valid) {
      setErrors(validation.errors);
      const firstMsg =
        Object.values(validation.errors)[0] ??
        'Please review the highlighted fields.';
      onValidationError(firstMsg);
      const invalid = {
        fullName: 'fullname',
        email: 'email',
        college: 'college',
        phone: 'phone',
        yearOfStudy: 'year',
        selectedEventIds: 'events',
        teamName: 'team',
      };
      const first = Object.keys(
        validation.errors,
      )[0] as keyof RegistrationInput;
      document
        .querySelector<HTMLInputElement>(
          first === 'selectedEventIds'
            ? '#register input[type=checkbox]'
            : '#reg-' + invalid[first],
        )
        ?.focus();
      return;
    }

    setErrors({});
    pending(true);
    try {
      const response = await fetch('/api/registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, consent }),
        signal: AbortSignal.timeout(15000),
      });
      if (response.status !== 201)
        throw Error(
          response.status === 409
            ? 'This email already has a registration.'
            : response.status === 429
              ? 'Too many requests. Try again in a minute.'
              : 'Registration could not be confirmed. Please check your details.',
        );
      const result = await response.json();
      if (!result.passId || !result.createdAt)
        throw Error('Missing registration receipt.');
      const record = {
        ...payload,
        passId: result.passId,
        createdAt: result.createdAt,
      };
      setLatestSealedPass(record);
      onRegisterSuccess(record);
      agree(false);
    } catch (error) {
      const msg =
        error instanceof Error && error.constructor === Error
          ? error.message
          : 'No confirmation received. Check your connection before retrying.';
      fail(msg);
      onValidationError(msg);
      return;
    } finally {
      pending(false);
    }
    setFullName('');
    setEmail('');
    setCollege('');
    setPhone('');
    setTeamName('');
  };

  const quillYOffset: Record<string, number> = {
    fullName: 0,
    email: 0,
    college: 84,
    phone: 84,
    year: 168,
    events: 255,
  };

  return (
    <section
      id="register"
      aria-labelledby="register-heading"
      className="relative border-t border-[#D4A853]/20 bg-[#0A0C12] py-24 sm:py-28"
    >
      <div className="mx-auto max-w-5xl px-6">
        {/* Unrolled Parchment Form */}
        <motion.div
          initial={{ opacity: 0.92, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="parchment-surface relative overflow-hidden rounded-sm border-2 border-[#7C5A30]/80 p-7 sm:p-11"
        >
          <div className="registration-title mb-8">
            <img
              src="/cryptera.webp"
              width="104"
              height="104"
              alt="CRYPTERA 2K27"
            />
            <p className="text-xs font-medium tracking-[0.22em] text-[#D4A853]">
              CHAPTER VI · THE INVITATION CHAMBER
            </p>
            <h2
              id="register-heading"
              className="font-display text-balance mt-2 text-3xl font-semibold text-[#F6ECDA] sm:text-4xl"
            >
              Symposium Registration
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#CFC3AE]">
              {offline ? (
                <>
                  Registration service unavailable.{' '}
                  <button
                    className="underline"
                    onClick={() => retry((n) => n + 1)}
                  >
                    Retry connection
                  </button>
                </>
              ) : enabled === null ? (
                'Checking registration availability…'
              ) : enabled ? (
                'One submission per email. Choose all your events before submitting.'
              ) : (
                'Registration is closed. You can prepare your details here. Nothing is submitted until intake opens.'
              )}
            </p>
          </div>

          <div className="relative">
            {/* Animated floating quill tracking active field */}
            <motion.div
              aria-hidden="true"
              animate={{
                y: quillYOffset[activeField] ?? 0,
                rotate: [16, 12, 16],
              }}
              transition={{
                y: { type: 'spring', stiffness: 180, damping: 20 },
                rotate: { duration: 2.2, repeat: 1, ease: 'easeInOut' },
              }}
              className="ledger-quill pointer-events-none absolute hidden md:block"
            >
              <img src="/quill.webp" alt="" width="112" height="168" />
            </motion.div>

            <fieldset disabled={busy}>
              <form
                onSubmit={handleSubmit}
                noValidate
                className="space-y-6 md:pr-12"
              >
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-fullname"
                      className="block text-xs font-semibold text-[#3C2917]"
                    >
                      Full Name *
                    </label>
                    <input
                      id="reg-fullname"
                      autoComplete="name"
                      type="text"
                      required
                      value={fullName}
                      onFocus={() => setActiveField('fullName')}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (errors.fullName)
                          setErrors((prev) => ({
                            ...prev,
                            fullName: undefined,
                          }));
                      }}
                      placeholder="Aarav Krishnan"
                      className="mt-1.5 w-full rounded-sm border border-[#8C6A3D]/55 bg-[#FBF5E8] px-3.5 py-2.5 text-sm text-[#24170C] placeholder:text-[#695334] focus:border-[#7B202C] focus:outline-none focus:ring-2 focus:ring-[#7B202C]/25"
                    />
                    {errors.fullName && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-[#8B2635]"
                      >
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-xs font-semibold text-[#3C2917]"
                    >
                      College Email *
                    </label>
                    <input
                      id="reg-email"
                      autoComplete="email"
                      type="email"
                      required
                      value={email}
                      onFocus={() => setActiveField('email')}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errors.email)
                          setErrors((prev) => ({ ...prev, email: undefined }));
                      }}
                      placeholder="aarav@college.edu"
                      className="mt-1.5 w-full rounded-sm border border-[#8C6A3D]/55 bg-[#FBF5E8] px-3.5 py-2.5 text-sm text-[#24170C] placeholder:text-[#695334] focus:border-[#7B202C] focus:outline-none focus:ring-2 focus:ring-[#7B202C]/25"
                    />
                    {errors.email && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-[#8B2635]"
                      >
                        {errors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-college"
                      className="block text-xs font-semibold text-[#3C2917]"
                    >
                      College / Institution *
                    </label>
                    <input
                      id="reg-college"
                      type="text"
                      required
                      value={college}
                      onFocus={() => setActiveField('college')}
                      onChange={(e) => {
                        setCollege(e.target.value);
                        if (errors.college)
                          setErrors((prev) => ({
                            ...prev,
                            college: undefined,
                          }));
                      }}
                      placeholder="Your institution"
                      className="mt-1.5 w-full rounded-sm border border-[#8C6A3D]/55 bg-[#FBF5E8] px-3.5 py-2.5 text-sm text-[#24170C] placeholder:text-[#695334] focus:border-[#7B202C] focus:outline-none focus:ring-2 focus:ring-[#7B202C]/25"
                    />
                    {errors.college && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-[#8B2635]"
                      >
                        {errors.college}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-phone"
                      className="block text-xs font-semibold text-[#3C2917]"
                    >
                      Contact Number *
                    </label>
                    <input
                      id="reg-phone"
                      autoComplete="tel"
                      type="tel"
                      required
                      value={phone}
                      onFocus={() => setActiveField('phone')}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (errors.phone)
                          setErrors((prev) => ({ ...prev, phone: undefined }));
                      }}
                      placeholder="9876543210"
                      className="mt-1.5 w-full rounded-sm border border-[#8C6A3D]/55 bg-[#FBF5E8] px-3.5 py-2.5 text-sm text-[#24170C] placeholder:text-[#695334] focus:border-[#7B202C] focus:outline-none focus:ring-2 focus:ring-[#7B202C]/25"
                    />
                    {errors.phone && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-[#8B2635]"
                      >
                        {errors.phone}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-year"
                      className="block text-xs font-semibold text-[#3C2917]"
                    >
                      Year of Study *
                    </label>
                    <select
                      id="reg-year"
                      onFocus={() => setActiveField('year')}
                      value={yearOfStudy}
                      onChange={(e) => setYearOfStudy(e.target.value)}
                      className="mt-1.5 w-full rounded-sm border border-[#8C6A3D]/55 bg-[#FBF5E8] px-3.5 py-2.5 text-sm text-[#24170C] focus:border-[#7B202C] focus:outline-none focus:ring-2 focus:ring-[#7B202C]/25"
                    >
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                      <option value="Postgraduate">Postgraduate</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-team"
                      className="block text-xs font-semibold text-[#3C2917]"
                    >
                      Team Name (Optional)
                    </label>
                    <input
                      id="reg-team"
                      onFocus={() => setActiveField('year')}
                      type="text"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="Order of Null"
                      className="mt-1.5 w-full rounded-sm border border-[#8C6A3D]/55 bg-[#FBF5E8] px-3.5 py-2.5 text-sm text-[#24170C] placeholder:text-[#695334] focus:border-[#7B202C] focus:outline-none focus:ring-2 focus:ring-[#7B202C]/25"
                    />
                  </div>
                </div>

                <fieldset onFocus={() => setActiveField('events')}>
                  <legend className="text-xs font-semibold text-[#3C2917]">
                    Select Events &amp; Workshops * ({selectedEventIds.length}{' '}
                    selected)
                  </legend>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {SYMPOSIUM_EVENTS.map((ev) => {
                      const checked = selectedEventIds.includes(ev.id);
                      return (
                        <label
                          key={ev.id}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-sm border p-3 text-xs transition-colors ${
                            checked
                              ? 'border-[#8B2635] bg-[#FFF8EB] text-[#22150B]'
                              : 'border-[#8C6A3D]/35 bg-[#F2E5CB]/70 text-[#453220] hover:border-[#8C6A3D]/70'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              onToggleEvent(ev.id);
                              if (errors.selectedEventIds) {
                                setErrors((prev) => ({
                                  ...prev,
                                  selectedEventIds: undefined,
                                }));
                              }
                            }}
                            className="mt-0.5 accent-[#8B2635]"
                          />
                          <span className="min-w-0">
                            <span className="block font-semibold">
                              {ev.title}
                            </span>
                            <span className="block text-[11px] text-[#6A5031]">
                              {ev.date} · {ev.prizePool}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {errors.selectedEventIds && (
                    <p
                      role="alert"
                      className="mt-2 text-xs font-medium text-[#8B2635]"
                    >
                      {errors.selectedEventIds}
                    </p>
                  )}
                </fieldset>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#8C6A3D]/30 pt-6">
                  <p className="text-xs text-[#5E4527]">
                    <label>
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => agree(e.target.checked)}
                      />{' '}
                      I agree to CIT storing my details to administer this
                      symposium.
                    </label>
                  </p>
                  <EnchantedButton
                    variant="brass"
                    size="lg"
                    type="submit"
                    disabled={!enabled || busy || !consent}
                  >
                    {!enabled
                      ? enabled === null
                        ? 'Unavailable'
                        : 'Registration closed'
                      : busy
                        ? 'Submitting…'
                        : 'Submit registration'}
                  </EnchantedButton>
                </div>
              </form>
            </fieldset>
          </div>
          {failure && (
            <p role="alert" className="text-red-950">
              {failure}
            </p>
          )}
          {/* Animated Crimson Wax Seal Confirmation Banner */}
          <AnimatePresence>
            {latestSealedPass && (
              <motion.div
                id="receipt"
                role="status"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-8 break-words flex flex-col items-start justify-between gap-4 rounded-sm border border-[#8B2635]/50 bg-[#FBF2E1] p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <motion.div
                    initial={{ scale: 2.2, rotate: -18, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#8B2635] text-[#FFEED2] shadow-[0_6px_18px_rgba(139,38,53,0.45)]"
                  >
                    <Sigil />
                  </motion.div>
                  <div>
                    <p className="font-display text-base font-semibold text-[#24160C]">
                      Registration recorded for {latestSealedPass.fullName}
                    </p>
                    <p className="mt-0.5 break-all font-mono text-xs text-[#7A202E]">
                      Receipt {latestSealedPass.passId}
                      <a
                        className="block underline"
                        download="Cryptera-receipt.txt"
                        href={
                          'data:text/plain;charset=utf-8,' +
                          encodeURIComponent(
                            [
                              'CRYPTERA 2K27',
                              latestSealedPass.passId,
                              latestSealedPass.createdAt,
                              'Sigil ' + sigilId,
                              latestSealedPass.fullName,
                              ...SYMPOSIUM_EVENTS.filter((e) =>
                                latestSealedPass.selectedEventIds.includes(
                                  e.id,
                                ),
                              ).map((e) => e.title),
                            ].join('\n'),
                          )
                        }
                      >
                        Download receipt
                      </a>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLatestSealedPass(null)}
                  className="text-xs font-medium text-[#6B4E2A] underline hover:text-[#2B1C0E] cursor-pointer"
                >
                  Dismiss
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Persisted Legacy previews on this device list */}
        <div
          hidden={!savedPasses.length}
          className="mt-10 rounded-sm border border-[#D4A853]/25 bg-[#12151E] p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-display text-lg font-semibold text-[#F4E9D4]">
              Legacy previews on this device ({savedPasses.length})
            </h3>
          </div>

          {savedPasses.length === 0 ? (
            <p className="mt-3 text-sm text-[#A99C87]">No local previews.</p>
          ) : (
            <ul className="mt-4 divide-y divide-[#D4A853]/15">
              {savedPasses.map((pass) => (
                <li
                  key={pass.passId}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[#F3E8D4]">
                      {pass.fullName}{' '}
                      <span className="font-mono text-xs font-normal text-[#DFB86B]">
                        {pass.passId}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#B5A791]">
                      {pass.email} · {pass.college} ·{' '}
                      {pass.selectedEventIds.length} event(s)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePass(pass.passId)}
                    aria-label={`Remove pass ${pass.passId}`}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-[#D4A853]/25 px-3 py-1.5 text-xs text-[#D6C5A7] hover:border-[#C94B5A] hover:text-[#F09BA4] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
