import { requireUser } from "@/lib/auth";
import { guard, ok } from "@/lib/http";
import { getDb, query } from "@/lib/db";
import { getSettings } from "@/lib/seed";
import { toJalaliDate, faNum } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export async function GET() {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const settings = await getSettings(db);

    const warehouse = await queryOneWarehouse(db);

    const [
      stores,
      orders,
      pending,
      delivered,
      inv,
      activeVehicles,
      tripsDone,
      distance,
      tripsCost,
      manualCost,
      lastSim,
      costCompare,
      dailyOrders,
      costOverTime,
      fleetPerf,
      flow,
      capacity,
      lowStock,
      delayed,
    ] = await Promise.all([
      db.query("SELECT COUNT(*)::int AS c FROM stores WHERE is_active = TRUE"),
      db.query("SELECT COUNT(*)::int AS c FROM orders WHERE status <> 'cancelled'"),
      db.query("SELECT COUNT(*)::int AS c FROM orders WHERE status IN ('registered','pending')"),
      db.query("SELECT COUNT(*)::int AS c FROM orders WHERE status = 'delivered'"),
      db.query("SELECT COALESCE(SUM(qty - reserved_qty),0)::float8 AS q FROM inventory"),
      db.query("SELECT COUNT(*)::int AS c FROM vehicles WHERE status = 'active'"),
      db.query("SELECT COUNT(*)::int AS c FROM trips WHERE finished_at IS NOT NULL"),
      db.query("SELECT COALESCE(SUM(distance),0)::float8 AS d FROM trips"),
      db.query("SELECT COALESCE(SUM(cost),0)::float8 AS c FROM trips"),
      db.query("SELECT COALESCE(SUM(total),0)::float8 AS c FROM cost_records WHERE kind = 'manual'"),
      db.query("SELECT optimized_cost, total_distance, created_at FROM simulations ORDER BY id DESC LIMIT 1"),
      db.query(
        `SELECT id, created_at, baseline_cost, optimized_cost, priority_mode FROM simulations ORDER BY id DESC LIMIT 6`
      ),
      db.query(
        `SELECT (created_at AT TIME ZONE 'Asia/Tehran')::date AS d, COUNT(*)::int AS c FROM orders
         WHERE created_at >= now() - interval '14 days' GROUP BY 1`
      ),
      db.query(
        `SELECT (created_at AT TIME ZONE 'Asia/Tehran')::date AS d, SUM(cost)::float8 AS c FROM trips
         WHERE created_at >= now() - interval '14 days' GROUP BY 1`
      ),
      db.query(
        `SELECT v.id, v.name, COUNT(t.id)::int AS trips, COALESCE(SUM(t.distance),0)::float8 AS distance,
                COALESCE(SUM(t.cost),0)::float8 AS cost
         FROM vehicles v LEFT JOIN trips t ON t.vehicle_id = v.id
         GROUP BY v.id, v.name ORDER BY distance DESC`
      ),
      db.query(
        `SELECT (created_at AT TIME ZONE 'Asia/Tehran')::date AS d, tx_type, SUM(qty)::float8 AS q
         FROM inventory_transactions
         WHERE created_at >= now() - interval '14 days' AND tx_type IN ('in','out')
         GROUP BY 1,2`
      ),
      db.query(
        `SELECT sr.route_index, sr.load_weight, sr.load_volume, sr.vehicle_snapshot->>'name' AS vname,
                sr.vehicle_snapshot->>'capacity_weight' AS cw, sr.vehicle_snapshot->>'capacity_volume' AS cv
         FROM simulation_routes sr JOIN simulations s ON s.id = sr.simulation_id
         WHERE s.id = (SELECT id FROM simulations ORDER BY id DESC LIMIT 1)`
      ),
      db.query(
        `SELECT p.name, i.qty - i.reserved_qty AS available, p.min_stock FROM inventory i JOIN products p ON p.id = i.product_id
         WHERE i.qty - i.reserved_qty < p.min_stock ORDER BY (i.qty - i.reserved_qty) ASC LIMIT 5`
      ),
      db.query(
        `SELECT st.name, ss.delay_minutes FROM simulation_stops ss
         JOIN stores st ON st.id = ss.store_id
         JOIN simulations s ON s.id = ss.simulation_id
         WHERE ss.delay_minutes > 0 AND s.id = (SELECT id FROM simulations ORDER BY id DESC LIMIT 1) LIMIT 5`
      ),
    ]);

    const manualByDay = await db.query(
      `SELECT (created_at AT TIME ZONE 'Asia/Tehran')::date AS d, SUM(total)::float8 AS c
       FROM cost_records WHERE kind = 'manual' AND created_at >= now() - interval '14 days' GROUP BY 1`
    );

    const dayKeys = buildDayKeys(14);
    const dayKey = (d: any) =>
      d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10);
    const mapByDay = <T extends { d: string | Date; [k: string]: any }>(rows: T[]) => {
      const m = new Map<string, T>();
      for (const r of rows) m.set(dayKey(r.d), r);
      return m;
    };
    const ordersByDay = mapByDay(dailyOrders.rows as any[]);
    const tripsByDay = mapByDay(costOverTime.rows as any[]);
    const manualByDayMap = mapByDay(manualByDay.rows as any[]);
    const flowMap = new Map<string, { in: number; out: number }>();
    for (const r of flow.rows as any[]) {
      const key = dayKey(r.d);
      const cur = flowMap.get(key) || { in: 0, out: 0 };
      if (r.tx_type === "in") cur.in += Number(r.q);
      else cur.out += Number(r.q);
      flowMap.set(key, cur);
    }

    const costSeries = dayKeys.map((k) => ({
      label: `${faNum(toJalaliDate(k.date).jm)}/${faNum(toJalaliDate(k.date).jd)}`,
      cost:
        Number(tripsByDay.get(k.iso)?.c || 0) + Number(manualByDayMap.get(k.iso)?.c || 0),
      orders: Number(ordersByDay.get(k.iso)?.c || 0),
      inbound: Number(flowMap.get(k.iso)?.in || 0),
      outbound: Number(flowMap.get(k.iso)?.out || 0),
    }));

    const capacityRows = (capacity.rows as any[]).map((r, i) => {
      const cw = Number(r.cw || 0);
      const cv = Number(r.cv || 0);
      const wp = cw > 0 ? (Number(r.load_weight) / cw) * 100 : 0;
      const vp = cv > 0 ? (Number(r.load_volume) / cv) * 100 : 0;
      return {
        name: r.vname || `مسیر ${i + 1}`,
        weightPct: Math.min(100, Math.round(wp)),
        volumePct: Math.min(100, Math.round(vp)),
        usedWeight: Number(r.load_weight),
        capacityWeight: cw,
        usedVolume: Number(r.load_volume),
        capacityVolume: cv,
      };
    });

    const last = lastSim.rows[0] as any;

    return ok({
      stats: {
        stores: (stores.rows[0] as any).c,
        orders: (orders.rows[0] as any).c,
        pending: (pending.rows[0] as any).c,
        delivered: (delivered.rows[0] as any).c,
        inventory: Number((inv.rows[0] as any).q),
        vehicles: (activeVehicles.rows[0] as any).c,
        trips: (tripsDone.rows[0] as any).c,
        distance: Number((distance.rows[0] as any).d),
        totalCost: Number((tripsCost.rows[0] as any).c) + Number((manualCost.rows[0] as any).c),
        lastSimCost: last ? Number(last.optimized_cost) : 0,
        lastSimDistance: last ? Number(last.total_distance) : 0,
        lastSimDate: last?.created_at || null,
      },
      costCompare: (costCompare.rows as any[]).reverse().map((s) => ({
        id: s.id,
        name: `${faNum(toJalaliDate(s.created_at).jm)}/${faNum(toJalaliDate(s.created_at).jd)}`,
        baseline: Number(s.baseline_cost),
        optimized: Number(s.optimized_cost),
      })),
      costSeries,
      fleetPerformance: (fleetPerf.rows as any[]).map((r) => ({
        name: r.name,
        trips: Number(r.trips),
        distance: Number(r.distance),
        cost: Number(r.cost),
        avgCost: Number(r.trips) > 0 ? Number(r.cost) / Number(r.trips) : 0,
      })),
      capacity: capacityRows,
      lowStock: (lowStock.rows as any[]).map((r) => ({
        name: r.name,
        available: Number(r.available),
        min: Number(r.min_stock),
      })),
      delayed: (delayed.rows as any[]).map((r) => ({
        name: r.name,
        delay: Number(r.delay_minutes),
      })),
      warehouse,
      currency: settings.currency,
    });
  });
}

async function queryOneWarehouse(db: any) {
  const res = await db.query("SELECT * FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
  return res.rows[0] || null;
}

function buildDayKeys(n: number): { date: Date; iso: string }[] {
  const out: { date: Date; iso: string }[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    // use Tehran calendar day
    const p = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
    out.push({ date: d, iso: p });
  }
  return out;
}
