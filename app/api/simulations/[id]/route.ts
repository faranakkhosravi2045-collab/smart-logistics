import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { roadGeometry, storeGeometry } from "@/lib/routing";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    await requireUser();
    const { id } = await params;
    const db = await getDb();
    const simRes = await db.query(
      "SELECT s.*, u.name AS user_name FROM simulations s LEFT JOIN users u ON u.id = s.user_id WHERE s.id = $1",
      [id]
    );
    if (!simRes.rows.length) return Response.json({ ok: false, message: "شبیه‌سازی یافت نشد." }, { status: 404 });
    const sim = { ...(simRes.rows[0] as any) };

    const routesRes = await db.query(
      `SELECT sr.*, v.name AS vehicle_name, v.code AS vehicle_code
       FROM simulation_routes sr LEFT JOIN vehicles v ON v.id = sr.vehicle_id
       WHERE sr.simulation_id = $1 ORDER BY sr.route_index ASC`,
      [id]
    );
    const stopsRes = await db.query(
      `SELECT ss.*, st.name AS store_name, st.lat, st.lng
       FROM simulation_stops ss JOIN stores st ON st.id = ss.store_id
       WHERE ss.simulation_id = $1 ORDER BY ss.route_id ASC, ss.stop_order ASC`,
      [id]
    );
    const geoRes = await db.query("SELECT route_id, geometry FROM route_geometries WHERE simulation_id = $1", [id]);
    const ordersRes = await db.query(
      `SELECT o.id, o.number, o.status, s.name AS store_name, s.code AS store_code,
        (SELECT COALESCE(SUM(oi.qty),0)::float8 FROM order_items oi WHERE oi.order_id = o.id) AS qty
       FROM simulation_orders so JOIN orders o ON o.id = so.order_id JOIN stores s ON s.id = o.store_id
       WHERE so.simulation_id = $1 ORDER BY o.id`,
      [id]
    );
    const deliveredRes = await db.query(
      `SELECT d.order_id FROM deliveries d JOIN simulation_orders so ON so.order_id = d.order_id
       WHERE so.simulation_id = $1`,
      [id]
    );
    const deliveredSet = new Set((deliveredRes.rows as any[]).map((r) => Number(r.order_id)));

    const geoMap: Record<number, [number, number][]> = {};
    for (const g of geoRes.rows as any[]) geoMap[g.route_id] = g.geometry || [];

    const whRow = await db.query("SELECT lat, lng FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
    const wh = whRow.rows[0] as any;

    const routes: any[] = [];
    for (const r of routesRes.rows as any[]) {
      const stops = (stopsRes.rows as any[])
        .filter((s) => s.route_id === r.id)
        .map((s) => ({ ...s, order_ids: s.order_ids || [], delivered: (s.order_ids || []).every((x: number) => deliveredSet.has(Number(x))) }));
      let geometry: [number, number][] | undefined = geoMap[r.id];
      if (!geometry && wh && stops.length) {
        try {
          const geo = await roadGeometry([
            { lat: Number(wh.lat), lng: Number(wh.lng) },
            ...stops.map((s) => ({ lat: Number(s.lat), lng: Number(s.lng) })),
            { lat: Number(wh.lat), lng: Number(wh.lng) },
          ]);
          if (geo?.coordinates?.length) {
            geometry = geo.coordinates;
            await storeGeometry(db, Number(id), r.id, geometry, Number(r.distance), Number(r.duration));
          }
        } catch {
          geometry = undefined;
        }
      }
      routes.push({ ...r, stops, geometry: geometry || [] });
    }

    const simParams = sim.params || {};
    return ok({
      ...sim,
      routes,
      orders: (ordersRes.rows as any[]).map((o) => ({ ...o, delivered: deliveredSet.has(Number(o.id)) })),
      scenarios: simParams.scenarios || [],
      unassigned: simParams.unassigned || [],
      warning: simParams.warning || null,
    });
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const db = await getDb();
    const simRes = await db.query("SELECT * FROM simulations WHERE id = $1", [id]);
    if (!simRes.rows.length) return Response.json({ ok: false, message: "شبیه‌سازی یافت نشد." }, { status: 404 });
    const del = await db.query(
      `SELECT COUNT(*)::int AS c FROM deliveries d JOIN simulation_orders so ON so.order_id = d.order_id WHERE so.simulation_id = $1`,
      [id]
    );
    if ((del.rows[0] as any).c > 0) {
      return Response.json(
        { ok: false, message: "این شبیه‌سازی دارای تحویل ثبت‌شده است و قابل حذف نیست." },
        { status: 409 }
      );
    }
    await db.query("DELETE FROM trips WHERE simulation_id = $1", [id]);
    await db.query("DELETE FROM simulations WHERE id = $1", [id]);
    await logAudit(db, { entity: "simulation", entityId: id, action: "delete", oldData: simRes.rows[0], userId: user.id });
    return ok({ deleted: true });
  });
}
