/**
 * Demo booking + contact forms (M3). One island with two tabs.
 *  - Floating labels (CSS, transform only), inline validation on blur / while correcting, shake on invalid submit.
 *  - Animated chips (interest, time slot), custom checkbox draw, morphing submit button, success burst + check draw.
 *  - Toasts for every outcome. If the API is down (network error, timeout or 5xx) the form keeps the details in this
 *    browser and offers "Try again" or "Email it instead" (mailto with the details filled in).
 *  - No JavaScript: the form is a normal <form method="post"> to the API, which redirects to /thanks/.
 * Reduced motion: no shake, no burst, instant transitions.
 */
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react';
import { AlertTriangle, CalendarClock, Check, Info, Mail, MessageSquare, RotateCcw, X } from 'lucide-react';
import { withBase } from '../../lib/site';
import {
  ENDPOINT,
  FIELDS,
  summarise,
  submitLead,
  todayLocal,
  validateAll,
  validateField,
  type Errors,
  type FormKind,
  type Values,
} from '../../lib/formRules';
import { SITE } from '../../lib/site';

const EASE = [0.16, 1, 0.3, 1] as const;

/* ------------------------------------------------------------------ toasts */

type ToastTone = 'success' | 'error' | 'info';
interface ToastItem { id: number; tone: ToastTone; title: string; body?: string; ms: number }

function Toaster({ items, dismiss }: { items: ToastItem[]; dismiss: (id: number) => void }) {
  const reduce = useReducedMotion();
  // Portal to <body>: the form card uses backdrop-filter / transforms, which would trap position: fixed.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);
  if (!host) return null;
  return createPortal(
    <div className="toaster" role="region" aria-label="Notifications">
      <ul className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.li
              key={t.id}
              layout={!reduce}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: 48, scale: 0.96 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
              className={`toast toast--${t.tone}`}
              role={t.tone === 'error' ? 'alert' : 'status'}
            >
              <span className="toast__icon" aria-hidden>
                {t.tone === 'success' ? <Check className="size-4" /> : t.tone === 'error' ? <AlertTriangle className="size-4" /> : <Info className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-silver-50">{t.title}</p>
                {t.body && <p className="mt-0.5 text-[0.8rem] leading-snug text-silver-400">{t.body}</p>}
              </div>
              <button type="button" className="toast__close" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
                <X className="size-3.5" />
              </button>
              {!reduce && (
                <motion.span
                  className="toast__timer"
                  aria-hidden
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: t.ms / 1000, ease: 'linear' }}
                />
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>,
    host,
  );
}

function useToasts() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (tone: ToastTone, title: string, body?: string) => {
      const id = ++seq.current;
      const ms = tone === 'error' ? 8000 : 5500;
      // A success clears earlier error toasts so the outcome reads clearly.
      setItems((xs) => [...(tone === 'success' ? xs.filter((x) => x.tone !== 'error') : xs).slice(-2), { id, tone, title, body, ms }]);
      window.setTimeout(() => dismiss(id), ms);
    },
    [dismiss],
  );
  return { items, push, dismiss };
}

/* ------------------------------------------------------------------ fields */

interface FieldProps {
  id: string;
  name: string;
  label: string;
  value: string;
  error?: string;
  valid?: boolean;
  required?: boolean;
  type?: string;
  textarea?: boolean;
  shake: number;
  staticLabel?: boolean;
  autoComplete?: string;
  inputMode?: 'text' | 'email' | 'tel';
  min?: string;
  max?: number;
  hint?: ReactNode;
  onChange: (v: string) => void;
  onBlur: () => void;
}

function Field(p: FieldProps) {
  const reduce = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const errId = `${p.id}-err`;
  const hintId = `${p.id}-hint`;

  // Shake the field when an invalid submit happens while it has an error.
  useEffect(() => {
    if (!p.shake || !p.error || reduce || !scope.current) return;
    animate(scope.current, { x: [0, -9, 9, -6, 6, -2, 0] }, { duration: 0.45, ease: 'easeOut' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.shake]);

  const common = {
    id: p.id,
    name: p.name,
    value: p.value,
    placeholder: ' ',
    required: p.required,
    'aria-invalid': p.error ? true : undefined,
    'aria-describedby': [p.error ? errId : null, p.hint ? hintId : null].filter(Boolean).join(' ') || undefined,
    autoComplete: p.autoComplete,
    onBlur: p.onBlur,
    className: 'field__input',
  } as const;

  return (
    <div ref={scope} className={`field ${p.textarea ? 'field--area' : ''} ${p.staticLabel ? 'field--static' : ''} ${p.error ? 'is-invalid' : ''} ${p.valid ? 'is-valid' : ''}`}>
      <div className="field__box">
        {p.textarea ? (
          <textarea {...common} rows={4} maxLength={p.max} onChange={(e) => p.onChange(e.target.value)} />
        ) : (
          <input {...common} type={p.type ?? 'text'} inputMode={p.inputMode} min={p.min} maxLength={p.max} onChange={(e) => p.onChange(e.target.value)} />
        )}
        <label htmlFor={p.id} className="field__label">
          {p.label}
          {p.required ? <span className="text-gold-400" aria-hidden> *</span> : <span className="field__opt"> (optional)</span>}
        </label>
        <span className="field__bar" aria-hidden />
        <AnimatePresence>
          {p.valid && (
            <motion.span
              key="ok"
              className="field__tick"
              aria-hidden
              initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.3, rotate: -40 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 22 }}
            >
              <Check className="size-3.5" strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div className="field__meta">
        <div id={errId} className="min-w-0 flex-1" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {p.error && (
              <motion.p
                key={p.error}
                className="field__error"
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: reduce ? 0 : 0.22, ease: EASE }}
              >
                {p.error}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
        {p.hint && !p.error && (
          <span id={hintId} className="field__hint">
            {p.hint}
          </span>
        )}
      </div>
    </div>
  );
}

function ChipGroup({
  legend,
  name,
  value,
  options,
  onChange,
  layoutId,
}: {
  legend: string;
  name: string;
  value: string;
  options: { value: string; label: string; tone: string }[];
  onChange: (v: string) => void;
  layoutId: string;
}) {
  const reduce = useReducedMotion();
  const uid = useId();
  return (
    <fieldset className="chipset">
      <legend className="mb-2 text-sm text-silver-200">
        {legend} <span className="field__opt">(optional)</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <label key={o.value} className={`chip chip--${o.tone} ${on ? 'is-on' : ''}`} htmlFor={`${uid}-${o.value}`}>
              <input id={`${uid}-${o.value}`} type="radio" name={name} value={o.value} checked={on} onChange={() => onChange(o.value)} className="sr-only" />
              {on && (
                <motion.span
                  layoutId={layoutId}
                  className="chip__bg"
                  aria-hidden
                  transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 34 }}
                />
              )}
              <span className="relative">{o.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Consent({ id, checked, error, shake, onChange }: { id: string; checked: boolean; error?: string; shake: number; onChange: (v: boolean) => void }) {
  const reduce = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  useEffect(() => {
    if (!shake || !error || reduce || !scope.current) return;
    animate(scope.current, { x: [0, -8, 8, -5, 5, 0] }, { duration: 0.4 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shake]);
  return (
    <div ref={scope}>
      <label htmlFor={id} className={`consent ${error ? 'is-invalid' : ''}`}>
        <input
          id={id}
          name="consent"
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="consent__input"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          required
        />
        <span className="consent__box" aria-hidden>
          <svg viewBox="0 0 16 16">
            <motion.path
              d="M3.5 8.5l3 3 6-7"
              initial={false}
              animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
              transition={{ duration: reduce ? 0 : 0.28, ease: EASE }}
            />
          </svg>
        </span>
        <span className="text-sm leading-snug text-silver-400">
          I agree to be contacted about this request and have read the{' '}
          <a href={withBase('/privacy/')} className="text-silver-100 underline decoration-gold-400/50 underline-offset-2 hover:decoration-gold-400">
            privacy notice (draft)
          </a>
          .<span className="text-gold-400" aria-hidden> *</span>
        </span>
      </label>
      <div id={`${id}-err`} aria-live="polite">
        <AnimatePresence initial={false}>
          {error && (
            <motion.p className="field__error mt-1.5 pl-8" initial={reduce ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ success */

function SuccessCard({ kind, name, refId, onAgain }: { kind: FormKind; name: string; refId?: number; onAgain: () => void }) {
  const reduce = useReducedMotion();
  const heading = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    // The card is shorter than the form: bring it into view if the swap left it above the fold.
    const r = box.current?.getBoundingClientRect();
    if (r && (r.top < 90 || r.bottom > window.innerHeight)) box.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }, [reduce]);
  const first = name.trim().split(/\s+/)[0] ?? '';
  const sparks = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const r = 70 + (i % 3) * 16;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, d: (i % 4) * 0.03, gold: i % 3 !== 0 };
  });
  return (
    <motion.div
      ref={box}
      className="success"
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.55, ease: EASE }}
    >
      <div className="success__mark" aria-hidden>
        {!reduce &&
          sparks.map((s, i) => (
            <motion.span
              key={i}
              className={`success__spark ${s.gold ? 'is-gold' : ''}`}
              initial={{ x: 0, y: 0, scale: 0.4, opacity: 0 }}
              animate={{ x: s.x, y: s.y, scale: [0.4, 1, 0.2], opacity: [0, 1, 0] }}
              transition={{ duration: 0.9, delay: 0.35 + s.d, ease: 'easeOut' }}
            />
          ))}
        <svg viewBox="0 0 64 64" className="relative size-20">
          <motion.circle
            cx="32"
            cy="32"
            r="28"
            className="success__ring"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduce ? 0 : 0.6, ease: EASE }}
          />
          <motion.path
            d="M20 33l8 8 16-17"
            className="success__check"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : 0.45, ease: EASE }}
          />
        </svg>
      </div>
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: reduce ? 0 : 0.55, duration: 0.5, ease: EASE }}
        className="text-center"
      >
        <h3 ref={heading} tabIndex={-1} className="text-h3 outline-none">
          {first ? `Thanks, ${first}.` : 'Thanks.'} {kind === 'demo' ? 'Your demo request is in.' : 'Your message is in.'}
        </h3>
        {/* TODO-CONFIRM: response time promise (none stated until the client confirms one). */}
        <p className="mx-auto mt-2 max-w-sm text-sm text-silver-400">
          {kind === 'demo' ? 'We will reply by email to confirm a time that works.' : 'We will reply by email.'}
          {refId ? (
            <>
              {' '}
              Reference <span className="num text-silver-200">#{refId}</span>.
            </>
          ) : null}
        </p>
        <button type="button" className="btn btn-ghost btn-sm mt-6" onClick={onAgain}>
          <RotateCcw className="size-4" aria-hidden /> {kind === 'demo' ? 'Book another' : 'Send another'}
        </button>
      </motion.div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ form */

const INTEREST_OPTS = [
  { value: 'trade', label: 'Trade', tone: 'trade' },
  { value: 'tech', label: 'Tech', tone: 'tech' },
  { value: 'ai', label: 'AI', tone: 'ai' },
  { value: 'general', label: 'Not sure yet', tone: 'gold' },
];
// TODO-CONFIRM: demo availability windows and the time zone they are offered in.
const SLOT_OPTS = [
  { value: 'morning', label: 'Morning', tone: 'gold' },
  { value: 'afternoon', label: 'Afternoon', tone: 'gold' },
  { value: 'evening', label: 'Evening', tone: 'gold' },
];

const emptyValues = (kind: FormKind, interest = ''): Values =>
  kind === 'demo'
    ? { name: '', email: '', phone: '', company: '', interest, preferredDate: '', preferredSlot: '', message: '', consent: false }
    : { name: '', email: '', company: '', interest, message: '', consent: false };

const draftKey = (k: FormKind) => `tta-form-draft-${k}`;

function LeadForm({ kind, sourcePage, toast, presetInterest }: { kind: FormKind; sourcePage: string; toast: ReturnType<typeof useToasts>['push']; presetInterest?: string }) {
  const reduce = useReducedMotion();
  const uid = useId();
  const [values, setValues] = useState<Values>(() => emptyValues(kind, presetInterest));
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'fallback'>('idle');
  const [shake, setShake] = useState(0);
  const [refId, setRefId] = useState<number>();
  const [tz, setTz] = useState('');
  const [minDate, setMinDate] = useState<string>();
  const hp = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    try {
      setTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {
      /* ignore */
    }
    setMinDate(todayLocal());
    // Restore details kept after a failed send.
    try {
      const saved = localStorage.getItem(draftKey(kind));
      if (saved) {
        setValues((v) => ({ ...v, ...(JSON.parse(saved) as Values), consent: false }));
        toast('info', 'We kept your unsent details', 'They were saved in this browser when our server could not be reached.');
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const set = (k: string, v: string | boolean) => {
    const next = { ...values, [k]: v };
    setValues(next);
    if (touched[k] || errors[k]) setErrors((e) => ({ ...e, [k]: validateField(kind, k, next) }));
  };
  const blur = (k: string) => {
    setTouched((t) => ({ ...t, [k]: true }));
    setErrors((e) => ({ ...e, [k]: validateField(kind, k, values) }));
  };
  const isValid = (k: string) => !!touched[k] && !errors[k] && typeof values[k] === 'string' && (values[k] as string).trim() !== '';
  const str = (k: string) => (typeof values[k] === 'string' ? (values[k] as string) : '');

  const payload = (): Values => ({
    ...values,
    website: hp.current?.value ?? '',
    timezone: kind === 'demo' ? tz : '',
    sourcePage,
  });

  async function send() {
    const errs = validateAll(kind, values);
    setTouched(Object.fromEntries(FIELDS[kind].map((f) => [f, true])));
    setErrors(errs);
    if (Object.keys(errs).length) {
      setShake((s) => s + 1);
      const first = FIELDS[kind].find((f) => errs[f]);
      if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      toast('error', 'Please check the highlighted fields', `${Object.keys(errs).length} field${Object.keys(errs).length > 1 ? 's need' : ' needs'} attention.`);
      return;
    }
    setStatus('submitting');
    const res = await submitLead(kind, payload());
    if (res.ok) {
      try {
        localStorage.removeItem(draftKey(kind));
      } catch {
        /* ignore */
      }
      setRefId(res.id);
      setStatus('success');
      toast('success', kind === 'demo' ? 'Demo request sent' : 'Message sent', 'We will reply by email.');
      return;
    }
    if (res.reason === 'validation') {
      setErrors(res.fields);
      setShake((s) => s + 1);
      setStatus('idle');
      toast('error', res.message);
      return;
    }
    if (res.reason === 'rate_limited') {
      setStatus('idle');
      toast('error', 'Please wait a moment', `${res.message} (about ${Math.ceil(res.retryAfter / 60)} min)`);
      return;
    }
    // Server unreachable or failing: keep the details here and offer another route.
    try {
      const { consent: _c, ...rest } = values;
      localStorage.setItem(draftKey(kind), JSON.stringify(rest));
    } catch {
      /* ignore */
    }
    setStatus('fallback');
    toast('error', 'Could not send right now', 'Your details are kept in this browser. Try again, or email them to us.');
  }

  const reset = () => {
    setValues(emptyValues(kind, presetInterest));
    setTouched({});
    setErrors({});
    setStatus('idle');
  };

  if (status === 'success') return <SuccessCard kind={kind} name={str('name')} refId={refId} onAgain={reset} />;

  const mailto = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent(kind === 'demo' ? 'Demo request' : 'Website enquiry')}&body=${encodeURIComponent(summarise(kind, { ...values, timezone: tz }))}`;
  const msgMax = kind === 'demo' ? 2000 : 4000;
  const msgLen = str('message').length;
  const f = (k: string) => `${uid}-${k}`;

  return (
    <form
      ref={formRef}
      action={ENDPOINT[kind]}
      method="post"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (status !== 'submitting') void send();
      }}
      className="lead-form"
      aria-describedby={`${uid}-req`}
    >
      <p id={`${uid}-req`} className="text-xs text-mist">
        Fields marked <span className="text-gold-400">*</span> are required.
      </p>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Field id={f('name')} name="name" label="Your name" required autoComplete="name" max={120} value={str('name')} error={errors.name} valid={isValid('name')} shake={shake} onChange={(v) => set('name', v)} onBlur={() => blur('name')} />
        <Field id={f('email')} name="email" label="Email" type="email" inputMode="email" required autoComplete="email" max={254} value={str('email')} error={errors.email} valid={isValid('email')} shake={shake} onChange={(v) => set('email', v)} onBlur={() => blur('email')} />
        {kind === 'demo' && (
          <Field id={f('phone')} name="phone" label="Phone" type="tel" inputMode="tel" autoComplete="tel" max={32} value={str('phone')} error={errors.phone} valid={isValid('phone')} shake={shake} onChange={(v) => set('phone', v)} onBlur={() => blur('phone')} />
        )}
        <Field id={f('company')} name="company" label="Company" autoComplete="organization" max={120} value={str('company')} error={errors.company} valid={isValid('company')} shake={shake} onChange={(v) => set('company', v)} onBlur={() => blur('company')} />
      </div>

      <ChipGroup legend={kind === 'demo' ? 'What would you like to see?' : 'What is it about?'} name="interest" value={str('interest')} options={INTEREST_OPTS} onChange={(v) => set('interest', v)} layoutId={`${kind}-interest`} />

      {kind === 'demo' && (
        <div className="grid items-start gap-x-4 sm:grid-cols-2">
          <Field id={f('date')} name="preferredDate" label="Preferred date" type="date" staticLabel min={minDate} value={str('preferredDate')} error={errors.preferredDate} valid={isValid('preferredDate')} shake={shake} onChange={(v) => set('preferredDate', v)} onBlur={() => blur('preferredDate')} />
          <div className="pt-1">
            <ChipGroup legend="Preferred time" name="preferredSlot" value={str('preferredSlot')} options={SLOT_OPTS} onChange={(v) => set('preferredSlot', v)} layoutId={`${kind}-slot`} />
            <p className="mt-2 text-xs text-mist">{tz ? `Your time zone: ${tz}. ` : ''}We confirm the exact time by email.</p>
          </div>
        </div>
      )}

      <Field
        id={f('message')}
        name="message"
        label={kind === 'demo' ? 'Anything we should know?' : 'Your message'}
        textarea
        required={kind === 'contact'}
        max={msgMax}
        value={str('message')}
        error={errors.message}
        valid={kind === 'contact' && isValid('message')}
        shake={shake}
        onChange={(v) => set('message', v)}
        onBlur={() => blur('message')}
        hint={<span className={`num ${msgLen > msgMax * 0.9 ? 'text-gold-300' : ''}`}>{msgLen}/{msgMax}</span>}
      />

      {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
      <div className="hp" aria-hidden="true">
        <label>
          Website
          <input ref={hp} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <input type="hidden" name="sourcePage" value={sourcePage} />
      {kind === 'demo' && <input type="hidden" name="timezone" value={tz} />}

      <Consent id={f('consent')} checked={values.consent === true} error={errors.consent} shake={shake} onChange={(v) => set('consent', v)} />

      <AnimatePresence initial={false}>
        {status === 'fallback' && (
          <motion.div
            key="fallback"
            className="fallback"
            role="alert"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.4, ease: EASE }}
          >
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-gold-400" aria-hidden />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-silver-50">Our form server is not answering right now.</p>
              <p className="mt-1 text-sm text-silver-400">Nothing is lost: your details are kept in this browser. Try again in a moment, or send them by email instead.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="submit" className="btn btn-ghost btn-sm">
                  <RotateCcw className="size-4" aria-hidden /> Try again
                </button>
                {/* TODO-CONFIRM: real contact email (placeholder address in lib/site.ts). */}
                <a href={mailto} className="btn btn-ghost btn-sm">
                  <Mail className="size-4" aria-hidden /> Email it instead
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-primary submit-btn" disabled={status === 'submitting'} aria-busy={status === 'submitting'}>
          <AnimatePresence mode="popLayout" initial={false}>
            {status === 'submitting' ? (
              <motion.span key="busy" className="inline-flex items-center gap-2" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
                <span className="spinner" aria-hidden /> Sending…
              </motion.span>
            ) : (
              <motion.span key="idle" className="inline-flex items-center gap-2" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
                {kind === 'demo' ? <CalendarClock className="size-4" aria-hidden /> : <MessageSquare className="size-4" aria-hidden />}
                {kind === 'demo' ? 'Request a demo' : 'Send message'}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
        <p className="text-xs text-mist">No spam. We only use these details to reply.</p>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ tabs */

export default function ContactForms({ initial = 'demo', sourcePage = '/' }: { initial?: FormKind; sourcePage?: string }) {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<FormKind>(initial);
  const [presetInterest, setPresetInterest] = useState<string>();
  const toasts = useToasts();
  const uid = useId();
  const tabs: { k: FormKind; label: string; icon: ReactNode }[] = [
    { k: 'demo', label: 'Book a demo', icon: <CalendarClock className="size-4" aria-hidden /> },
    { k: 'contact', label: 'Send a message', icon: <MessageSquare className="size-4" aria-hidden /> },
  ];

  // Deep links: ?form=contact, ?interest=ai, and the no-JS fallback's ?error=… redirects.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const form = q.get('form');
    if (form === 'demo' || form === 'contact') setTab(form);
    const interest = q.get('interest');
    if (interest && ['trade', 'tech', 'ai', 'general'].includes(interest)) setPresetInterest(interest);
    const err = q.get('error');
    if (err === 'validation') toasts.push('error', 'Some details were missing', 'Please complete the form below and send it again.');
    if (err === 'server') toasts.push('error', 'We could not save that', 'Please try again in a moment.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = tab === 'demo' ? 'contact' : 'demo';
    setTab(next);
    document.getElementById(`${uid}-tab-${next}`)?.focus();
  };

  return (
    <div className="forms card catchlight p-5 sm:p-7">
      <div role="tablist" aria-label="Choose a form" className="tabs" onKeyDown={onKey}>
        {tabs.map((t) => {
          const on = t.k === tab;
          return (
            <button
              key={t.k}
              id={`${uid}-tab-${t.k}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`${uid}-panel`}
              tabIndex={on ? 0 : -1}
              onClick={() => setTab(t.k)}
              className={`tabs__btn ${on ? 'is-on' : ''}`}
            >
              {on && <motion.span layoutId={`${uid}-tabpill`} className="tabs__pill" aria-hidden transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className="relative inline-flex items-center gap-2">
                {t.icon}
                {t.label}
              </span>
            </button>
          );
        })}
      </div>

      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${tab}`} className="mt-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab + (presetInterest ?? '')}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: tab === 'demo' ? -24 : 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: tab === 'demo' ? 24 : -24 }}
            transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
          >
            <LeadForm kind={tab} sourcePage={sourcePage} toast={toasts.push} presetInterest={presetInterest} />
          </motion.div>
        </AnimatePresence>
      </div>
      <Toaster items={toasts.items} dismiss={toasts.dismiss} />
    </div>
  );
}
