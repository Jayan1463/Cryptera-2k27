# Cryptera 2K27 Registration API Guide

This guide describes the public registration API and the fields currently implemented by the Hono Worker. Apply migrations `0005` and `0006` to the target D1 database before using registration endpoints. Requests are same-origin; do not set `Content-Type` manually for `FormData`.

## Do-not-touch rules

- Do not edit `backend/`, `src/portal/`, or the `/admin` and `/su` route branches in `src/main.tsx`.
- Do not change the `/api` proxy in `vite.config.ts` (local Worker port `8787`).
- Never add `/admin` or `/su` links to the public site.
- Keep public registration UI changes in public frontend files only.

## Endpoint reference

Unless noted, errors use `{ "error": "message" }`. Public routes do not require login.

### `GET /api/status`

Cached publicly for 15 seconds.

```json
{
  "registrations_open": false,
  "maintenance_mode": false,
  "spot_booking_only": false,
  "global_payment_verify_locked": false,
  "global_checkin_locked": false,
  "forms": {
    "tech": "soon",
    "nontech": "soon",
    "general": "soon",
    "workshop": "soon",
    "online": "soon",
    "flagship": "soon"
  },
  "prices": {
    "tech": 249,
    "nontech": 149,
    "general": 279,
    "workshop_1": 150,
    "workshop_2": 250,
    "workshop_3": 350,
    "workshop_4": 450,
    "online": 99
  }
}
```

Prices are numbers in the public response. SU settings updates take positive integer **strings** for price values.

### `GET /api/registrations/meta`

Cached publicly for 20 seconds. Returns the same `status`, `forms`, and `prices` data, plus:

```json
{
  "active_qr": {
    "id": 1,
    "owner_name": "Account holder",
    "phone": "0000000000",
    "label": "Payments",
    "image_url": "https://...",
    "version": 1,
    "updated_at": "..."
  },
  "events": {
    "technical": [],
    "non_technical": [],
    "workshops": [],
    "online": [],
    "flagship": []
  }
}
```

Each event has `id`, `title`, `slug`, `fee`, `fee_type`, `min_team_size`, `max_team_size`, `capacity`, `is_open`, `event_date`, and `venue`. The endpoint includes every non-archived event in those groups, including closed events; use `is_open` to disable a closed event.

**Active QR:** Always render `active_qr.image_url`, `active_qr.owner_name`, and `active_qr.phone` from this response. Never hardcode a QR image or account details. If `active_qr` is `null`, show that payment is unavailable and do not submit.

### `POST /api/participants/lookup`

JSON body:

```json
{ "email": "person@example.com", "phone": "+91 98765 43210" }
```

Email is trimmed/lowercased; phone is reduced to digits and its last ten digits are used when available. Both must match the same participant or the response is `404`.

Success response:

```json
{
  "participant": {
    "cryptera_id": "CRY27-000123",
    "name": "Student Name",
    "email": "person@example.com",
    "phone": "9876543210",
    "college": "College",
    "department": "Department",
    "year_of_study": "2nd Year"
  },
  "registrations": [
    {
      "order_code": "ORD-000123",
      "track": "flagship",
      "pass_name": "Chess",
      "expected_amount": 100,
      "payment_status": "pending",
      "created_at": "..."
    }
  ]
}
```

Registrations are joined through `registration_members`, so this includes team events registered by another team member.

### `POST /api/registrations/pass`

Send `multipart/form-data`. Fields:

| Field | Value |
|---|---|
| `track` | `tech`, `nontech`, or `general` |
| `name`, `email`, `phone`, `college`, `department`, `year_of_study` | Required strings |
| `selected_events` | JSON array of at least one event title, e.g. `["Prompt Engineering"]` |
| `txn_id` | Required; at least 6 characters after normalization |
| `receipt` | Required WebP, PNG, or JPEG image, maximum 150 KiB |
| `heard_from` | Optional JSON array of strings |
| `referral_code` | Optional string |

Success (`201`):

```json
{
  "ok": true,
  "cryptera_id": "CRY27-000123",
  "is_new_participant": true,
  "order_code": "ORD-000123",
  "track": "tech",
  "pass_name": "Technical Pass",
  "expected_amount": 249,
  "payment_status": "pending"
}
```

`expected_amount` comes from the server’s `price_tech`, `price_nontech`, or `price_general` setting—not a client-supplied amount.

### `POST /api/registrations/workshop`

Send `multipart/form-data`. Required participant fields are the same as for a pass. Also send:

| Field | Value |
|---|---|
| `selected_events` | JSON array of 1–4 open workshop slugs or titles from meta |
| `txn_id` | Required; at least 6 characters after normalization |
| `receipt` | Required WebP, PNG, or JPEG image, maximum 150 KiB |
| `referral_code` | Optional string |
| `expectations` | Optional text or JSON text |

The server validates selected workshops against active/open D1 events and uses the matching `price_workshop_1`…`price_workshop_4` setting based on the number selected. If JSON can be parsed, `expectations` is stored as that JSON value; otherwise it is stored as text inside `extra_data_json`.

Success (`201`):

```json
{
  "ok": true,
  "cryptera_id": "CRY27-000123",
  "is_new_participant": true,
  "order_code": "ORD-000123",
  "track": "workshop",
  "expected_amount": 250,
  "payment_status": "pending"
}
```

### `POST /api/registrations/online`

Send `multipart/form-data`. Required participant fields are the same as for a pass. Also send:

| Field | Value |
|---|---|
| `selected_events` | JSON array with at least one open online event slug or title |
| `txn_id` | Required; at least 6 characters after normalization |
| `receipt` | Required WebP, PNG, or JPEG image, maximum 150 KiB |
| `heard_from` | Optional JSON array of strings |
| `referral_code` | Optional string |

The server validates events against the open online catalogue and uses `price_online`.

Success (`201`):

```json
{
  "ok": true,
  "cryptera_id": "CRY27-000123",
  "is_new_participant": true,
  "order_code": "ORD-000123",
  "track": "online",
  "expected_amount": 99,
  "payment_status": "pending"
}
```

### `POST /api/registrations/flagship`

Send `multipart/form-data`:

| Field | Value |
|---|---|
| `event_slug` | Required active flagship event slug from meta |
| `name`, `email`, `phone`, `college`, `department`, `year_of_study` | Required team-leader strings |
| `txn_id` | Required; at least 6 characters after normalization |
| `receipt` | Required WebP, PNG, or JPEG image, maximum 150 KiB |
| `team_name` | Optional string |
| `teammates` | Optional JSON array of objects; each needs `name`, `email`, `phone`, with optional `college`, `department`, `year_of_study` |
| `referral_code` | Optional string for the leader |
| `heard_from` | Optional JSON array of strings for the leader |
| `extra_notes` | Optional string |

Team size (`leader + teammates`) must fit the event’s `min_team_size` and `max_team_size`; normalized emails must be unique within the submission. A non-archived event with `is_open: 0` returns `403`. Each member gets a reused or newly generated Cryptera ID. Fee is calculated server-side: `per_person` multiplies by team size; `per_team` is charged once.

Success (`201`):

```json
{
  "ok": true,
  "cryptera_id": "CRY27-000123",
  "order_code": "ORD-000123",
  "event_title": "Project Expo (Hackathon)",
  "team_name": "Team Name",
  "team_members": [
    {
      "name": "Leader",
      "email": "leader@example.com",
      "cryptera_id": "CRY27-000123",
      "is_new": false,
      "is_leader": true
    },
    {
      "name": "Teammate",
      "email": "mate@example.com",
      "cryptera_id": "CRY27-000456",
      "is_new": true,
      "is_leader": false
    }
  ],
  "expected_amount": 299,
  "payment_status": "pending"
}
```

Always show every returned teammate ID on the confirmation screen so the leader can share them.

## Status banner and form behavior

1. Fetch `/api/status` on page load and refresh when the page becomes active; its public cache is 15 seconds.
2. If `maintenance_mode` is `true`, show a site-wide maintenance banner and disable submission. Registration POST routes return `403` unless maintenance is exactly `false`.
3. Use each `forms` value independently:
   - `soon`: show “Opening soon” and disable that form.
   - `closed`: show “Registrations closed” and disable that form.
   - `open`: show the form, subject to maintenance and available QR/price settings.
4. `spot_booking_only` and `registrations_open` are returned operational flags. Use them for clear banners/UX; current registration POST routes enforce maintenance and each per-form status, not these two flags.
5. A `403` from a submit can mean maintenance, a form not open, or a closed flagship event. Display the returned `error` text.

## Mandatory client-side receipt compression

Compress before appending the receipt. The server rejects images larger than `150 * 1024` bytes. This browser example starts at WebP quality `0.82`, caps the initial width at 1080 px, then steps quality down and reduces dimensions if needed. Never send the original as a fallback if it remains over the limit.

```ts
const RECEIPT_LIMIT = 150 * 1024;
const QUALITIES = [0.82, 0.76, 0.70, 0.64, 0.58, 0.52, 0.46];

async function compressReceipt(source: File): Promise<File> {
  const image = await createImageBitmap(source);
  try {
    let width = Math.min(image.width, 1080);
    for (let resize = 0; resize < 5; resize += 1) {
      const height = Math.max(1, Math.round(image.height * width / image.width));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image compression is unavailable.');
      context.drawImage(image, 0, 0, width, height);

      for (const quality of QUALITIES) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/webp', quality),
        );
        if (blob && blob.size <= RECEIPT_LIMIT) {
          return new File([blob], 'receipt.webp', { type: 'image/webp' });
        }
      }
      width = Math.max(1, Math.floor(width * 0.8));
    }
  } finally {
    image.close();
  }
  throw new Error('Receipt is still over 150 KB after compression. Choose a smaller image.');
}

const receiptFile = await compressReceipt(selectedFile);
const formData = new FormData();
formData.set('track', 'tech');
formData.set('name', name);
formData.set('email', email);
formData.set('phone', phone);
formData.set('college', college);
formData.set('department', department);
formData.set('year_of_study', yearOfStudy);
formData.set('selected_events', JSON.stringify(selectedEvents));
formData.set('txn_id', transactionId);
formData.set('receipt', receiptFile);

const response = await fetch('/api/registrations/pass', {
  method: 'POST',
  body: formData, // Let the browser set the multipart boundary.
});
const result = await response.json();
if (!response.ok) throw new Error(result.error ?? 'Registration failed.');
```

## Zero-login Cryptera ID persistence

After a successful submission, combine the profile fields already entered with the returned `cryptera_id`. After lookup, use the returned `participant` object. Persist only this profile—never receipt data or transaction IDs:

```ts
type SavedParticipant = {
  cryptera_id: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  department: string;
  year_of_study: string;
};

function saveParticipant(participant: SavedParticipant) {
  const value = JSON.stringify(participant);
  localStorage.setItem('cryptera_participant', value);
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie =
    `cryptera_participant=${encodeURIComponent(value)}; Max-Age=7776000; Path=/; SameSite=Lax${secure}`;
}

function loadParticipant(): SavedParticipant | null {
  try {
    const localValue = localStorage.getItem('cryptera_participant');
    if (localValue) return JSON.parse(localValue) as SavedParticipant;
    const cookie = document.cookie
      .split('; ')
      .find((item) => item.startsWith('cryptera_participant='));
    if (!cookie) return null;
    const cookieValue = cookie.slice(cookie.indexOf('=') + 1);
    return JSON.parse(decodeURIComponent(cookieValue)) as SavedParticipant;
  } catch {
    return null;
  }
}
```

On page load, use `loadParticipant()` to auto-fill returning users. After a pass/workshop/online response, save the entered profile plus `result.cryptera_id`; after flagship registration, save the leader profile and returned `cryptera_id`. On success, show a downloadable Cryptera ID Pass card containing at least the participant’s name and ID.

```ts
saveParticipant({
  cryptera_id: result.cryptera_id,
  name,
  email,
  phone,
  college,
  department,
  year_of_study: yearOfStudy,
});
```

Wire **“Already registered? Restore ID via Email + Phone”** to:

```ts
const response = await fetch('/api/participants/lookup', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, phone }),
});
const result = await response.json();
if (!response.ok) throw new Error(result.error ?? 'Participant lookup failed.');
saveParticipant(result.participant);
```

For flagship teams, show every `team_members` entry and its `cryptera_id` on the confirmation card.
