# CRYPTERA 2K27 · Coimbatore Institute of Technology

React 19, TypeScript, Vite, Three.js and Express. Use Node 24+ with node:sqlite (tested on Node 26.15.0). Use npm and package-lock.json. The original bun.lock predates the redesign.

## Running locally on Windows

Open PowerShell in the project root with Node 24 installed. On a fresh checkout run npm.cmd ci once. For normal development run

    npm.cmd run dev -- --host 127.0.0.1

Open http://127.0.0.1:3000 or the Local URL printed by Vite. Leave the terminal open. Press Ctrl+C to stop the server **before** reinstalling dependencies. On Windows a running server can lock lightningcss and interrupt npm ci. If Vite is missing after EPERM, stop the project's Vite and Playwright servers and rerun npm.cmd ci.

The public programme works without a backend. Vite proxies /api to port 8787. Install the separate backend dependencies with npm.cmd ci --prefix backend before running npm.cmd run lint. Run npm.cmd test for unit tests and npx.cmd playwright test for browser checks.

For a local production build run npm.cmd run build and then npm.cmd start. Express serves dist on http://127.0.0.1:4173 with registration disabled by default. Rebuild after source changes.

## Publishing

1. Review src/data/symposiumData.ts with CIT. All inherited events, room names, rules, team entries, notices, prizes and dates are draft data. Review the opening time and sponsors in src/components/AcademyExtras.tsx and the contact strip. Keep dates consistent with the schedule clock, which assumes a January 29–30 programme in India. The campus diagram is a placeholder. Edit event details and schedule slots in src/data/events.json. An empty schedule keeps an event in the pending group. Edit officeBearers and registration settings in src/data/programme.ts.
2. Clear artwork rights, event branding, real names and quotes. Obtain approved terms, privacy notice, contact and retention policy. Replace preview messaging only after approval.
3. Build using npm ci and npm run build. Keep runtime TypeScript, tsx and dependencies available. Deploy the Node server behind an HTTPS reverse proxy on the same host, forwarding to loopback PORT (default 4173). Apply per-client rate limiting at the edge. The app limits JSON requests to 8 KiB and 30 submissions per source address per minute. It ignores forwarded IP headers, so proxy users share the app limit. Size this appropriately before launch.
4. Only for approved, single-submission registration without payments, set REGISTRATION_OPEN=true and REGISTRATION_DB to an absolute SQLite filename on a persistent private volume outside this project and any static directory. Restrict access to the service account, encrypt the volume, and arrange backups and deletion. Run a single server instance. No secrets belong in VITE variables. Never use :memory: for live registrations.
5. A successful insert returns a random receipt ID and timestamp. The browser offers a text receipt during that session. No new participant details go into localStorage. Old browser previews remain removable. Duplicate email returns conflict, so an open endpoint can disclose whether an address was used. For public intake add email verification, abuse protection and a recovery flow. There is no identity provider, admin portal, capacity management, payment processor, email delivery, ticket verification or QR pass. Never treat a receipt as proof of admission.

## Castle controls

The default route is a WebGL2 castle using React Three Fiber, Three.js and GSAP. Scroll, swipe vertically, use the arrow keys or choose a marker to travel. Drag to look. Look around hides the title and unlocks the view. Use WASD to move within the room and Escape to return. Tap the wizard, the doors, stairs, a candle, a statue or a displayed exhibit. Hover a book or pause at a stop for an event tip. The text controls provide a second path to the same event records.

Room actions open the existing detail views over the castle. The map links directly to registration. Settings offers graphics tiers, motion, guide, audio levels and the full accessible programme. The experience automatically falls back to the programme if WebGL2 is unavailable. Venue markers refer to virtual rooms. No verified campus directions or non-technical events were supplied.

The chamber geometry and raycasting are in src/world. Assets and use restrictions are documented in [ASSETS.md](ASSETS.md). No Blender installation or source asset download is required to run this build.

## Repeatable QA

Start the production build with an isolated temporary database in a separate terminal. The legacy smoke test submits synthetic data on 4279. The refinement suite uses a separate isolated server on 4381. Never point that port at real data.

```sh
REGISTRATION_OPEN=true REGISTRATION_DB=:memory: PORT=4279 npm start
```

```sh
npx playwright install chromium firefox webkit
export URL=http://127.0.0.1:4279
node scripts/browser-smoke.mjs chrome
node scripts/browser-smoke.mjs firefox
node scripts/browser-smoke.mjs webkit
node scripts/check-world.mjs
node scripts/mobile.mjs
node scripts/tour.mjs
```

The chrome option uses installed Google Chrome. Omit it for Playwright Chromium. The tour script captures seven screenshots and a WebM in qa. The browser smoke script writes temporary files to /tmp. The older rooms.mjs targeted the retired procedural overlay. Use check-world.mjs for the current build. See [QA and limitations](qa/RESULTS.md) .

## Changed and new files for the castle release

- Added src/world/World.tsx, world.css, stone.ts, rooms.ts, fittings.ts and guide.ts.
- Added the processed media under public/world, public/licenses/realistic-wizard.txt, scripts/pack-world.mjs, scripts/check-world.mjs, scripts/tour.mjs and the castle captures in qa.
- Updated src/App.tsx, src/index.css, src/components/Hall.tsx, EnchantedChessArena.tsx, OwlTowerSection.tsx and PotionLabSection.tsx, index.html, vite.config.ts, package.json, package-lock.json, scripts/browser-smoke.mjs, README.md, ASSETS.md and qa/RESULTS.md. The build regenerates dist.
- The registration server and event data are unchanged.
# Cryptera-2k27

this is the change that is made by jayan