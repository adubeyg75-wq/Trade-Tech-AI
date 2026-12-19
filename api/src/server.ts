import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { createApp, parseOrigins } from './app.js';
import { openNodeDb } from './db/node.js';
import { createLeadStore } from './db/store.js';

/** Local / Node runtime: SQLite file via better-sqlite3 (migrations run on start). */
const { db, sqlite } = openNodeDb();
const app = createApp({
  store: createLeadStore(db),
  adminToken: process.env.ADMIN_TOKEN,
  allowedOrigins: parseOrigins(process.env.ALLOWED_ORIGINS),
  siteUrl: process.env.SITE_URL,
  getIp: (c) => {
    try {
      return getConnInfo(c).remote.address;
    } catch {
      return undefined;
    }
  },
});

const port = Number(process.env.PORT ?? 8787);
const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`[api] listening on http://localhost:${info.port}  (admin view: /admin${process.env.ADMIN_TOKEN ? '' : ', disabled until ADMIN_TOKEN is set'})`);
});

const shutdown = () =>
  server.close(() => {
    sqlite.close();
    process.exit(0);
  });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
