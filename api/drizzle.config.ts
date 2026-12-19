import { defineConfig } from 'drizzle-kit';

// `npm run db:generate -w api` writes SQL migrations to ./drizzle (used by local SQLite and by D1).
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_FILE ?? './data/tradetechai.db' },
});
