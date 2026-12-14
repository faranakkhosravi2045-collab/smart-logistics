import { logAudit } from "./audit";
import { hashPassword } from "./password";
import type { PGlite } from "@electric-sql/pglite";

type Tx = any;

export const DEFAULT_SETTINGS: Record<string, any> = {
  currency: "تومان",
  distance_unit: "کیلومتر",
  speed_unit: "کیلومتر بر ساعت",
  work_start: "08:00",
  work_end: "18:00",
  service_time: 10,
  stop_cost: 20000,
  toll_cost: 0,
  traffic_mode: "normal",
  traffic_factor: 0.85,
  map_tile: "osm",
  max_stops: 20,
  max_delay: 60,
  cost_weight: 0.6,
  time_weight: 0.4,
  time_value_per_min: 5000,
  default_warehouse_id: 1,
  algorithm: "savings-2opt",
  date_format: "jalali",
  company_name: "SMART LOGISTICS",
};

export async function ensureSettings(db: PGlite | Tx): Promise<void> {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.query("INSERT INTO settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING", [
      key,
      JSON.stringify(value),
    ]);
  }
}

export async function getSettings(db: PGlite | Tx): Promise<Record<string, any>> {
  await ensureSettings(db);
  const res = await db.query("SELECT key, value FROM settings");
  const out: Record<string, any> = {};
  for (const row of res.rows as any[]) out[row.key] = row.value;
  return out;
}

const PRODUCTS = [
  { code: "PR-001", name: "آب معدنی ۱.۵ لیتری (بسته ۶ عددی)", category: "نوشیدنی", unit: "بسته", w: 9, v: 0.02, price: 120000, min: 100 },
  { code: "PR-002", name: "نوشابه خانواده (بسته ۶ عددی)", category: "نوشیدنی", unit: "بسته", w: 8, v: 0.02, price: 140000, min: 80 },
  { code: "PR-003", name: "شیر پرچرب ۱ لیتری (بسته ۶ عددی)", category: "لبنیات", unit: "بسته", w: 6.4, v: 0.012, price: 150000, min: 60 },
  { code: "PR-004", name: "ماست سنتی ۲ کیلوگرمی (بسته ۶ عددی)", category: "لبنیات", unit: "بسته", w: 12, v: 0.03, price: 180000, min: 50 },
  { code: "PR-005", name: "پنیر پیتزا ۴۰۰ گرمی (کارتن ۱۲ عددی)", category: "لبنیات", unit: "کارتن", w: 5.2, v: 0.02, price: 210000, min: 40 },
  { code: "PR-006", name: "لواشک عالیه (بسته ۵۰۰ گرمی)", category: "خشکبار", unit: "بسته", w: 1, v: 0.004, price: 95000, min: 30 },
];

const STORES = [
  { code: "ST-01", name: "فروشگاه مرکزی بازار", manager: "ناصر محمدی", phone: "021-33112233", address: "بازار بزرگ تهران، سرای امیر", lat: 35.696, lng: 51.423, ws: "08:00", we: "17:00" },
  { code: "ST-02", name: "فروشگاه ونک", manager: "مریم کاظمی", phone: "021-88664455", address: "ونک، بلوار ونک، پلاک ۲۴", lat: 35.7489, lng: 51.4055, ws: "09:00", we: "18:00" },
  { code: "ST-03", name: "فروشگاه تجریش", manager: "علیرضا رستمی", phone: "021-22774488", address: "تجریش، خیابان شریعتی، نرسیده به میدان", lat: 35.7989, lng: 51.432, ws: "08:00", we: "14:00" },
  { code: "ST-04", name: "فروشگاه تهرانپارس", manager: "سحر ایمانی", phone: "021-77995566", address: "تهرانپارس، خیابان شریعتی، پلاک ۸۸", lat: 35.7283, lng: 51.478, ws: "09:00", we: "17:00" },
  { code: "ST-05", name: "فروشگاه سعادت‌آباد", manager: "بهروز توکلی", phone: "021-22001199", address: "سعادت‌آباد، بلوار دریا، کوی نیلوفر", lat: 35.7605, lng: 51.376, ws: "08:00", we: "16:00" },
  { code: "ST-06", name: "فروشگاه نارمک", manager: "لیلا حیدری", phone: "021-77774422", address: "نارمک، خیابان ۶۰ متری، پلاک ۱۲", lat: 35.738, lng: 51.478, ws: "10:00", we: "18:00" },
  { code: "ST-07", name: "فروشگاه صادقیه", manager: "کیان مرادی", phone: "021-44003311", address: "صادقیه، بلوار فتح، پلاک ۶", lat: 35.71, lng: 51.367, ws: "08:00", we: "15:00" },
  { code: "ST-08", name: "فروشگاه تهرانسر", manager: "الهام نادری", phone: "021-77225588", address: "تهرانسر، خیابان اندیشه، پلاک ۳۰", lat: 35.716, lng: 51.313, ws: "09:00", we: "17:00" },
  { code: "ST-09", name: "فروشگاه شهرک غرب", manager: "رضا قاسمی", phone: "021-88087766", address: "شهرک غرب، بلوار خوابگاه، پلاک ۱۴", lat: 35.748, lng: 51.367, ws: "10:00", we: "19:00" },
  { code: "ST-10", name: "فروشگاه بازار ری", manager: "حسن عباسی", phone: "021-55667788", address: "ری، بازار قدیم، راسته مسگرها", lat: 35.59, lng: 51.42, ws: "07:00", we: "13:00" },
  { code: "ST-11", name: "فروشگاه دربند", manager: "نیلوفر صادقی", phone: "021-22334455", address: "دربند، خیابان دربند، پلاک ۵", lat: 35.803, lng: 51.426, ws: "09:00", we: "16:00" },
  { code: "ST-12", name: "فروشگاه پیروزی", manager: "امید شریفی", phone: "021-77553344", address: "خیابان پیروزی، نرسیده به پل، پلاک ۲", lat: 35.69, lng: 51.46, ws: "08:00", we: "17:00" },
];

const VEHICLES = [
  { code: "VH-01", name: "کامیونت بنز ۱۰۱۷", type: "کامیونت", cw: 2500, cv: 18, fixed: 1800000, cpk: 6500, speed: 55, tspeed: 32, driver: "رضا احمدی", phone: "09121001122" },
  { code: "VH-02", name: "وان پیکان‌وانت", type: "وانت", cw: 900, cv: 7, fixed: 900000, cpk: 4200, speed: 60, tspeed: 35, driver: "امیر رضایی", phone: "09121002233" },
  { code: "VH-03", name: "کامیون ایسوزو", type: "کامیون", cw: 5000, cv: 35, fixed: 3200000, cpk: 9500, speed: 50, tspeed: 28, driver: "حسین کریمی", phone: "09121003344" },
  { code: "VH-04", name: "سه‌چرخه بار", type: "سه‌چرخه", cw: 350, cv: 2.5, fixed: 350000, cpk: 2000, speed: 45, tspeed: 25, driver: "مجید نوروزی", phone: "09121004455" },
  { code: "VH-05", name: "ون ترانزیت", type: "ون باری", cw: 1600, cv: 12, fixed: 1200000, cpk: 5000, speed: 58, tspeed: 34, driver: "سعید مرادی", phone: "09121005566" },
];

function daysAgo(days: number, hour = 10, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export async function seedIfEmpty(db: PGlite): Promise<void> {
  const count = await db.query("SELECT COUNT(*)::int AS c FROM users");
  if ((count.rows[0] as any).c > 0) return;

  const adminHash = await hashPassword("admin123");
  const operatorHash = await hashPassword("user123");

  await db.transaction(async (tx: any) => {
    const one = async (sql: string, params: any[] = []) => (await tx.query(sql, params)).rows[0] as any;

    const admin = await one(
      "INSERT INTO users (name, username, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id",
      ["مدیر سیستم", "admin", adminHash, "admin"]
    );
    const operator = await one(
      "INSERT INTO users (name, username, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id",
      ["کاربر عملیات", "operator", operatorHash, "operator"]
    );

    const warehouse = await one(
      `INSERT INTO warehouses (code, name, address, manager, phone, lat, lng, is_default, is_sample)
       VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,TRUE) RETURNING id`,
      [
        "WH-01",
        "انبار مرکزی تهران",
        "تهران، خیابان آزادی، نرسیده به پارک ساعی",
        "مهدی احمدی",
        "021-66998877",
        35.7219,
        51.3347,
      ]
    );
    const whId: number = warehouse.id;

    const productIds: number[] = [];
    for (const p of PRODUCTS) {
      const row = await one(
        `INSERT INTO products (code, name, category, unit, weight_per_unit, volume_per_unit, purchase_price, min_stock, is_sample)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE) RETURNING id`,
        [p.code, p.name, p.category, p.unit, p.w, p.v, p.price, p.min]
      );
      productIds.push(row.id);
    }

    const qty = [420, 260, 180, 150, 120, 90];
    for (let i = 0; i < productIds.length; i++) {
      await tx.query("INSERT INTO inventory (warehouse_id, product_id, qty) VALUES ($1,$2,$3)", [
        whId,
        productIds[i],
        qty[i],
      ]);
      await tx.query(
        "INSERT INTO inventory_transactions (warehouse_id, product_id, tx_type, qty, note, user_id) VALUES ($1,$2,'in',$3,$4,$5)",
        [whId, productIds[i], qty[i], "موجودی اولیه (داده نمونه)", admin.id]
      );
    }

    const storeIds: number[] = [];
    for (const s of STORES) {
      const row = await one(
        `INSERT INTO stores (code, name, manager, phone, address, lat, lng, window_start, window_end, is_sample)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE) RETURNING id`,
        [s.code, s.name, s.manager, s.phone, s.address, s.lat, s.lng, s.ws, s.we]
      );
      storeIds.push(row.id);
    }

    const vehicleIds: number[] = [];
    for (const v of VEHICLES) {
      const row = await one(
        `INSERT INTO vehicles (code, name, type, capacity_weight, capacity_volume, fixed_cost, cost_per_km, avg_speed, traffic_speed, driver_name, driver_phone, is_sample)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,TRUE) RETURNING id`,
        [v.code, v.name, v.type, v.cw, v.cv, v.fixed, v.cpk, v.speed, v.tspeed, v.driver, v.phone]
      );
      vehicleIds.push(row.id);
    }

    const ORDER_SPECS = [
      { store: 0, day: 0, status: "registered", priority: "high", items: [[0, 3], [2, 2]], note: "ارسال فوری برای مهمانی" },
      { store: 1, day: 0, status: "pending", priority: "normal", items: [[3, 2]], note: "" },
      { store: 2, day: 1, status: "approved", priority: "high", items: [[1, 4], [0, 2]], note: "ساعت ۹ صبح تحویل شود" },
      { store: 3, day: 1, status: "approved", priority: "normal", items: [[4, 2], [5, 3]], note: "" },
      { store: 4, day: 2, status: "ready", priority: "normal", items: [[0, 5], [1, 3]], note: "" },
      { store: 5, day: 3, status: "registered", priority: "low", items: [[2, 3]], note: "" },
      { store: 6, day: 3, status: "pending", priority: "normal", items: [[3, 1], [0, 2]], note: "" },
      { store: 7, day: 4, status: "approved", priority: "normal", items: [[1, 2], [5, 2]], note: "" },
      { store: 8, day: 5, status: "registered", priority: "high", items: [[0, 4], [2, 2]], note: "پنجره زمانی محدود" },
      { store: 9, day: 6, status: "delivered", priority: "normal", items: [[3, 2], [4, 1]], note: "" },
      { store: 10, day: 7, status: "shipping", priority: "high", items: [[0, 3], [5, 3]], note: "" },
      { store: 11, day: 8, status: "approved", priority: "normal", items: [[1, 3], [2, 2]], note: "" },
      { store: 0, day: 9, status: "registered", priority: "low", items: [[4, 2]], note: "" },
      { store: 2, day: 11, status: "approved", priority: "normal", items: [[3, 3], [1, 2]], note: "" },
      { store: 4, day: 12, status: "ready", priority: "high", items: [[0, 4], [2, 3]], note: "قبل از ظهر" },
      { store: 5, day: 14, status: "registered", priority: "normal", items: [[5, 4]], note: "" },
      { store: 7, day: 16, status: "delivered", priority: "normal", items: [[2, 2], [1, 2]], note: "" },
      { store: 1, day: 18, status: "cancelled", priority: "low", items: [[0, 2]], note: "سفارش به درخواست فروشگاه لغو شد" },
      { store: 3, day: 20, status: "delivered", priority: "normal", items: [[3, 2]], note: "" },
    ];

    const orderIds: number[] = [];
    for (let i = 0; i < ORDER_SPECS.length; i++) {
      const spec = ORDER_SPECS[i];
      const number = `ORD-${1401 + i}`;
      const created = daysAgo(spec.day, 9 + (i % 6), (i * 7) % 60);
      const reqDate = new Date();
      reqDate.setDate(reqDate.getDate() + 2 + (i % 5));
      const row = await one(
        `INSERT INTO orders (number, store_id, status, priority, requested_date, requested_time, note, is_sample, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,$8,$8) RETURNING id`,
        [number, storeIds[spec.store], spec.status, spec.priority, reqDate.toISOString().slice(0, 10), "10:00", spec.note, created]
      );
      orderIds.push(row.id);
      for (const [pIdx, q] of spec.items) {
        const p = PRODUCTS[pIdx];
        await tx.query(
          "INSERT INTO order_items (order_id, product_id, qty, unit, unit_weight, unit_volume) VALUES ($1,$2,$3,$4,$5,$6)",
          [row.id, productIds[pIdx], q, p.unit, p.w, p.v]
        );
      }
    }

    // reserve stock for approved / ready / shipping orders
    const reservedRes = await tx.query(
      `SELECT oi.product_id, SUM(oi.qty)::float8 AS q
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status IN ('approved','ready','shipping')
       GROUP BY oi.product_id`
    );
    for (const r of reservedRes.rows as any[]) {
      await tx.query("UPDATE inventory SET reserved_qty = $1 WHERE product_id = $2 AND warehouse_id = $3", [
        r.q,
        r.product_id,
        whId,
      ]);
    }

    // deliveries for delivered sample orders
    const deliveredOrderIds = [orderIds[9], orderIds[16], orderIds[18]];
    for (const oid of deliveredOrderIds) {
      const total = await tx.query("SELECT COALESCE(SUM(qty),0)::float8 AS q FROM order_items WHERE order_id = $1", [oid]);
      await tx.query(
        "INSERT INTO deliveries (order_id, qty, delivered_at, note, user_id) VALUES ($1,$2,$3,$4,$5)",
        [oid, (total.rows[0] as any).q, daysAgo(1, 12, 0), "ثبت تحویل (داده نمونه)", admin.id]
      );
    }

    const TRIPS = [
      { vehicle: 0, days: 3, dist: 26.4, dur: 68, cost: 1950000, stores: 4 },
      { vehicle: 1, days: 4, dist: 19.8, dur: 50, cost: 1430000, stores: 2 },
      { vehicle: 2, days: 8, dist: 34.2, dur: 82, cost: 2780000, stores: 5 },
      { vehicle: 4, days: 10, dist: 14.6, dur: 40, cost: 1120000, stores: 2 },
      { vehicle: 1, days: 15, dist: 22.4, dur: 55, cost: 1610000, stores: 3 },
    ];
    for (const t of TRIPS) {
      const started = daysAgo(t.days, 8, 0);
      const finished = daysAgo(t.days, 8 + Math.ceil(t.dur / 60), t.dur % 60);
      await tx.query(
        "INSERT INTO trips (vehicle_id, distance, duration, cost, stores_count, started_at, finished_at, is_sample, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,$8)",
        [vehicleIds[t.vehicle], t.dist, t.dur, t.cost, t.stores, started, finished, started]
      );
    }

    const MANUAL_COSTS = [
      { day: 11, fixed: 1800000, dist: 78, cpk: 6500, tolls: 120000, stops: 6, extras: 250000, vehicles: 2, note: "هزینه واقعی هفته گذشته (داده نمونه)" },
      { day: 6, fixed: 3200000, dist: 112, cpk: 9500, tolls: 180000, stops: 8, extras: 400000, vehicles: 3, note: "گزارش هزینه ماه (داده نمونه)" },
      { day: 2, fixed: 900000, dist: 41, cpk: 4200, tolls: 45000, stops: 3, extras: 120000, vehicles: 1, note: "هزینه واقعی هفته جاری (داده نمونه)" },
    ];
    for (const c of MANUAL_COSTS) {
      const total = c.fixed + c.dist * c.cpk + c.tolls + c.stops * 20000 + c.extras;
      await tx.query(
        "INSERT INTO cost_records (kind, vehicle_fixed, distance, cost_per_km, tolls, stops, extras, vehicles_count, total, note, user_id, created_at) VALUES ('manual',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
        [c.fixed, c.dist, c.cpk, c.tolls, c.stops, c.extras, c.vehicles, total, c.note, admin.id, daysAgo(c.day, 14, 0)]
      );
    }

    const SNAPSHOT = {
      note: "داده نمونه اولیه",
      warehouse: { id: whId, name: "انبار مرکزی تهران", lat: 35.7219, lng: 51.3347 },
      vehicles: VEHICLES.map((v, i) => ({ id: vehicleIds[i], name: v.name, code: v.code, capacity_weight: v.cw, capacity_volume: v.cv, fixed_cost: v.fixed, cost_per_km: v.cpk, avg_speed: v.speed, traffic_speed: v.tspeed })),
      params: { service_time: 10, traffic_mode: "normal", max_stops: 20, max_delay: 60 },
    };

    const SIMS = [
      {
        title: "شبیه‌سازی نمونه – شعبه‌های شمالی",
        days: 6, mode: "balanced", cw: 0.6, tw: 0.4, dist: 54, dur: 140,
        baseline: 4150000, optimized: 3380000, saving: 18.55, vehicles: 2, stores: 6, orders: 8, delays: 1,
        orderIds: [2, 3, 4, 7, 8, 11, 13, 14],
        routes: [
          { vehicle: 0, dist: 26.4, ret: 4.2, dur: 68, retDur: 12, cost: 1950000, lw: 820, lv: 5.4, stops: [2, 10, 4, 1], times: ["08:35", "09:05", "09:55", "10:40"], delay: [0, 0, 25, 0] },
          { vehicle: 1, dist: 19.8, ret: 3.6, dur: 50, retDur: 10, cost: 1430000, lw: 410, lv: 2.6, stops: [0, 11], times: ["08:50", "09:35"], delay: [0, 0] },
        ],
      },
      {
        title: "شبیه‌سازی نمونه – محور جنوب و غرب",
        days: 12, mode: "cost", cw: 1, tw: 0, dist: 38.4, dur: 112,
        baseline: 3650000, optimized: 3020000, saving: 17.26, vehicles: 2, stores: 5, orders: 6, delays: 0,
        orderIds: [1, 5, 6, 9, 12, 16],
        routes: [
          { vehicle: 2, dist: 21.2, ret: 3.1, dur: 66, retDur: 9, cost: 2680000, lw: 1450, lv: 9.2, stops: [6, 0, 9], times: ["08:30", "09:20", "10:15"], delay: [0, 0, 0] },
          { vehicle: 1, dist: 14.1, ret: 2.5, dur: 46, retDur: 8, cost: 1500000, lw: 620, lv: 3.8, stops: [8, 3], times: ["08:55", "09:50"], delay: [0, 0] },
        ],
      },
      {
        title: "شبیه‌سازی نمونه – محور شرق",
        days: 20, mode: "time", cw: 0, tw: 1, dist: 24.6, dur: 78,
        baseline: 2540000, optimized: 2150000, saving: 15.35, vehicles: 1, stores: 3, orders: 3, delays: 0,
        orderIds: [0, 10, 15],
        routes: [
          { vehicle: 4, dist: 19.4, ret: 2.4, dur: 62, retDur: 7, cost: 2150000, lw: 380, lv: 2.2, stops: [1, 5, 7], times: ["08:25", "09:15", "10:05"], delay: [0, 0, 0] },
        ],
      },
    ];

    for (const sim of SIMS) {
      const created = daysAgo(sim.days, 11, 30);
      const simRow = await one(
        `INSERT INTO simulations (title, created_at, priority_mode, cost_weight, time_weight, routing_engine, distance_mode,
          departure_time, service_time, traffic_mode, total_distance, total_duration, baseline_cost, optimized_cost, saving_pct,
          vehicles_used, stores_covered, orders_count, delays_count, params, snapshot, is_sample, user_id)
         VALUES ($1,$2,$3,$4,$5,'osrm','road','08:00',10,'normal',$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,TRUE,$17) RETURNING id`,
        [
          sim.title, created, sim.mode, sim.cw, sim.tw, sim.dist, sim.dur, sim.baseline, sim.optimized,
          sim.saving, sim.vehicles, sim.stores, sim.orders, sim.delays, JSON.stringify(SNAPSHOT.params), JSON.stringify(SNAPSHOT), admin.id,
        ]
      );
      for (const oi of sim.orderIds) {
        await tx.query("INSERT INTO simulation_orders (simulation_id, order_id) VALUES ($1,$2)", [simRow.id, orderIds[oi]]);
      }
      for (let ri = 0; ri < sim.routes.length; ri++) {
        const r = sim.routes[ri];
        const routeRow = await one(
          `INSERT INTO simulation_routes (simulation_id, route_index, vehicle_id, vehicle_snapshot, distance, return_distance, duration, return_duration, cost, load_weight, load_volume, stops_count)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
          [
            simRow.id, ri + 1, vehicleIds[r.vehicle],
            JSON.stringify({ name: VEHICLES[r.vehicle].name, code: VEHICLES[r.vehicle].code }),
            r.dist, r.ret, r.dur, r.retDur, r.cost, r.lw, r.lv, r.stops.length,
          ]
        );
        for (let si = 0; si < r.stops.length; si++) {
          const s = STORES[r.stops[si]];
          const simOrder = orderIds[sim.orderIds[Math.min(si, sim.orderIds.length - 1)]];
          await tx.query(
            `INSERT INTO simulation_stops (simulation_id, route_id, stop_order, store_id, order_ids, distance_from_prev, duration_from_prev, arrival_time, window_start, window_end, delay_minutes, is_served)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,TRUE)`,
            [
              simRow.id, routeRow.id, si + 1, storeIds[r.stops[si]], `{${simOrder}}`,
              si === 0 ? 4.2 : 6.8, si === 0 ? 9 : 12, r.times[si], s.ws, s.we, r.delay[si],
            ]
          );
        }
      }
    }

    await tx.query(
      "INSERT INTO cost_records (kind, vehicle_fixed, distance, cost_per_km, tolls, stops, extras, vehicles_count, total, simulation_id, note, user_id, created_at) VALUES ('baseline',0,54,0,0,0,0,2,$1,$2,$3,$4,$5)",
      [4150000, null, "هزینه واقعی (خط پایه) – داده نمونه", admin.id, daysAgo(6, 11, 30)]
    );
    await tx.query(
      "INSERT INTO cost_records (kind, vehicle_fixed, distance, cost_per_km, tolls, stops, extras, vehicles_count, total, simulation_id, note, user_id, created_at) VALUES ('optimized',0,54,0,0,0,0,2,$1,$2,$3,$4,$5)",
      [3380000, null, "هزینه بهینه – داده نمونه", admin.id, daysAgo(6, 11, 30)]
    );

    await ensureSettings(tx);

    await logAudit(tx, {
      entity: "system",
      entityId: "seed",
      action: "seed",
      oldData: null,
      newData: { message: "داده‌های نمونه اولیه ایجاد شد" },
      userId: admin.id,
    });
  });

  console.log("[db] seeded sample data");
}
