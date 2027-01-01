import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Env, Variables } from './types';
import { authRoutes } from './routes/auth';
import { suRoutes } from './routes/su';
import { qrRoutes } from './routes/qr';
import { ticketRoutes } from './routes/tickets';
import { catalogRoutes } from './routes/catalog';
import { registrationRoutes } from './routes/registrations';
import { adminOpsRoutes } from './routes/admin-ops';

type AppEnv = { Bindings: Env; Variables: Variables };

const app = new Hono<AppEnv>();

app.use('*', async (c, next) => {
  const origin =
    c.env.FRONTEND_ORIGIN?.trim() || 'http://localhost:3000';
  const middleware = cors({
    origin: [origin],
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  });
  return middleware(c, next);
});

app.get('/api/health', (c) => c.json({ ok: true }));

app.route('/', authRoutes);
app.route('/', suRoutes);
app.route('/', qrRoutes);
app.route('/', ticketRoutes);
app.route('/', catalogRoutes);
app.route('/', registrationRoutes);
app.route('/', adminOpsRoutes);

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: 'Not found' }, 404);
  }
  return c.text('Not found', 404);
});

export default app;
