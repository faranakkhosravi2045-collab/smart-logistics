import { requireAdmin, requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSettings, DEFAULT_SETTINGS } from "@/lib/seed";
import { guard, ok, readJson, num } from "@/lib/http";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const NUMERIC_KEYS = new Set([
  "service_time",
  "stop_cost",
  "toll_cost",
  "traffic_factor",
  "max_stops",
  "max_delay",
  "cost_weight",
  "time_weight",
  "time_value_per_min",
  "default_warehouse_id",
]);

export async function GET() {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const settings = await getSettings(db);
    const warehouses = await db.query("SELECT id, code, name, lat, lng, is_default FROM warehouses ORDER BY is_default DESC, id ASC");
    return ok({ settings, warehouses: warehouses.rows });
  });
}

export async function PUT(req: Request) {
  return guard(async () => {
    const user = await requireAdmin();
    const body = await readJson(req);
    const db = await getDb();
    const old = await getSettings(db);
    const updates: Record<string, any> = {};
    for (const [key, raw] of Object.entries(body || {})) {
      if (!(key in DEFAULT_SETTINGS)) continue;
      if (NUMERIC_KEYS.has(key)) {
        const n = num(raw, Number(DEFAULT_SETTINGS[key]));
        if (!Number.isFinite(n)) continue;
        updates[key] = key === "max_stops" || key === "max_delay" || key === "service_time" ? Math.round(n) : n;
      } else {
        updates[key] = typeof raw === "object" ? raw : String(raw ?? "");
      }
    }
    if ("cost_weight" in updates || "time_weight" in updates) {
      const cw = Number(updates.cost_weight ?? old.cost_weight);
      const tw = Number(updates.time_weight ?? old.time_weight);
      if (cw < 0 || tw < 0 || cw + tw <= 0) {
        return Response.json({ ok: false, message: "مجموع وزن هزینه و زمان باید مثبت باشد." }, { status: 400 });
      }
    }
    for (const [key, value] of Object.entries(updates)) {
      await db.query(
        "INSERT INTO settings (key, value) VALUES ($1,$2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()",
        [key, JSON.stringify(value)]
      );
    }
    await logAudit(db, {
      entity: "settings",
      entityId: "system",
      action: "settings",
      oldData: old,
      newData: updates,
      userId: user.id,
    });
    return ok(await getSettings(db));
  });
}
