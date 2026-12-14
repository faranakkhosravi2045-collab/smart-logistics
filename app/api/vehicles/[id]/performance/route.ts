import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    await requireUser();
    const { id } = await params;
    const db = await getDb();
    const vehicle = await db.query("SELECT * FROM vehicles WHERE id = $1", [id]);
    if (!vehicle.rows.length) return Response.json({ ok: false, message: "خودرو یافت نشد." }, { status: 404 });
    const trips = await db.query(
      `SELECT t.*, s.title AS simulation_title,
        (SELECT COUNT(*)::int FROM simulation_stops ss WHERE ss.simulation_id = t.simulation_id) AS stops_total
       FROM trips t LEFT JOIN simulations s ON s.id = t.simulation_id
       WHERE t.vehicle_id = $1 ORDER BY t.created_at DESC`,
      [id]
    );
    const agg = await db.query(
      `SELECT COUNT(*)::int AS trips, COALESCE(SUM(distance),0)::float8 AS distance,
              COALESCE(SUM(duration),0)::float8 AS duration, COALESCE(SUM(cost),0)::float8 AS cost,
              COALESCE(AVG(cost),0)::float8 AS avg_cost, COALESCE(SUM(stores_count),0)::int AS stores_served
       FROM trips WHERE vehicle_id = $1`,
      [id]
    );
    return ok({ vehicle: vehicle.rows[0], trips: trips.rows, summary: agg.rows[0] });
  });
}
