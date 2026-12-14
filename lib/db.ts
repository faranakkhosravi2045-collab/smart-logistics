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

export function getDb(): Promise<any> {
  if (globalThis.__slDb) return Promise.resolve(globalThis.__slDb);
  if (!globalThis.__slDbPromise) {
    globalThis.__slDbPromise = (async () => {
      const t0 = Date.now();
      const dir = process.env.PGLITE_DIR || "./data/pgdata";
      const dataDir = path.resolve(process.cwd(), dir);
      console.log("[db] init start", dataDir);
      const db = await PGlite.create(dataDir, { relaxedDurability: true });
      console.log("[db] engine up", Date.now() - t0, "ms");
      await db.exec(SCHEMA_SQL);
      await ensureSettings(db);
      await seedIfEmpty(db);
      globalThis.__slDb = db;
      console.log("[db] ready in", Date.now() - t0, "ms");
      return db;
    })().catch((e) => {
      globalThis.__slDbPromise = undefined;
      console.error("[db] init failed", e);
      throw e;
    });
  }
  return globalThis.__slDbPromise;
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
