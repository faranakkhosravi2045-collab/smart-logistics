import { PGlite } from "@electric-sql/pglite";
import path from "path";
import { SCHEMA_SQL } from "./schema";
import { ensureSettings, seedIfEmpty } from "./seed";

declare global {
  // eslint-disable-next-line no-var
  var __slDb: PGlite | undefined;
  // eslint-disable-next-line no-var
  var __slDbPromise: Promise<PGlite> | undefined;
}

export async function getDb(): Promise<any> {
  if (global.__slDb) return global.__slDb;
  if (!global.__slDbPromise) {
    global.__slDbPromise = (async () => {
      const dir = process.env.PGLITE_DIR || "./data/pgdata";
      const dataDir = path.resolve(/* turbopackIgnore: true */ process.cwd(), dir);
      const db = new PGlite(dataDir);
      await db.exec(SCHEMA_SQL);
      await ensureSettings(db);
      await seedIfEmpty(db);
      global.__slDb = db;
      console.log("[db] PostgreSQL ready at", dataDir);
      return db;
    })().catch((e) => {
      global.__slDbPromise = undefined;
      throw e;
    });
  }
  return global.__slDbPromise;
}

export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const db = await getDb();
  const res = await db.query(sql, params);
  return res.rows as T[];
}

export async function queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}
