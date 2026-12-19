import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openNodeDb } from '../src/db/node.js';
import { createLeadStore, type LeadStore } from '../src/db/store.js';
import { createRateLimiter } from '../src/lib/rateLimit.js';

const TOKEN = 'test-admin-token-0123456789';
const ORIGIN = 'http://localhost:4321';

function makeApp(over: Partial<Parameters<typeof createApp>[0]> = {}) {
  const { db } = openNodeDb(':memory:');
  const store = createLeadStore(db);
  const app = createApp({ store, adminToken: TOKEN, allowedOrigins: [ORIGIN], siteUrl: ORIGIN, ...over });
  return { app, store };
}

const json = (body: unknown, headers: Record<string, string> = {}) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'x-forwarded-for': '203.0.113.9', ...headers },
  body: JSON.stringify(body),
});

const validDemo = { name: 'Asha Rao', email: 'Asha@Example.com', interest: 'trade', preferredSlot: 'morning', consent: true, website: '' };
const validContact = { name: 'Ravi', email: 'ravi@example.com', message: 'We need a dashboard for our ops team.', consent: true };

describe('health', () => {
  it('reports the database as reachable', async () => {
    const { app } = makeApp();
    const r = await app.request('/health');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, db: true, milestone: 3 });
  });
});

describe('POST /api/demo-requests', () => {
  let app: ReturnType<typeof makeApp>['app'];
  let store: LeadStore;
  beforeEach(() => ({ app, store } = makeApp()));

  it('stores a valid request and normalises the email', async () => {
    const r = await app.request('/api/demo-requests', json(validDemo));
    expect(r.status).toBe(201);
    const body = (await r.json()) as { ok: boolean; id: number };
    expect(body.ok).toBe(true);
    const { items } = await store.list({ limit: 10, offset: 0 });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: 'demo', email: 'asha@example.com', interest: 'trade', preferredSlot: 'morning', status: 'new', consent: true });
  });

  it('returns field errors for invalid input', async () => {
    const r = await app.request('/api/demo-requests', json({ name: 'A', email: 'nope', consent: false }));
    expect(r.status).toBe(422);
    const body = (await r.json()) as { fields: Record<string, string> };
    expect(Object.keys(body.fields).sort()).toEqual(['consent', 'email', 'name']);
  });

  it('rejects a date in the past', async () => {
    const r = await app.request('/api/demo-requests', json({ ...validDemo, preferredDate: '2020-01-01' }));
    expect(r.status).toBe(422);
    expect(((await r.json()) as { fields: Record<string, string> }).fields.preferredDate).toBeTruthy();
  });

  it('silently accepts but does not store honeypot submissions', async () => {
    const r = await app.request('/api/demo-requests', json({ ...validDemo, website: 'http://spam.example' }));
    expect(r.status).toBe(201);
    expect((await store.list({ limit: 10, offset: 0 })).total).toBe(0);
  });

  it('supports plain HTML form posts with a 303 redirect (no-JS fallback)', async () => {
    const form = new URLSearchParams({ name: 'Form User', email: 'f@example.com', consent: 'on', interest: 'ai' });
    const r = await app.request('/api/demo-requests', { method: 'POST', body: form, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    expect(r.status).toBe(303);
    expect(r.headers.get('location')).toBe(`${ORIGIN}/thanks/?kind=demo`);
    const bad = await app.request('/api/demo-requests', { method: 'POST', body: new URLSearchParams({ name: '' }), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    expect(bad.headers.get('location')).toContain('/contact/?error=validation');
  });

  it('rejects non-JSON, non-form bodies', async () => {
    const r = await app.request('/api/demo-requests', { method: 'POST', body: 'hi', headers: { 'Content-Type': 'text/plain' } });
    expect(r.status).toBe(400);
  });

  it('rejects oversized bodies', async () => {
    const r = await app.request('/api/contact', json({ ...validContact, message: 'x'.repeat(20_000) }));
    expect(r.status).toBe(413);
  });
});

describe('POST /api/contact', () => {
  it('requires a message of at least 10 characters', async () => {
    const { app } = makeApp();
    const r = await app.request('/api/contact', json({ ...validContact, message: 'short' }));
    expect(r.status).toBe(422);
    const ok = await app.request('/api/contact', json(validContact));
    expect(ok.status).toBe(201);
  });

  it('answers CORS preflight for the website origin only', async () => {
    const { app } = makeApp();
    const pre = await app.request('/api/contact', { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST' } });
    expect(pre.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    const evil = await app.request('/api/contact', { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' } });
    expect(evil.headers.get('access-control-allow-origin')).not.toBe('https://evil.example');
  });
});

describe('rate limiting', () => {
  it('returns 429 with Retry-After after the limit', async () => {
    const { app } = makeApp({ formLimiter: createRateLimiter({ limit: 2, windowMs: 60_000 }) });
    expect((await app.request('/api/contact', json(validContact))).status).toBe(201);
    expect((await app.request('/api/contact', json(validContact))).status).toBe(201);
    const r = await app.request('/api/contact', json(validContact));
    expect(r.status).toBe(429);
    expect(Number(r.headers.get('retry-after'))).toBeGreaterThan(0);
    // another IP is unaffected
    expect((await app.request('/api/contact', json(validContact, { 'x-forwarded-for': '198.51.100.1' }))).status).toBe(201);
  });

  it('resets after the window', () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 1, windowMs: 1000, now: () => t });
    expect(rl.hit('a').ok).toBe(true);
    expect(rl.hit('a').ok).toBe(false);
    t = 1001;
    expect(rl.hit('a').ok).toBe(true);
  });
});

describe('admin', () => {
  it('is disabled without a token', async () => {
    const { app } = makeApp({ adminToken: undefined });
    expect((await app.request('/api/admin/leads')).status).toBe(503);
    const short = makeApp({ adminToken: 'short' }).app;
    expect((await short.request('/api/admin/leads', { headers: { Authorization: 'Bearer short' } })).status).toBe(503);
  });

  it('requires the bearer token', async () => {
    const { app } = makeApp();
    expect((await app.request('/api/admin/leads')).status).toBe(401);
    expect((await app.request('/api/admin/leads', { headers: { Authorization: 'Bearer wrong-token-xxxxxxxxxx' } })).status).toBe(401);
  });

  it('lists, filters, updates and exports leads', async () => {
    const { app } = makeApp();
    await app.request('/api/demo-requests', json(validDemo));
    await app.request('/api/contact', json({ ...validContact, message: '=HYPERLINK("x") please call back' }));
    const auth = { Authorization: `Bearer ${TOKEN}` };

    const all = (await (await app.request('/api/admin/leads', { headers: auth })).json()) as { total: number; items: { id: number; kind: string }[] };
    expect(all.total).toBe(2);
    const demos = (await (await app.request('/api/admin/leads?kind=demo', { headers: auth })).json()) as { total: number; items: { id: number }[] };
    expect(demos.total).toBe(1);

    const id = demos.items[0]!.id;
    const patched = await app.request(`/api/admin/leads/${id}`, { method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'contacted' }) });
    expect(patched.status).toBe(200);
    expect((await app.request('/api/admin/leads/999', { method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'closed' }) })).status).toBe(404);
    expect((await app.request(`/api/admin/leads/${id}`, { method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'bogus' }) })).status).toBe(422);

    const csv = await app.request('/api/admin/leads.csv', { headers: auth });
    expect(csv.headers.get('content-type')).toContain('text/csv');
    const text = await csv.text();
    expect(text.split('\n')[0]).toContain('email');
    expect(text).toContain(`"'=HYPERLINK(""x"") please call back"`);
    expect(text).toContain('contacted');
  });

  it('serves the admin page without data and with noindex', async () => {
    const { app } = makeApp();
    const r = await app.request('/admin');
    expect(r.status).toBe(200);
    expect(r.headers.get('x-robots-tag')).toContain('noindex');
    expect(await r.text()).toContain('Admin token');
  });
});
