import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/seed";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { jalaliToIsoDate } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const url = new URL(req.url);
    const from = jalaliToIsoDate(url.searchParams.get("from") || "");
    const to = jalaliToIsoDate(url.searchParams.get("to") || "");
    const params: any[] = [];
    const where: string[] = [];
    if (from) {
      params.push(from);
      where.push(`(created_at AT TIME ZONE 'Asia/Tehran')::date >= $${params.length}::date`);
    }
    if (to) {
      params.push(to);
      where.push(`(created_at AT TIME ZONE 'Asia/Tehran')::date <= $${params.length}::date`);
    }
    const sql = `SELECT c.*, u.name AS user_name FROM cost_records c LEFT JOIN users u ON u.id = c.user_id
      ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY c.created_at DESC, c.id DESC LIMIT 300`;
    const res = await db.query(sql, params);
    const sums = await db.query(
      `SELECT kind, COALESCE(SUM(total),0)::float8 AS total, COUNT(*)::int AS count
       FROM cost_records ${where.length ? "WHERE " + where.join(" AND ") : ""} GROUP BY kind`,
      params
    );
    const summary: Record<string, { total: number; count: number }> = {};
    for (const s of sums.rows as any[]) summary[s.kind] = { total: Number(s.total), count: Number(s.count) };
    return ok({ rows: res.rows, summary });
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = await requireUser();
    const body = await readJson(req);
    const db = await getDb();
    const settings = await getSettings(db);

    if (body.simulationId && (body.kind === "baseline" || body.kind === "optimized")) {
      const simRes = await db.query("SELECT * FROM simulations WHERE id = $1", [num(body.simulationId)]);
      if (!simRes.rows.length) return Response.json({ ok: false, message: "شبیه‌سازی یافت نشد." }, { status: 404 });
      const sim = simRes.rows[0] as any;
      const total = body.kind === "baseline" ? Number(sim.baseline_cost) : Number(sim.optimized_cost);
      const rec = await db.query(
        `INSERT INTO cost_records (kind, distance, vehicles_count, total, simulation_id, note, user_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [
          body.kind,
          Number(sim.total_distance),
          Number(sim.vehicles_used),
          total,
          num(body.simulationId),
          body.kind === "baseline" ? "هزینه واقعی خودکار (خط پایه)" : "هزینه بهینه شبیه‌سازی",
          user.id,
        ]
      );
      await logAudit(db, { entity: "cost", entityId: rec.rows[0].id, action: "create", newData: rec.rows[0], userId: user.id });
      return ok(rec.rows[0], 201);
    }

    if (body.simulationId && body.kind === "auto") {
      const simRes = await db.query(
        `SELECT COALESCE(SUM(cost),0)::float8 AS total, COALESCE(SUM(distance + return_distance),0)::float8 AS distance,
                COALESCE(SUM(duration),0)::float8 AS duration, COUNT(*)::int AS routes
         FROM simulation_routes WHERE simulation_id = $1`,
        [num(body.simulationId)]
      );
      const s = simRes.rows[0] as any;
      if (!s || Number(s.routes) === 0) {
        return Response.json({ ok: false, message: "برای این شبیه‌سازی مسیری ثبت نشده است." }, { status: 404 });
      }
      const total = Number(s.total);
      const rec = await db.query(
        `INSERT INTO cost_records (kind, distance, vehicles_count, total, simulation_id, note, user_id)
         VALUES ('auto',$1,$2,$3,$4,$5,$6) RETURNING *`,
        [s.distance, s.routes, total, num(body.simulationId), body.note || "محاسبه خودکار هزینه از مسیرهای شبیه‌سازی", user.id]
      );
      await logAudit(db, { entity: "cost", entityId: rec.rows[0].id, action: "create", newData: rec.rows[0], userId: user.id });
      return ok(rec.rows[0], 201);
    }

    const distance = num(body.distance);
    const costPerKm = num(body.cost_per_km);
    const tolls = num(body.tolls);
    const stopCost = num(body.stop_cost);
    const extras = num(body.extras);
    const fixed = num(body.vehicle_fixed);
    const vehiclesCount = Math.max(1, num(body.vehicles_count, 1));
    if (distance <= 0 && fixed <= 0) {
      return Response.json({ ok: false, message: "مسافت یا هزینه ثابت را وارد کنید." }, { status: 400 });
    }
    const total = fixed + distance * costPerKm + tolls + stopCost + extras;
    const rec = await db.query(
      `INSERT INTO cost_records (kind, vehicle_fixed, distance, cost_per_km, tolls, stops, extras, vehicles_count, total, note, user_id)
       VALUES ('manual',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        fixed,
        distance,
        costPerKm,
        tolls,
        stopCost,
        extras,
        vehiclesCount,
        total,
        body.note || "محاسبه دستی هزینه واقعی",
        user.id,
      ]
    );
    await logAudit(db, { entity: "cost", entityId: rec.rows[0].id, action: "create", newData: rec.rows[0], userId: user.id });
    return ok({ ...rec.rows[0], unit: settings.currency }, 201);
  });
}
