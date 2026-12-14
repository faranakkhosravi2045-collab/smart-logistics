import { getDb } from "@/lib/db";
import { guard, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return guard(async () => {
    const db = await getDb();
    const migrations = await db.query("SELECT version, name, applied_at FROM schema_migrations ORDER BY version ASC");
    return ok({
      status: "ok",
      database: "PostgreSQL (PGlite) — persistent on disk",
      migrations: migrations.rows,
    });
  });
}
