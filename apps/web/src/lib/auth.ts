import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { nextCookies } from 'better-auth/next-js';
import { Pool } from 'pg';

type MemoryDb = Record<string, unknown[]>;
const globalForAuth = globalThis as unknown as { __authDb?: MemoryDb; __authPool?: Pool };

/**
 * With DATABASE_URL (Postgres, e.g. Neon) accounts are stored permanently.
 * Without it, accounts live in server memory, which is fine for local work and
 * for the one-click demo account but is lost when a serverless instance restarts.
 */
export const hasDatabase = Boolean(process.env.DATABASE_URL);

function createDatabase() {
  if (hasDatabase) {
    globalForAuth.__authPool ??= new Pool({ connectionString: process.env.DATABASE_URL });
    return globalForAuth.__authPool;
  }
  globalForAuth.__authDb ??= { user: [], session: [], account: [], verification: [] };
  return memoryAdapter(globalForAuth.__authDb);
}

const extraOrigins = (process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const auth = betterAuth({
  database: createDatabase(),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: [process.env.BETTER_AUTH_URL, ...extraOrigins].filter((o): o is string => Boolean(o)),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    // Keeps people signed in across serverless restarts when no database is set.
    cookieCache: { enabled: true, maxAge: 60 * 60 * 24 * 7 },
  },
  plugins: [nextCookies()],
});
