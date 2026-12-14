import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard } from "@/lib/http";
import { csvResponse } from "@/lib/csv";
import { formatJalaliDateTime, jalaliToIsoDate } from "@/lib/jalali";

export const dynamic = "force-dynamic";

function range(from: string, to: string, alias: string) {
  const fromIso = jalaliToIsoDate(from || "");
  const toIso = jalaliToIsoDate(to || "");
  const params: any[] = [];
  const where: string[] = [];
  if (fromIso) {
    params.push(fromIso);
    where.push(`(${alias} AT TIME ZONE 'Asia/Tehran')::date >= $${params.length}::date`);
  }
  if (toIso) {
    params.push(toIso);
    where.push(`(${alias} AT TIME ZONE 'Asia/Tehran')::date <= $${params.length}::date`);
  }
  return { params, where: where.length ? "WHERE " + where.join(" AND ") : "" };
}

export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  return guard(async () => {
    await requireUser();
    const { kind } = await params;
    const db = await getDb();
    const url = new URL(req.url);
    const from = url.searchParams.get("from") || "";
    const to = url.searchParams.get("to") || "";
    let headers: string[] = [];
    let rows: any[][] = [];

    if (kind === "fleet") {
      const res = await db.query(
        `SELECT v.name, v.code, v.type, v.capacity_weight, v.capacity_volume, v.fixed_cost, v.cost_per_km,
                v.avg_speed, v.traffic_speed, v.driver_name, v.status,
                (SELECT COUNT(*)::int FROM trips t WHERE t.vehicle_id=v.id) AS trips,
                (SELECT COALESCE(SUM(distance),0)::float8 FROM trips t WHERE t.vehicle_id=v.id) AS distance
         FROM vehicles v ORDER BY v.id`
      );
      headers = ["نام خودرو", "کد", "نوع", "ظرفیت وزنی (kg)", "ظرفیت حجمی (m3)", "هزینه ثابت", "هزینه هر کیلومتر", "سرعت متوسط", "سرعت ترافیک", "راننده", "وضعیت", "تعداد سفر", "مسافت کل"];
      rows = (res.rows as any[]).map((r) => [
        r.name, r.code, r.type, r.capacity_weight, r.capacity_volume, r.fixed_cost, r.cost_per_km,
        r.avg_speed, r.traffic_speed, r.driver_name, r.status === "active" ? "فعال" : "غیرفعال", r.trips, r.distance,
      ]);
    } else if (kind === "stores") {
      const res = await db.query(
        `SELECT s.code, s.name, s.manager, s.phone, s.address, s.lat, s.lng, s.window_start, s.window_end, s.is_active,
          (SELECT COUNT(*)::int FROM orders o WHERE o.store_id=s.id) AS orders_count
         FROM stores s ORDER BY s.id`
      );
      headers = ["کد", "نام فروشگاه", "مسئول", "تلفن", "آدرس", "عرض جغرافیایی", "طول جغرافیایی", "شروع دریافت", "پایان دریافت", "وضعیت", "تعداد سفارش"];
      rows = (res.rows as any[]).map((r) => [
        r.code, r.name, r.manager, r.phone, r.address, r.lat, r.lng, r.window_start, r.window_end,
        r.is_active ? "فعال" : "غیرفعال", r.orders_count,
      ]);
    } else if (kind === "orders") {
      const f = range(from, to, "o.created_at");
      const res = await db.query(
        `SELECT o.number, s.name AS store_name, o.status, o.priority, o.requested_date, o.created_at,
          (SELECT COALESCE(SUM(oi.qty),0)::float8 FROM order_items oi WHERE oi.order_id=o.id) AS qty
         FROM orders o JOIN stores s ON s.id=o.store_id ${f.where} ORDER BY o.created_at DESC`,
        f.params
      );
      headers = ["شماره سفارش", "فروشگاه", "وضعیت", "اولویت", "تاریخ تحویل درخواستی", "تاریخ ثبت", "مقدار کل"];
      rows = (res.rows as any[]).map((r) => [
        r.number, r.store_name, r.status, r.priority, r.requested_date || "", formatJalaliDateTime(r.created_at), r.qty,
      ]);
    } else if (kind === "inventory") {
      const res = await db.query(
        `SELECT p.code, p.name, p.category, p.unit, i.qty, i.reserved_qty, (i.qty - i.reserved_qty) AS available, p.min_stock, p.purchase_price, w.name AS warehouse
         FROM products p JOIN inventory i ON i.product_id=p.id JOIN warehouses w ON w.id=i.warehouse_id ORDER BY p.id`
      );
      headers = ["کد کالا", "نام کالا", "دسته", "واحد", "موجودی", "رزروشده", "در دسترس", "حداقل موجودی", "قیمت خرید", "انبار"];
      rows = (res.rows as any[]).map((r) => [r.code, r.name, r.category, r.unit, r.qty, r.reserved_qty, r.available, r.min_stock, r.purchase_price, r.warehouse]);
    } else if (kind === "transactions") {
      const f = range(from, to, "t.created_at");
      const res = await db.query(
        `SELECT t.created_at, t.tx_type, p.name AS product_name, t.qty, t.note, u.name AS user_name
         FROM inventory_transactions t JOIN products p ON p.id=t.product_id LEFT JOIN users u ON u.id=t.user_id
         ${f.where} ORDER BY t.created_at DESC`,
        f.params
      );
      const labels: Record<string, string> = { in: "ورود", out: "خروج", adjust: "اصلاح", reserve: "رزرو", release: "آزادسازی" };
      headers = ["تاریخ", "نوع تراکنش", "کالا", "مقدار", "توضیح", "کاربر"];
      rows = (res.rows as any[]).map((r) => [formatJalaliDateTime(r.created_at), labels[r.tx_type] || r.tx_type, r.product_name, r.qty, r.note, r.user_name]);
    } else if (kind === "trips") {
      const f = range(from, to, "t.created_at");
      const res = await db.query(
        `SELECT t.created_at, v.name AS vehicle_name, t.distance, t.duration, t.cost, t.stores_count, t.started_at, t.finished_at
         FROM trips t JOIN vehicles v ON v.id=t.vehicle_id ${f.where} ORDER BY t.created_at DESC`,
        f.params
      );
      headers = ["تاریخ", "خودرو", "مسافت (km)", "زمان (دقیقه)", "هزینه", "تعداد فروشگاه", "شروع", "پایان"];
      rows = (res.rows as any[]).map((r) => [
        formatJalaliDateTime(r.created_at), r.vehicle_name, r.distance, r.duration, r.cost, r.stores_count,
        r.started_at ? formatJalaliDateTime(r.started_at) : "", r.finished_at ? formatJalaliDateTime(r.finished_at) : "",
      ]);
    } else if (kind === "costs") {
      const f = range(from, to, "c.created_at");
      const res = await db.query(
        `SELECT c.created_at, c.kind, c.vehicle_fixed, c.distance, c.cost_per_km, c.tolls, c.stops, c.extras, c.total, c.note
         FROM cost_records c ${f.where} ORDER BY c.created_at DESC`,
        f.params
      );
      const labels: Record<string, string> = { manual: "دستی", auto: "خودکار", baseline: "واقعی", optimized: "بهینه" };
      headers = ["تاریخ", "نوع", "هزینه ثابت", "مسافت", "هزینه هر کیلومتر", "عوارض", "هزینه توقف", "هزینه جانبی", "جمع کل", "توضیح"];
      rows = (res.rows as any[]).map((r) => [formatJalaliDateTime(r.created_at), labels[r.kind] || r.kind, r.vehicle_fixed, r.distance, r.cost_per_km, r.tolls, r.stops, r.extras, r.total, r.note]);
    } else if (kind === "simulations") {
      const f = range(from, to, "s.created_at");
      const res = await db.query(
        `SELECT s.created_at, s.title, s.priority_mode, s.total_distance, s.total_duration, s.baseline_cost, s.optimized_cost,
                s.saving_pct, s.vehicles_used, s.stores_covered, s.orders_count, s.delays_count, s.routing_engine
         FROM simulations s ${f.where} ORDER BY s.created_at DESC`,
        f.params
      );
      const modes: Record<string, string> = { cost: "هزینه", time: "زمان", balanced: "متعادل" };
      headers = ["تاریخ", "عنوان", "اولویت", "مسافت (km)", "زمان (دقیقه)", "هزینه واقعی", "هزینه بهینه", "درصد صرفه", "خودرو", "فروشگاه", "سفارش", "تأخیر", "موتور مسیریابی"];
      rows = (res.rows as any[]).map((r) => [
        formatJalaliDateTime(r.created_at), r.title || "", modes[r.priority_mode] || r.priority_mode, r.total_distance, r.total_duration,
        r.baseline_cost, r.optimized_cost, r.saving_pct, r.vehicles_used, r.stores_covered, r.orders_count, r.delays_count, r.routing_engine,
      ]);
    } else if (kind === "routes") {
      const res = await db.query(
        `SELECT s.id AS sim_id, s.created_at, sr.route_index, v.name AS vehicle_name, sr.distance, sr.return_distance,
                sr.duration, sr.cost, sr.load_weight, sr.load_volume, sr.stops_count, sr.delivered_count
         FROM simulation_routes sr JOIN simulations s ON s.id=sr.simulation_id LEFT JOIN vehicles v ON v.id=sr.vehicle_id
         ORDER BY s.created_at DESC, sr.route_index`
      );
      headers = ["شناسه شبیه‌سازی", "تاریخ", "مسیر", "خودرو", "مسافت رفت", "مسافت برگشت", "زمان (دقیقه)", "هزینه", "بار وزنی", "بار حجمی", "تعداد توقف", "تحویل‌شده"];
      rows = (res.rows as any[]).map((r) => [
        r.sim_id, formatJalaliDateTime(r.created_at), r.route_index, r.vehicle_name, r.distance, r.return_distance,
        r.duration, r.cost, r.load_weight, r.load_volume, r.stops_count, r.delivered_count,
      ]);
    } else {
      return Response.json({ ok: false, message: "نوع خروجی نامعتبر است." }, { status: 400 });
    }

    return csvResponse(`smart-logistics-${kind}`, headers, rows);
  });
}
