import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";
import { reconnecting } from "./reconnect";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// The same settings as FiveStudy's pool (its artifacts/api-server/src/db.ts).
const poolMax = Number.parseInt(process.env.PG_POOL_MAX ?? "", 10);
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: poolMax > 0 ? poolMax : 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10_000,
});

// Node stops the whole server on an "error" event nobody listens to, and the database closing an idle
// connection is one. The pool drops the dead connection by itself; it only needs somebody listening.
pool.on("error", (err) => {
  console.error("Database connection lost (a new one is opened when needed):", err.message);
});
// The same for a connection lent out to a transaction, whose next query then fails and is reported there.
pool.on("connect", (client) => {
  client.on("error", () => {});
});

export const db = drizzle(pool, { schema });

/** pool.query that survives a connection the database closed. Only for statements that are safe to run twice. */
export function query<R extends pg.QueryResultRow = any>(text: string, values?: unknown[]): Promise<pg.QueryResult<R>> {
  return reconnecting(() => pool.query<R>(text, values));
}

export * from "./reconnect";
export * from "./schema";
