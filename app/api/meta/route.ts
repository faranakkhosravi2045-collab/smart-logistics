import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/seed";
import { guard, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return guard(async () => {
    const user = await requireUser();
    const db = await getDb();
    const settings = await getSettings(db);
    const wh = await db.query("SELECT * FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
    return ok({ user, settings, warehouse: wh.rows[0] || null });
  });
}
