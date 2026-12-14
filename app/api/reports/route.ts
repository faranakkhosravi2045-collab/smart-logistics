import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok } from "@/lib/http";
import { jalaliToIsoDate } from "@/lib/jalali";

export const dynamic = "force-dynamic";

const LABELS: Record<string, string> = {
  trips: "گزارش سفرها",
  fleet: "گزارش عملکرد ناوگان",
  costs: "گزارش هزینه‌ها",
  orders: "گزارش سفارش‌ها",
  inventory: "گزارش موجودی انبار",
  flow: "گزارش ورود و خروج کالا",
  savings: "گزارش صرفه‌جویی اقتصادی",
  stores: "گزارش فروشگاه‌ها",
};

function dateFilter(from: string, to: string, alias = "created_at") {
  const params: any[] = [];
  const where: string[] = [];
  const fromIso = jalaliToIsoDate(from);
  const toIso = jalaliToIsoDate(to);
  if (fromIso) {
    params.push(fromIso);
    where.push(`(${alias} AT TIME ZONE 'Asia/Tehran')::date >= $${params.length}::date`);
  }
  if (toIso) {
    params.push(toIso);
    where.push(`(${alias} AT TIME ZONE 'Asia/Tehran')::date <= $${params.length}::date`);
  }
  return { params, where };
}

export async function GET(req: Request) {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const url = new URL(req.url);
    const type = url.searchParams.get("type") || "trips";
    const from = url.searchParams.get("from") || "";
    const to = url.searchParams.get("to") || "";
    const aliasMap: Record<string, string> = {
      trips: "t.created_at",
      fleet: "t.created_at",
      costs: "c.created_at",
      orders: "o.created_at",
      flow: "t.created_at",
      savings: "s.created_at",
    };
    const f = dateFilter(from, to, aliasMap[type] || "created_at");
    const whereSql = f.where.length ? "WHERE " + f.where.join(" AND ") : "";

    let rows: any[] = [];
    switch (type) {
      case "trips":
        rows = (
          await db.query(
            `SELECT t.*, v.name AS vehicle_name, s.title AS simulation_title
             FROM trips t JOIN vehicles v ON v.id = t.vehicle_id LEFT JOIN simulations s ON s.id = t.simulation_id
             ${whereSql} ORDER BY t.created_at DESC LIMIT 500`,
            f.params
          )
        ).rows as any[];
        break;
      case "fleet":
        rows = (
          await db.query(
            `SELECT v.id, v.name, v.code, v.type, v.driver_name,
               COUNT(t.id)::int AS trips, COALESCE(SUM(t.distance),0)::float8 AS distance,
               COALESCE(SUM(t.cost),0)::float8 AS cost, COALESCE(AVG(t.cost),0)::float8 AS avg_cost,
               COALESCE(SUM(t.duration),0)::float8 AS duration, COALESCE(SUM(t.stores_count),0)::int AS stores_served
             FROM vehicles v LEFT JOIN trips t ON t.vehicle_id = v.id
             ${whereSql} GROUP BY v.id ORDER BY distance DESC`,
            f.params
          )
        ).rows as any[];
        break;
      case "costs":
        rows = (
          await db.query(
            `SELECT c.*, u.name AS user_name FROM cost_records c LEFT JOIN users u ON u.id = c.user_id
             ${whereSql} ORDER BY c.created_at DESC LIMIT 500`,
            f.params
          )
        ).rows as any[];
        break;
      case "orders":
        rows = (
          await db.query(
            `SELECT o.*, s.name AS store_name, s.code AS store_code,
               (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id=o.id) AS items_count,
               (SELECT COALESCE(SUM(oi.qty),0)::float8 FROM order_items oi WHERE oi.order_id=o.id) AS total_qty,
               (SELECT COALESCE(SUM(oi.qty*oi.unit_weight),0)::float8 FROM order_items oi WHERE oi.order_id=o.id) AS total_weight
             FROM orders o JOIN stores s ON s.id=o.store_id ${whereSql}
             ORDER BY o.created_at DESC LIMIT 500`,
            f.params
          )
        ).rows as any[];
        break;
      case "inventory":
        rows = (
          await db.query(
            `SELECT p.code, p.name, p.category, p.unit, p.min_stock, p.purchase_price,
                    i.qty, i.reserved_qty, (i.qty - i.reserved_qty) AS available,
                    (i.qty * p.purchase_price) AS stock_value, w.name AS warehouse_name
             FROM products p JOIN inventory i ON i.product_id=p.id JOIN warehouses w ON w.id=i.warehouse_id
             ORDER BY p.id`
          )
        ).rows as any[];
        break;
      case "flow":
        rows = (
          await db.query(
            `SELECT t.*, p.name AS product_name, p.code AS product_code, u.name AS user_name
             FROM inventory_transactions t
             JOIN products p ON p.id=t.product_id LEFT JOIN users u ON u.id=t.user_id
             ${whereSql} ORDER BY t.created_at DESC LIMIT 500`,
            f.params
          )
        ).rows as any[];
        break;
      case "savings":
        rows = (
          await db.query(
            `SELECT s.*, u.name AS user_name FROM simulations s LEFT JOIN users u ON u.id=s.user_id
             ${whereSql} ORDER BY s.created_at DESC LIMIT 500`,
            f.params
          )
        ).rows as any[];
        break;
      case "stores":
        rows = (
          await db.query(
            `SELECT s.id, s.code, s.name, s.manager, s.phone, s.address, s.is_active,
               (SELECT COUNT(*)::int FROM orders o WHERE o.store_id=s.id) AS orders_count,
               (SELECT COUNT(*)::int FROM orders o WHERE o.store_id=s.id AND o.status='delivered') AS delivered_count,
               (SELECT COALESCE(SUM(oi.qty),0)::float8 FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.store_id=s.id) AS qty
             FROM stores s ORDER BY s.id`
          )
        ).rows as any[];
        break;
      default:
        return Response.json({ ok: false, message: "نوع گزارش نامعتبر است." }, { status: 400 });
    }

    return ok({ type, label: LABELS[type], from, to, rows });
  });
}
