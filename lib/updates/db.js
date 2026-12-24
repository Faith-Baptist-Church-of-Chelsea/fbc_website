// Real Postgres in production; an embedded one on your own computer.
// The setting is UPDATES_DATABASE_URL, not DATABASE_URL: on this site DATABASE_URL is the
// painting page's database and is shared with Preview builds. Contacts must stay
// Production-only, so a Preview build has no database here and refuses to run.
import { SCHEMA } from './schema.js';

async function connect() {
  const url = process.env.UPDATES_DATABASE_URL;
  if (url) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    await pool.query(SCHEMA);
    return {
      query: async (sql, params) => (await pool.query(sql, params)).rows,
      async tx(fn) {
        const client = await pool.connect();
        try {
          await client.query('begin');
          const out = await fn(async (sql, params) => (await client.query(sql, params)).rows);
          await client.query('commit');
          return out;
        } catch (error) {
          await client.query('rollback');
          throw error;
        } finally {
          client.release();
        }
      },
    };
  }
  if (process.env.VERCEL) throw new Error('UPDATES_DATABASE_URL is required on Vercel');
  const { PGlite } = await import('@electric-sql/pglite');
  const { mkdirSync } = await import('node:fs');
  const dir = process.env.PGLITE_DIR || '.data';
  mkdirSync(dir, { recursive: true });
  const db = await PGlite.create(`${dir}/db`);
  await db.exec(SCHEMA);
  return {
    query: async (sql, params) => (await db.query(sql, params)).rows,
    tx: (fn) => db.transaction((t) => fn(async (sql, params) => (await t.query(sql, params)).rows)),
    close: () => db.close(),
  };
}

const ready = () => (globalThis.__db ??= connect().catch((e) => { globalThis.__db = null; throw e; }));
export const query = async (sql, params = []) => (await ready()).query(sql, params);
export const tx = async (fn) => (await ready()).tx(fn);
export const close = async () => (await ready()).close?.();
