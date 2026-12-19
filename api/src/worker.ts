import { drizzle } from 'drizzle-orm/d1';
import { createApp, parseOrigins } from './app.js';
import * as schema from './db/schema.js';
import { createLeadStore, type AnyDb } from './db/store.js';

/**
 * Cloudflare Workers entry (D1). Deploy with wrangler (see README → Deploy). Not used by `npm run dev`.
 * Bindings: DB (D1 database), secrets ADMIN_TOKEN; vars ALLOWED_ORIGINS, SITE_URL.
 */
export interface Env {
  DB: Parameters<typeof drizzle>[0];
  ADMIN_TOKEN?: string;
  ALLOWED_ORIGINS?: string;
  SITE_URL?: string;
}

let app: ReturnType<typeof createApp> | undefined;

export default {
  fetch(request: Request, env: Env, ctx: unknown) {
    app ??= createApp({
      store: createLeadStore(drizzle(env.DB, { schema }) as unknown as AnyDb),
      adminToken: env.ADMIN_TOKEN,
      allowedOrigins: parseOrigins(env.ALLOWED_ORIGINS),
      siteUrl: env.SITE_URL,
    });
    return app.fetch(request, env, ctx as never);
  },
};
