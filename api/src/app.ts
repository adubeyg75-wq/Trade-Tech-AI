import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import type { z } from 'zod';
import { adminPage } from './adminPage.js';
import type { LeadStore } from './db/store.js';
import type { Lead } from './db/schema.js';
import { createRateLimiter, safeEqual, type RateLimiter } from './lib/rateLimit.js';
import { contactSchema, demoSchema, fieldErrors, HONEYPOT_FIELD, listQuerySchema, statusSchema } from './validation.js';

/**
 * Trade Tech AI API (Milestone 3).
 *  GET  /health                     liveness + whether the DB answers
 *  POST /api/demo-requests          book a demo   (JSON, or a plain HTML form post → 303 redirect)
 *  POST /api/contact                contact form  (same)
 *  GET  /api/admin/leads            list leads    (Authorization: Bearer ADMIN_TOKEN)
 *  GET  /api/admin/leads.csv        CSV export    (same)
 *  PATCH /api/admin/leads/:id       { status }    (same)
 *  GET  /admin                      small leads view (HTML; asks for the token, keeps it in sessionStorage)
 *
 * Runtime-agnostic: Node (src/server.ts, better-sqlite3) and Cloudflare Workers (src/worker.ts, D1) both call createApp().
 */
export interface AppOptions {
  store: LeadStore;
  /** Admin token. Unset or shorter than 16 characters → admin endpoints answer 503 (disabled). */
  adminToken?: string;
  /** Origins allowed to call the API from a browser (the website). */
  allowedOrigins?: string[];
  /** Public website URL, used to redirect plain HTML form posts (no-JS fallback). */
  siteUrl?: string;
  /** Per-IP limit for form submissions. Default 5 per 10 minutes. */
  formLimiter?: RateLimiter;
  /** Per-IP limit for admin calls. Default 60 per minute. */
  adminLimiter?: RateLimiter;
  /** Platform-specific client IP lookup (headers are checked first). */
  getIp?: (c: Context) => string | undefined;
}

export const DEFAULT_ORIGINS = ['http://localhost:4321', 'http://127.0.0.1:4321'];

export function parseOrigins(v: string | undefined): string[] {
  const list = (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.length ? list : DEFAULT_ORIGINS;
}

export function createApp(opts: AppOptions) {
  const app = new Hono();
  const origins = opts.allowedOrigins?.length ? opts.allowedOrigins : DEFAULT_ORIGINS;
  const siteUrl = (opts.siteUrl ?? origins[0] ?? 'http://localhost:4321').replace(/\/$/, '');
  const formLimiter = opts.formLimiter ?? createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });
  const adminLimiter = opts.adminLimiter ?? createRateLimiter({ limit: 60, windowMs: 60_000 });
  const adminToken = opts.adminToken && opts.adminToken.length >= 16 ? opts.adminToken : undefined;

  const ipOf = (c: Context) =>
    c.req.header('cf-connecting-ip') ??
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
    c.req.header('x-real-ip') ??
    opts.getIp?.(c) ??
    'unknown';

  app.use('*', secureHeaders({ crossOriginResourcePolicy: 'cross-origin' }));
  app.use(
    '/api/*',
    cors({ origin: origins, allowMethods: ['GET', 'POST', 'PATCH', 'OPTIONS'], allowHeaders: ['Content-Type', 'Authorization'], maxAge: 600 }),
  );
  app.use('/api/*', bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ ok: false, error: 'too_large', message: 'Request is too large.' }, 413) }));

  app.get('/', (c) => c.json({ ok: true, service: 'tradetechai-api', docs: 'See README.md, section "API".' }));
  app.get('/health', async (c) => {
    let db = false;
    try {
      await opts.store.list({ limit: 1, offset: 0 });
      db = true;
    } catch {
      db = false;
    }
    return c.json({ ok: db, service: 'tradetechai-api', milestone: 3, db, time: new Date().toISOString() }, db ? 200 : 503);
  });

  /** Reads JSON or form bodies. Returns the parsed object and whether it came from a plain HTML form. */
  async function readBody(c: Context): Promise<{ data: Record<string, unknown>; isForm: boolean } | null> {
    const type = c.req.header('content-type') ?? '';
    try {
      if (type.includes('application/json')) {
        const data = (await c.req.json()) as unknown;
        return data && typeof data === 'object' && !Array.isArray(data) ? { data: data as Record<string, unknown>, isForm: false } : null;
      }
      if (type.includes('application/x-www-form-urlencoded') || type.includes('multipart/form-data')) {
        const body = await c.req.parseBody();
        const data: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(body)) if (typeof v === 'string') data[k] = v;
        return { data, isForm: true };
      }
    } catch {
      return null;
    }
    return null;
  }

  function submission<S extends typeof demoSchema | typeof contactSchema>(kind: 'demo' | 'contact', schema: S) {
    return async (c: Context) => {
      const limited = formLimiter.hit(`${kind}:${ipOf(c)}`);
      if (!limited.ok) {
        c.header('Retry-After', String(limited.retryAfter));
        return c.json({ ok: false, error: 'rate_limited', message: 'Too many requests. Please wait a few minutes and try again.', retryAfter: limited.retryAfter }, 429);
      }
      const body = await readBody(c);
      if (!body) return c.json({ ok: false, error: 'bad_request', message: 'Send JSON or a form body.' }, 400);
      const back = (q: string) => c.redirect(`${siteUrl}/${q}`, 303);

      // Honeypot: bots fill every field. Pretend it worked and store nothing.
      const trap = body.data[HONEYPOT_FIELD];
      if (typeof trap === 'string' && trap.trim() !== '') {
        return body.isForm ? back(`thanks/?kind=${kind}`) : c.json({ ok: true, message: 'Thanks, we will be in touch.' }, 201);
      }

      const parsed = schema.safeParse(body.data);
      if (!parsed.success) {
        if (body.isForm) return back(`contact/?error=validation&form=${kind}#forms`);
        return c.json({ ok: false, error: 'validation', message: 'Please check the highlighted fields.', fields: fieldErrors(parsed.error as z.ZodError) }, 422);
      }

      try {
        const v = parsed.data as z.infer<typeof demoSchema> & z.infer<typeof contactSchema>;
        const lead = await opts.store.create({
          kind,
          name: v.name,
          email: v.email,
          phone: kind === 'demo' ? (v.phone ?? null) : null,
          company: v.company ?? null,
          interest: v.interest,
          message: v.message ?? null,
          preferredDate: kind === 'demo' ? (v.preferredDate ?? null) : null,
          preferredSlot: kind === 'demo' ? (v.preferredSlot ?? null) : null,
          timezone: kind === 'demo' ? (v.timezone ?? null) : null,
          consent: true,
          sourcePage: v.sourcePage ?? null,
        });
        if (body.isForm) return back(`thanks/?kind=${kind}`);
        return c.json({ ok: true, id: lead.id, message: kind === 'demo' ? 'Demo request received.' : 'Message received.' }, 201);
      } catch (err) {
        console.error('[api] could not save lead', err);
        if (body.isForm) return back(`contact/?error=server&form=${kind}#forms`);
        return c.json({ ok: false, error: 'server', message: 'We could not save that right now. Please try again shortly.' }, 500);
      }
    };
  }

  app.post('/api/demo-requests', submission('demo', demoSchema));
  app.post('/api/contact', submission('contact', contactSchema));

  // ---------- Admin ----------
  const admin = new Hono();
  admin.use('*', async (c, next) => {
    c.header('Cache-Control', 'no-store');
    c.header('X-Robots-Tag', 'noindex, nofollow');
    if (!adminToken) return c.json({ ok: false, error: 'admin_disabled', message: 'Set ADMIN_TOKEN (16+ characters) to enable the admin view.' }, 503);
    const limited = adminLimiter.hit(`admin:${ipOf(c)}`);
    if (!limited.ok) {
      c.header('Retry-After', String(limited.retryAfter));
      return c.json({ ok: false, error: 'rate_limited' }, 429);
    }
    const auth = c.req.header('authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token || !safeEqual(token, adminToken)) return c.json({ ok: false, error: 'unauthorized' }, 401);
    await next();
  });

  admin.get('/leads', async (c) => {
    const q = listQuerySchema.safeParse(c.req.query());
    if (!q.success) return c.json({ ok: false, error: 'validation', fields: fieldErrors(q.error) }, 422);
    const res = await opts.store.list(q.data);
    return c.json({ ok: true, ...res, items: res.items.map(serialise) });
  });

  admin.get('/leads.csv', async (c) => {
    const q = listQuerySchema.safeParse({ ...c.req.query(), limit: c.req.query('limit') ?? 500 });
    if (!q.success) return c.json({ ok: false, error: 'validation' }, 422);
    const { items } = await opts.store.list(q.data);
    const cols = ['id', 'createdAt', 'kind', 'status', 'name', 'email', 'phone', 'company', 'interest', 'preferredDate', 'preferredSlot', 'timezone', 'message', 'sourcePage'] as const;
    const esc = (v: unknown) => {
      let s = v == null ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = `'${s}`; // CSV formula injection guard
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = items.map(serialise).map((l) => cols.map((k) => esc(l[k])).join(','));
    c.header('Content-Type', 'text/csv; charset=utf-8');
    c.header('Content-Disposition', 'attachment; filename="tradetechai-leads.csv"');
    return c.body([cols.join(','), ...rows].join('\n'));
  });

  admin.patch('/leads/:id', async (c) => {
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || id < 1) return c.json({ ok: false, error: 'bad_id' }, 400);
    const body = statusSchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ ok: false, error: 'validation', fields: fieldErrors(body.error) }, 422);
    const lead = await opts.store.setStatus(id, body.data.status);
    if (!lead) return c.json({ ok: false, error: 'not_found' }, 404);
    return c.json({ ok: true, item: serialise(lead) });
  });

  app.route('/api/admin', admin);

  app.get('/admin', (c) => {
    c.header('Cache-Control', 'no-store');
    c.header('X-Robots-Tag', 'noindex, nofollow');
    return c.html(adminPage());
  });

  app.notFound((c) => c.json({ ok: false, error: 'not_found' }, 404));
  app.onError((err, c) => {
    console.error('[api] unhandled', err);
    return c.json({ ok: false, error: 'server' }, 500);
  });

  return app;
}

function serialise(l: Lead) {
  return { ...l, createdAt: l.createdAt instanceof Date ? l.createdAt.toISOString() : l.createdAt };
}
