/**
 * Client-side form rules and the submit helper for the demo + contact forms.
 * These mirror api/src/validation.ts (the server is the source of truth and re-validates everything).
 * Kept dependency-free so the form island stays small (no zod in the browser).
 */

export type FormKind = 'demo' | 'contact';
export type Values = Record<string, string | boolean>;
export type Errors = Partial<Record<string, string>>;

/** API base URL. Set PUBLIC_API_URL at build time (see web/.env.example). */
export const API_URL: string = (import.meta.env.PUBLIC_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8787';

export const ENDPOINT: Record<FormKind, string> = {
  demo: `${API_URL}/api/demo-requests`,
  contact: `${API_URL}/api/contact`,
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[0-9 ()-]{7,20}$/;

/** Today as YYYY-MM-DD in the visitor's own timezone (used for the date picker's min). */
export function todayLocal(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function validateField(kind: FormKind, field: string, v: Values): string | undefined {
  const s = (k: string) => (typeof v[k] === 'string' ? (v[k] as string).trim() : '');
  switch (field) {
    case 'name':
      if (s('name').length < 2) return 'Please enter your name.';
      if (s('name').length > 120) return 'Keep this under 120 characters.';
      return;
    case 'email':
      if (!s('email')) return 'Please enter your email address.';
      if (!EMAIL.test(s('email')) || s('email').length > 254) return 'Please enter a valid email address.';
      return;
    case 'phone':
      if (kind === 'demo' && s('phone') && !PHONE.test(s('phone'))) return 'Use digits, spaces and an optional leading +.';
      return;
    case 'company':
      if (s('company').length > 120) return 'Keep this under 120 characters.';
      return;
    case 'preferredDate':
      if (kind === 'demo' && s('preferredDate')) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s('preferredDate'))) return 'Pick a valid date.';
        if (s('preferredDate') < todayLocal()) return 'Pick a date from today onwards.';
      }
      return;
    case 'message': {
      const max = kind === 'demo' ? 2000 : 4000;
      if (kind === 'contact' && s('message').length < 10) return 'Tell us a little more (at least 10 characters).';
      if (s('message').length > max) return `Keep this under ${max} characters.`;
      return;
    }
    case 'consent':
      if (v.consent !== true) return 'Please agree so we can contact you about this request.';
      return;
  }
  return;
}

export const FIELDS: Record<FormKind, string[]> = {
  demo: ['name', 'email', 'phone', 'company', 'preferredDate', 'message', 'consent'],
  contact: ['name', 'email', 'company', 'message', 'consent'],
};

export function validateAll(kind: FormKind, v: Values): Errors {
  const out: Errors = {};
  for (const f of FIELDS[kind]) {
    const e = validateField(kind, f, v);
    if (e) out[f] = e;
  }
  return out;
}

export type SubmitResult =
  | { ok: true; id?: number }
  | { ok: false; reason: 'validation'; fields: Errors; message: string }
  | { ok: false; reason: 'rate_limited'; retryAfter: number; message: string }
  | { ok: false; reason: 'unreachable' | 'server'; message: string };

/** POST the form as JSON with a timeout. Network failure or 5xx → 'unreachable' / 'server' so the UI can fall back. */
export async function submitLead(kind: FormKind, values: Values, { timeoutMs = 9000, fetchImpl = fetch }: { timeoutMs?: number; fetchImpl?: typeof fetch } = {}): Promise<SubmitResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(ENDPOINT[kind], {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(values),
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => ({}))) as { id?: number; fields?: Errors; message?: string; retryAfter?: number };
    if (res.ok) return { ok: true, id: data.id };
    if (res.status === 422) return { ok: false, reason: 'validation', fields: data.fields ?? {}, message: data.message ?? 'Please check the highlighted fields.' };
    if (res.status === 429) return { ok: false, reason: 'rate_limited', retryAfter: data.retryAfter ?? 60, message: data.message ?? 'Too many requests. Please wait a few minutes.' };
    return { ok: false, reason: 'server', message: data.message ?? 'The server had a problem saving that.' };
  } catch {
    return { ok: false, reason: 'unreachable', message: 'We could not reach our server.' };
  } finally {
    clearTimeout(timer);
  }
}

/** Plain-text summary used for the "email it instead" fallback (mailto body). */
export function summarise(kind: FormKind, v: Values): string {
  const labels: Record<string, string> = {
    name: 'Name', email: 'Email', phone: 'Phone', company: 'Company', interest: 'Interested in',
    preferredDate: 'Preferred date', preferredSlot: 'Preferred time', timezone: 'Time zone', message: 'Message',
  };
  const lines = Object.entries(labels)
    .filter(([k]) => typeof v[k] === 'string' && (v[k] as string).trim())
    .map(([k, l]) => `${l}: ${(v[k] as string).trim()}`);
  return `${kind === 'demo' ? 'Demo request' : 'Message'} from the website\n\n${lines.join('\n')}`;
}
