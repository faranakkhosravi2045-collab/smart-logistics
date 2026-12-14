import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok } from "@/lib/http";
import { roadGeometry, storeGeometry } from "@/lib/routing";
import { routeColor } from "@/lib/colors";

export const dynamic = "force-dynamic";

export async function GET() {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const wh = await db.query("SELECT * FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
    const warehouse = wh.rows[0] || null;
    const stores = await db.query("SELECT * FROM stores WHERE is_active = TRUE ORDER BY id ASC");

    const last = await db.query(
      `SELECT s.*, u.name AS user_name FROM simulations s LEFT JOIN users u ON u.id = s.user_id
       ORDER BY s.id DESC LIMIT 1`
    );
    const sim = last.rows[0] as any;

    let routes: any[] = [];
    if (sim) {
      const routesRes = await db.query(
        `SELECT sr.*, v.name AS vehicle_name, v.code AS vehicle_code
         FROM simulation_routes sr LEFT JOIN vehicles v ON v.id = sr.vehicle_id
         WHERE sr.simulation_id = $1 ORDER BY sr.route_index ASC`,
        [sim.id]
      );
      const stopsRes = await db.query(
        `SELECT ss.*, st.name AS store_name, st.lat, st.lng
         FROM simulation_stops ss JOIN stores st ON st.id = ss.store_id
         WHERE ss.simulation_id = $1 ORDER BY ss.route_id ASC, ss.stop_order ASC`,
        [sim.id]
      );
      const geoRes = await db.query("SELECT route_id, geometry FROM route_geometries WHERE simulation_id = $1", [sim.id]);
      const geoMap: Record<number, [number, number][]> = {};
      for (const g of geoRes.rows as any[]) geoMap[g.route_id] = g.geometry || [];

      routes = await Promise.all(
        (routesRes.rows as any[]).map(async (r, i) => {
          const stops = (stopsRes.rows as any[])
            .filter((s) => s.route_id === r.id)
            .map((s) => ({
              ...s,
              order_ids: s.order_ids || [],
              lat: Number(s.lat),
              lng: Number(s.lng),
            }));
          let geometry: [number, number][] | undefined = geoMap[r.id];
          if (!geometry && warehouse && stops.length) {
            try {
              const geo = await roadGeometry([
                { lat: Number(warehouse.lat), lng: Number(warehouse.lng) },
                ...stops.map((s) => ({ lat: s.lat, lng: s.lng })),
                { lat: Number(warehouse.lat), lng: Number(warehouse.lng) },
              ]);
              if (geo?.coordinates?.length) {
                geometry = geo.coordinates;
                await storeGeometry(db, sim.id, r.id, geometry, Number(r.distance), Number(r.duration));
              }
            } catch {
              geometry = undefined;
            }
          }
          return {
            ...r,
            color: routeColor(i),
            stops,
            geometry: geometry || [],
          };
        })
      );
    }

    const activeVehicles = await db.query("SELECT * FROM vehicles WHERE status = 'active' ORDER BY id ASC");
    const vehicles = routes.length
      ? routes.map((r, i) => {
          const lastStop = r.stops[r.stops.length - 1];
          return {
            id: r.vehicle_id,
            name: r.vehicle_name,
            code: r.vehicle_code,
            color: routeColor(i),
            location: lastStop ? [lastStop.lat, lastStop.lng] : [Number(warehouse?.lat || 35.7219), Number(warehouse?.lng || 51.3347)],
            routeName: `مسیر ${r.route_index} — ${r.stops.length} توقف`,
          };
        })
      : (activeVehicles.rows as any[]).map((v, i) => ({
          id: v.id,
          name: v.name,
          code: v.code,
          color: routeColor(i),
          location: [Number(warehouse?.lat || 35.7219), Number(warehouse?.lng || 51.3347)],
          routeName: "در انبار — بدون مسیر فعال",
        }));

    return ok({
      warehouse,
      stores: stores.rows,
      simulation: sim
        ? {
            id: sim.id,
            created_at: sim.created_at,
            total_distance: Number(sim.total_distance),
            total_duration: Number(sim.total_duration),
            optimized_cost: Number(sim.optimized_cost),
            routing_engine: sim.routing_engine,
            is_sample: sim.is_sample,
          }
        : null,
      routes,
      vehicles,
    });
  });
}
