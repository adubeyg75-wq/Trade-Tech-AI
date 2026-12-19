import { z } from 'zod';
import { INTERESTS, LEAD_STATUSES, SLOTS } from './db/schema.js';

/**
 * Request validation (zod). The website mirrors these rules for inline validation
 * (web/src/lib/formRules.ts); the server is the source of truth.
 */

const trimmed = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : undefined));

/** HTML form posts send checkboxes as "on" and every value as a string. */
const consent = z.preprocess(
  (v) => v === true || v === 'true' || v === 'on' || v === '1',
  z.literal(true, { error: 'Please agree so we can contact you about this request.' }),
);

const name = trimmed(120).min(2, 'Please enter your name.');
const email = z.string().trim().toLowerCase().pipe(z.email('Please enter a valid email address.')).pipe(z.string().max(254));
const phone = z
  .string()
  .trim()
  .max(32)
  .optional()
  .transform((v) => (v ? v : undefined))
  .refine((v) => v === undefined || /^\+?[0-9 ()-]{7,20}$/.test(v), 'Use digits, spaces and an optional leading +.');

const isoDate = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))
  .refine((v) => v === undefined || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))), 'Pick a valid date.')
  .refine((v) => {
    if (!v) return true;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    // Allow "yesterday" in UTC so visitors ahead of UTC (e.g. India) can pick their own today.
    return Date.parse(`${v}T00:00:00Z`) >= today.getTime() - 86_400_000;
  }, 'Pick a date from today onwards.');

const emptyToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);

export const demoSchema = z.object({
  name,
  email,
  phone,
  company: optionalText(120),
  interest: z.preprocess(emptyToUndefined, z.enum(INTERESTS, { error: 'Pick what you want to see.' }).default('general')),
  preferredDate: isoDate,
  preferredSlot: z.preprocess(emptyToUndefined, z.enum(SLOTS).optional()),
  timezone: optionalText(64),
  message: optionalText(2000),
  consent,
  sourcePage: optionalText(200),
});

export const contactSchema = z.object({
  name,
  email,
  company: optionalText(120),
  interest: z.preprocess(emptyToUndefined, z.enum(INTERESTS).default('general')),
  message: trimmed(4000).min(10, 'Tell us a little more (at least 10 characters).'),
  consent,
  sourcePage: optionalText(200),
});

export const statusSchema = z.object({ status: z.enum(LEAD_STATUSES) });

export const listQuerySchema = z.object({
  kind: z.enum(['demo', 'contact']).optional(),
  status: z.enum(LEAD_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

export type DemoInput = z.infer<typeof demoSchema>;
export type ContactInput = z.infer<typeof contactSchema>;

/** Flatten zod issues to { field: firstMessage } for the form's inline errors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Honeypot field name. Real visitors never see or fill it. */
export const HONEYPOT_FIELD = 'website';
