import compression from 'compression';
import { constants } from 'node:zlib';
import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { SYMPOSIUM_EVENTS } from './src/data/symposiumData.ts';
import { validateRegistration } from './src/utils/registration.ts';

const app = express();
app.disable('x-powered-by');
process.umask(0o077);
const enabled = process.env.REGISTRATION_OPEN === 'true';
if (enabled && !process.env.REGISTRATION_DB)
  throw Error('Provide a private REGISTRATION_DB path outside the web root');
const db = new DatabaseSync(
  enabled ? process.env.REGISTRATION_DB! : ':memory:',
);
db.exec(
  'CREATE TABLE IF NOT EXISTS registrations (id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,created TEXT NOT NULL,details TEXT NOT NULL)',
);
const insert = db.prepare(
  'INSERT INTO registrations VALUES (?,?,?,?) ON CONFLICT(email) DO NOTHING',
);
const allowed = new Set(SYMPOSIUM_EVENTS.map((e) => e.id));
const attempts = new Map<string, number>();
setInterval(() => attempts.clear(), 60000).unref();
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.get('/api/registration', (_req, res) => {
  res.json({ enabled });
});
app.post('/api/registration', express.json({ limit: '8kb' }), (req, res) => {
  if (!enabled) {
    res.sendStatus(403);
    return;
  }
  const ip = req.ip ?? 'local';
  const count = (attempts.get(ip) ?? 0) + 1;
  attempts.set(ip, count);
  if (count > 30) {
    res.sendStatus(429);
    return;
  }
  const b = req.body;
  const field = (key: string) =>
    typeof b?.[key] === 'string' ? b[key].trim() : '';
  const data = {
    fullName: field('fullName'),
    email: field('email').toLowerCase(),
    college: field('college'),
    phone: field('phone'),
    teamName: field('teamName'),
    yearOfStudy: field('yearOfStudy'),
    selectedEventIds: b?.selectedEventIds,
  };
  const ids = data.selectedEventIds;
  if (
    !req.is('application/json') ||
    b?.consent !== true ||
    !Array.isArray(ids) ||
    ids.some((id) => !allowed.has(id)) ||
    new Set(ids).size !== ids.length ||
    !['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate'].includes(
      data.yearOfStudy,
    ) ||
    Object.values(data).some(
      (v) => typeof v === 'string' && (v.length > 254 || /[\x00-\x1f]/.test(v)),
    ) ||
    !validateRegistration(data).valid
  ) {
    res.sendStatus(400);
    return;
  }
  const passId = randomUUID(),
    createdAt = new Date().toISOString();
  if (
    !insert.run(
      passId,
      data.email,
      createdAt,
      JSON.stringify({ ...data, consent: true }),
    ).changes
  ) {
    res.sendStatus(409);
    return;
  }
  res.status(201).json({ passId, createdAt });
});
// Keep the branded cold load within budget using the existing Brotli encoder.
app.use(
  compression({ brotli: { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } } }),
);
app.use(express.static('dist'));
const fail: express.ErrorRequestHandler = (_err, _req, res, _next) => {
  res.sendStatus(500);
};
app.use(fail);
app.listen(Number(process.env.PORT || 4173), '127.0.0.1', () =>
  console.log('CRYPTERA listening on loopback', process.env.PORT || 4173),
);
