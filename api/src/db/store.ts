import { and, count, desc, eq, type SQL } from 'drizzle-orm';
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import * as schema from './schema.js';
import { leads, type Lead, type LeadKind, type LeadStatus, type NewLead } from './schema.js';

/** Any Drizzle SQLite database: better-sqlite3 locally (sync) or Cloudflare D1 (async). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyDb = BaseSQLiteDatabase<'sync' | 'async', any, typeof schema>;

export interface LeadStore {
  create(lead: NewLead): Promise<Lead>;
  list(q: { kind?: LeadKind; status?: LeadStatus; limit: number; offset: number }): Promise<{ total: number; items: Lead[] }>;
  setStatus(id: number, status: LeadStatus): Promise<Lead | undefined>;
}

export function createLeadStore(db: AnyDb): LeadStore {
  return {
    async create(lead) {
      const rows = await db.insert(leads).values(lead).returning();
      const row = rows[0];
      if (!row) throw new Error('Insert returned no row');
      return row;
    },
    async list({ kind, status, limit, offset }) {
      const conds: SQL[] = [];
      if (kind) conds.push(eq(leads.kind, kind));
      if (status) conds.push(eq(leads.status, status));
      const where = conds.length ? and(...conds) : undefined;
      const items = await db.select().from(leads).where(where).orderBy(desc(leads.createdAt), desc(leads.id)).limit(limit).offset(offset);
      const totals = await db.select({ n: count() }).from(leads).where(where);
      return { total: totals[0]?.n ?? 0, items };
    },
    async setStatus(id, status) {
      const rows = await db.update(leads).set({ status }).where(eq(leads.id, id)).returning();
      return rows[0];
    },
  };
}
