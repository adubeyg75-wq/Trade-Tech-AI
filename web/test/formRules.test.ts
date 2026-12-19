import { describe, expect, it, vi } from 'vitest';
import { submitLead, summarise, todayLocal, validateAll, validateField } from '../src/lib/formRules';

describe('validateAll', () => {
  it('flags required fields on an empty demo form', () => {
    expect(Object.keys(validateAll('demo', { name: '', email: '', consent: false })).sort()).toEqual(['consent', 'email', 'name']);
  });
  it('requires a 10+ character message for contact only', () => {
    expect(validateField('contact', 'message', { message: 'short' })).toBeTruthy();
    expect(validateField('demo', 'message', { message: '' })).toBeUndefined();
  });
  it('accepts a valid demo form', () => {
    expect(validateAll('demo', { name: 'Asha', email: 'a@b.co', phone: '+91 98765 43210', preferredDate: todayLocal(), consent: true })).toEqual({});
  });
  it('rejects bad email, phone and past dates', () => {
    expect(validateField('demo', 'email', { email: 'a@b' })).toBeTruthy();
    expect(validateField('demo', 'phone', { phone: 'call me' })).toBeTruthy();
    expect(validateField('demo', 'preferredDate', { preferredDate: '2001-01-01' })).toBeTruthy();
  });
});

describe('submitLead', () => {
  const res = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
  it('maps API responses', async () => {
    expect(await submitLead('demo', {}, { fetchImpl: () => res(201, { ok: true, id: 7 }) })).toEqual({ ok: true, id: 7 });
    expect(await submitLead('demo', {}, { fetchImpl: () => res(422, { fields: { email: 'x' } }) })).toMatchObject({ ok: false, reason: 'validation', fields: { email: 'x' } });
    expect(await submitLead('demo', {}, { fetchImpl: () => res(429, { retryAfter: 120 }) })).toMatchObject({ reason: 'rate_limited', retryAfter: 120 });
    expect(await submitLead('demo', {}, { fetchImpl: () => res(500, {}) })).toMatchObject({ reason: 'server' });
  });
  it('treats network failure and timeouts as unreachable', async () => {
    expect(await submitLead('contact', {}, { fetchImpl: () => Promise.reject(new TypeError('fetch failed')) })).toMatchObject({ reason: 'unreachable' });
    vi.useFakeTimers();
    const hang: typeof fetch = (_u, init) => new Promise((_r, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('aborted'))));
    const p = submitLead('contact', {}, { fetchImpl: hang, timeoutMs: 50 });
    await vi.advanceTimersByTimeAsync(60);
    expect(await p).toMatchObject({ reason: 'unreachable' });
    vi.useRealTimers();
  });
});

describe('summarise', () => {
  it('lists only filled fields for the mailto fallback', () => {
    const s = summarise('demo', { name: 'Asha', email: 'a@b.co', phone: '', message: 'Hi' });
    expect(s).toContain('Name: Asha');
    expect(s).not.toContain('Phone');
  });
});
