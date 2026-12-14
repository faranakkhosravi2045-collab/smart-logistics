import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const res = await db.query(
      `SELECT v.*,
        (SELECT COUNT(*)::int FROM trips t WHERE t.vehicle_id = v.id) AS trips_count,
        (SELECT COALESCE(SUM(distance),0)::float8 FROM trips t WHERE t.vehicle_id = v.id) AS total_distance,
        (SELECT COALESCE(SUM(cost),0)::float8 FROM trips t WHERE t.vehicle_id = v.id) AS total_cost
       FROM vehicles v ORDER BY v.id ASC`
    );
    return ok(res.rows);
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = await requireUser();
    const body = await readJson(req);
    const db = await getDb();
    const code = String(body.code || "").trim();
    const name = String(body.name || "").trim();
    if (!code || !name) return Response.json({ ok: false, message: "شناسه و نام خودرو الزامی است." }, { status: 400 });
    if (num(body.capacity_weight) <= 0) return Response.json({ ok: false, message: "ظرفیت وزنی نامعتبر است." }, { status: 400 });
    const res = await db.query(
      `INSERT INTO vehicles (code, name, type, capacity_weight, capacity_volume, fixed_cost, cost_per_km, avg_speed, traffic_speed, status, driver_name, driver_phone)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        code,
        name,
        body.type || "وانت",
        num(body.capacity_weight),
        num(body.capacity_volume),
        num(body.fixed_cost),
        num(body.cost_per_km),
        num(body.avg_speed) || 45,
        num(body.traffic_speed) || 30,
        body.status || "active",
        body.driver_name || null,
        body.driver_phone || null,
      ]
    );
    const vehicle = res.rows[0];
    await logAudit(db, { entity: "vehicle", entityId: vehicle.id, action: "create", newData: vehicle, userId: user.id });
    return ok(vehicle, 201);
  });
}
