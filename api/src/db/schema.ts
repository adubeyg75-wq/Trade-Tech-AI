import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * One table for every inbound lead: demo bookings (kind = 'demo') and contact messages (kind = 'contact').
 * Works on local SQLite (better-sqlite3) and Cloudflare D1 with the same migrations (./drizzle).
 * Privacy: no IP address or user agent is stored. Rate limiting keeps IPs in memory only.
 */
export const LEAD_KINDS = ['demo', 'contact'] as const;
export const LEAD_STATUSES = ['new', 'contacted', 'closed', 'spam'] as const;
export const INTERESTS = ['trade', 'tech', 'ai', 'general'] as const;
export const SLOTS = ['morning', 'afternoon', 'evening'] as const;

export const leads = sqliteTable(
  'leads',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    kind: text('kind', { enum: LEAD_KINDS }).notNull(),
    status: text('status', { enum: LEAD_STATUSES }).notNull().default('new'),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    company: text('company'),
    interest: text('interest', { enum: INTERESTS }).notNull().default('general'),
    message: text('message'),
    preferredDate: text('preferred_date'), // YYYY-MM-DD, demo only
    preferredSlot: text('preferred_slot', { enum: SLOTS }), // demo only
    timezone: text('timezone'),
    consent: integer('consent', { mode: 'boolean' }).notNull(),
    sourcePage: text('source_page'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [index('leads_created_idx').on(t.createdAt), index('leads_kind_status_idx').on(t.kind, t.status)],
);

export type Lead = typeof leads.$inferSelect;
export type NewLead = typeof leads.$inferInsert;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type LeadKind = (typeof LEAD_KINDS)[number];
