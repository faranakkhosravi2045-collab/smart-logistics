import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/seed";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { roadMatrix, roadGeometry } from "@/lib/routing";
import { solveVrp, modeWeights, parseClock, minutesToClock } from "@/lib/vrp";
import type { VrpStop, VrpVehicle, VrpRoute } from "@/lib/vrp";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const limit = Math.min(200, Number(new URL(req.url).searchParams.get("limit") || 100));
    const res = await db.query(
      `SELECT s.*, u.name AS user_name,
        (SELECT COUNT(*)::int FROM simulation_routes r WHERE r.simulation_id = s.id) AS routes_count
       FROM simulations s LEFT JOIN users u ON u.id = s.user_id
       ORDER BY s.id DESC LIMIT ${limit}`
    );
    return ok(res.rows);
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = await requireUser();
    const body = await readJson(req);
    const db = await getDb();
    const settings = await getSettings(db);

    const orderIds: number[] = Array.isArray(body.orderIds)
      ? ([...new Set(body.orderIds.map((x: any) => num(x)).filter(Boolean))] as number[])
      : [];
    if (!orderIds.length) {
      return Response.json({ ok: false, message: "حداقل یک سفارش برای شبیه‌سازی انتخاب کنید." }, { status: 400 });
    }

    const mode = ["cost", "time", "balanced"].includes(body.mode) ? body.mode : "balanced";
    const weights = modeWeights(mode, num(body.costWeight, 0.6), num(body.timeWeight, 0.4));
    const departureTime = String(body.departureTime || settings.work_start || "08:00");
    const serviceTime = Math.max(1, num(body.serviceTime, Number(settings.service_time || 10)));
    const trafficMode = body.trafficMode === "traffic" ? "traffic" : "normal";
    const maxStops = Math.max(1, num(body.maxStops, Number(settings.max_stops || 20)));
    const maxDelay = Math.max(0, num(body.maxDelay, Number(settings.max_delay || 60)));
    const stopCost = num(settings.stop_cost, 20000);
    const timeValue = num(settings.time_value_per_min, 5000);

    const wh = await db.query("SELECT * FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
    const warehouse = wh.rows[0] as any;
    if (!warehouse) return Response.json({ ok: false, message: "انبار مرکزی تعریف نشده است." }, { status: 400 });

    const vehiclesRes = await db.query("SELECT * FROM vehicles WHERE status = 'active' ORDER BY id ASC");
    if (!vehiclesRes.rows.length) {
      return Response.json({ ok: false, message: "خودروی فعالی تعریف نشده است." }, { status: 400 });
    }

    const ordersRes = await db.query(
      `SELECT o.id, o.number, o.priority, o.status, s.id AS store_id, s.name AS store_name, s.lat, s.lng,
              s.window_start, s.window_end,
              COALESCE(SUM(oi.qty * oi.unit_weight),0)::float8 AS weight,
              COALESCE(SUM(oi.qty * oi.unit_volume),0)::float8 AS volume,
              COALESCE(SUM(oi.qty),0)::float8 AS qty
       FROM orders o JOIN stores s ON s.id = o.store_id
       JOIN order_items oi ON oi.order_id = o.id
       WHERE o.id IN (${orderIds.join(",")}) AND o.status IN ('registered','pending','approved','ready')
       GROUP BY o.id, s.id`,
      []
    );
    if (!ordersRes.rows.length) {
      return Response.json({ ok: false, message: "هیچ سفارش واجد شرایطی انتخاب نشده است." }, { status: 400 });
    }

    // group orders by store so each store is visited once per route
    const grouped = new Map<number, any[]>();
    for (const r of ordersRes.rows as any[]) {
      const arr = grouped.get(r.store_id) || [];
      arr.push(r);
      grouped.set(r.store_id, arr);
    }
    const stops: VrpStop[] = [...grouped.entries()]
      .map(([storeId, arr]) => ({
        storeId,
        name: arr[0].store_name,
        lat: Number(arr[0].lat),
        lng: Number(arr[0].lng),
        weight: arr.reduce((a, r) => a + Number(r.weight), 0),
        volume: arr.reduce((a, r) => a + Number(r.volume), 0),
        windowStart: parseClock(arr[0].window_start, 480),
        windowEnd: parseClock(arr[0].window_end, 1020),
        priority: Math.min(...arr.map((r) => (r.priority === "high" ? 0 : r.priority === "normal" ? 1 : 2))),
        serviceTime,
        orderIds: arr.map((r) => r.id),
      }))
      .sort((a, b) => a.priority - b.priority);

    const vehicles: VrpVehicle[] = (vehiclesRes.rows as any[]).map((v) => ({
      id: v.id,
      name: v.name,
      code: v.code,
      capacityWeight: Number(v.capacity_weight),
      capacityVolume: Number(v.capacity_volume),
      fixedCost: Number(v.fixed_cost),
      costPerKm: Number(v.cost_per_km),
      speed: trafficMode === "traffic" ? Number(v.traffic_speed) : Number(v.avg_speed),
    }));

    const points = [{ lat: Number(warehouse.lat), lng: Number(warehouse.lng) }, ...stops.map((s) => ({ lat: s.lat, lng: s.lng }))];
    const matrix = await roadMatrix(points);

    const opts = {
      startTime: parseClock(departureTime, 480),
      serviceTime,
      maxStops,
      maxDelay,
      mode: mode as "cost" | "time" | "balanced",
      costWeight: weights.costWeight,
      timeWeight: weights.timeWeight,
      timeValuePerMin: timeValue,
      stopCost,
    };

    const result = solveVrp(stops, vehicles, matrix.distances, opts);

    // scenario comparison (real re-solve with different weights)
    const scenarioDefs: { mode: "cost" | "time" | "balanced"; label: string; cw: number; tw: number }[] = [
      { mode: "cost", label: "اولویت هزینه", cw: 1, tw: 0 },
      { mode: "time", label: "اولویت زمان", cw: 0, tw: 1 },
      { mode: "balanced", label: "حالت متعادل", cw: weights.costWeight, tw: weights.timeWeight },
    ];
    const scenarios = [];
    for (const sc of scenarioDefs) {
      const r =
        sc.mode === mode
          ? result
          : solveVrp(stops, vehicles, matrix.distances, { ...opts, costWeight: sc.cw, timeWeight: sc.tw, mode: sc.mode });
      scenarios.push({
        mode: sc.mode,
        label: sc.label,
        cost: Math.round(r.optimizedCost),
        duration: Math.round(r.totalDuration),
        savingPct: Math.round(r.savingPct * 100) / 100,
        vehicles: r.routes.length,
      });
    }

    const totalDistance = result.totalDistance / 1000;
    const totalDuration = result.totalDuration;
    const delaysCount = result.delays.length;
    const servedStores = new Set(result.routes.flatMap((r) => r.stops.map((s) => stops[s].storeId))).size;

    const params = {
      serviceTime,
      trafficMode,
      maxStops,
      maxDelay,
      stopCost,
      costWeight: weights.costWeight,
      timeWeight: weights.timeWeight,
      scenarios,
      unassigned: result.unassigned,
      routingEngine: matrix.engine,
      warning: matrix.note || null,
      algorithm: "Savings + 2-Opt / Or-Opt",
    };

    const snapshot = {
      note: "تصویر لحظه اجرا؛ تغییرات بعدی ناوگان و سفارش‌ها اثر گذشته را عوض نمی‌کند",
      warehouse: { id: warehouse.id, name: warehouse.name, lat: Number(warehouse.lat), lng: Number(warehouse.lng) },
      vehicles: vehiclesRes.rows.map((v: any) => ({
        id: v.id,
        name: v.name,
        code: v.code,
        capacity_weight: Number(v.capacity_weight),
        capacity_volume: Number(v.capacity_volume),
        fixed_cost: Number(v.fixed_cost),
        cost_per_km: Number(v.cost_per_km),
        avg_speed: Number(v.avg_speed),
        traffic_speed: Number(v.traffic_speed),
      })),
      stores: stops.map((s) => ({ id: s.storeId, name: s.name, lat: s.lat, lng: s.lng })),
      orders: ordersRes.rows.map((r: any) => ({ id: r.id, number: r.number, qty: Number(r.qty), weight: Number(r.weight) })),
    };

    const title = String(body.title || "").trim() || `شبیه‌سازی ${new Date().toLocaleDateString("fa-IR")}`;

    const simRes = await db.query(
      `INSERT INTO simulations (title, priority_mode, cost_weight, time_weight, routing_engine, distance_mode, departure_time,
        service_time, traffic_mode, total_distance, total_duration, baseline_cost, optimized_cost, saving_pct, vehicles_used,
        stores_covered, orders_count, delays_count, params, snapshot, is_sample, user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19::jsonb,$20::jsonb,FALSE,$21) RETURNING *`,
      [
        title,
        mode,
        weights.costWeight,
        weights.timeWeight,
        matrix.engine,
        matrix.engine === "osrm" ? "road" : "estimated",
        departureTime,
        serviceTime,
        trafficMode,
        totalDistance,
        totalDuration,
        result.baselineCost,
        result.optimizedCost,
        result.savingPct,
        result.routes.length,
        servedStores,
        ordersRes.rows.length,
        delaysCount,
        JSON.stringify(params),
        JSON.stringify(snapshot),
        user.id,
      ]
    );
    const simulation = simRes.rows[0] as any;

    for (const id of orderIds) {
      await db.query(
        "INSERT INTO simulation_orders (simulation_id, order_id) VALUES ($1,$2) ON CONFLICT DO NOTHING",
        [simulation.id, id]
      );
    }

    const routeOut: any[] = [];
    for (let ri = 0; ri < result.routes.length; ri++) {
      const route = result.routes[ri];
      const vehicle = vehicles.find((v) => v.id === route.vehicleId)!;
      const routeRes = await db.query(
        `INSERT INTO simulation_routes (simulation_id, route_index, vehicle_id, vehicle_snapshot, distance, return_distance,
          duration, return_duration, cost, load_weight, load_volume, stops_count)
         VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [
          simulation.id,
          ri + 1,
          route.vehicleId,
          JSON.stringify({
            name: vehicle.name,
            code: vehicle.code,
            capacity_weight: vehicle.capacityWeight,
            capacity_volume: vehicle.capacityVolume,
            fixed_cost: vehicle.fixedCost,
            cost_per_km: vehicle.costPerKm,
          }),
          route.distance / 1000,
          route.returnDistance / 1000,
          route.duration,
          route.returnDuration,
          route.cost,
          route.loadWeight,
          route.loadVolume,
          route.stops.length,
        ]
      );
      const routeId = routeRes.rows[0].id;

      const stopsOut: any[] = [];
      let prevNode = 0;
      for (let si = 0; si < route.stops.length; si++) {
        const stopIdx = route.stops[si];
        const st = stops[stopIdx];
        const legMeters = matrix.distances[prevNode][stopIdx + 1];
        const legKm = legMeters / 1000;
        const legMin = (legKm / vehicle.speed) * 60;
        const arrival = route.arrivals[si];
        const delay = route.delays[si];
        await db.query(
          `INSERT INTO simulation_stops (simulation_id, route_id, stop_order, store_id, order_ids, distance_from_prev,
            duration_from_prev, arrival_time, window_start, window_end, delay_minutes, is_served)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,TRUE)`,
          [
            simulation.id,
            routeId,
            si + 1,
            st.storeId,
            `{${st.orderIds.join(",")}}`,
            legKm,
            legMin,
            minutesToClock(arrival),
            minutesToClock(st.windowStart),
            minutesToClock(st.windowEnd),
            delay,
          ]
        );
        stopsOut.push({
          stop_order: si + 1,
          store_id: st.storeId,
          store_name: st.name,
          order_ids: st.orderIds,
          distance_from_prev: legKm,
          duration_from_prev: legMin,
          arrival_time: minutesToClock(arrival),
          window_start: minutesToClock(st.windowStart),
          window_end: minutesToClock(st.windowEnd),
          delay_minutes: delay,
          is_served: true,
          lat: st.lat,
          lng: st.lng,
        });
        prevNode = stopIdx + 1;
      }

      const geometryPoints = [
        { lat: Number(warehouse.lat), lng: Number(warehouse.lng) },
        ...route.stops.map((s) => ({ lat: stops[s].lat, lng: stops[s].lng })),
        { lat: Number(warehouse.lat), lng: Number(warehouse.lng) },
      ];
      let geometry: [number, number][] | null = null;
      try {
        const geo = await roadGeometry(geometryPoints);
        if (geo?.coordinates?.length) {
          geometry = geo.coordinates;
          await db.query(
            "INSERT INTO route_geometries (simulation_id, route_id, geometry, distance, duration) VALUES ($1,$2,$3::jsonb,$4,$5)",
            [simulation.id, routeId, JSON.stringify(geometry), route.distance / 1000, route.duration]
          );
        }
      } catch {
        geometry = null;
      }

      await db.query(
        `INSERT INTO trips (vehicle_id, simulation_id, route_index, distance, duration, cost, stores_count, is_sample, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE,now())`,
        [
          route.vehicleId,
          simulation.id,
          ri + 1,
          route.distance / 1000,
          route.duration,
          route.cost,
          route.stops.length,
        ]
      );

      routeOut.push({
        route_index: ri + 1,
        vehicle_id: route.vehicleId,
        vehicle_name: vehicle.name,
        vehicle_code: vehicle.code,
        distance: route.distance / 1000,
        return_distance: route.returnDistance / 1000,
        duration: route.duration,
        return_duration: route.returnDuration,
        cost: route.cost,
        load_weight: route.loadWeight,
        load_volume: route.loadVolume,
        stops_count: route.stops.length,
        stops: stopsOut,
        geometry,
      });
    }

    await logAudit(db, {
      entity: "simulation",
      entityId: simulation.id,
      action: "simulation",
      newData: {
        mode,
        orders: orderIds.length,
        cost: result.optimizedCost,
        baseline: result.baselineCost,
        savingPct: result.savingPct,
      },
      userId: user.id,
    });

    return ok(
      {
        ...simulation,
        routes: routeOut,
        orders: ordersRes.rows.map((r: any) => ({ id: r.id, number: r.number, store_name: r.store_name, qty: Number(r.qty) })),
        scenarios,
        unassigned: result.unassigned,
        delays: result.delays,
        baseline_cost: result.baselineCost,
        optimized_cost: result.optimizedCost,
        saving_pct: result.savingPct,
        routing_engine: matrix.engine,
        warning: matrix.note || null,
      },
      201
    );
  });
}
