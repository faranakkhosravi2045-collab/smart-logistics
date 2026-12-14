import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return guard(async () => {
    const user = await requireUser();
    const body = await readJson(req);
    const db = await getDb();
    const simulationId = num(body.simulationId);
    if (!simulationId) return Response.json({ ok: false, message: "شناسه شبیه‌سازی لازم است." }, { status: 400 });
    const simRes = await db.query("SELECT * FROM simulations WHERE id = $1", [simulationId]);
    if (!simRes.rows.length) return Response.json({ ok: false, message: "شبیه‌سازی یافت نشد." }, { status: 404 });
    const routesRes = await db.query(
      "SELECT COALESCE(SUM(cost),0)::float8 AS total, COALESCE(SUM(distance + return_distance),0)::float8 AS distance, COUNT(*)::int AS routes FROM simulation_routes WHERE simulation_id = $1",
      [simulationId]
    );
    const r = routesRes.rows[0] as any;
    const rec = await db.query(
      `INSERT INTO cost_records (kind, distance, vehicles_count, total, simulation_id, note, user_id)
       VALUES ('auto',$1,$2,$3,$4,$5,$6) RETURNING *`,
      [r.distance, r.routes, r.total, simulationId, "محاسبه خودکار هزینه از مسیرهای شبیه‌سازی", user.id]
    );
    await logAudit(db, { entity: "cost", entityId: rec.rows[0].id, action: "create", newData: rec.rows[0], userId: user.id });
    return ok(rec.rows[0], 201);
  });
}
