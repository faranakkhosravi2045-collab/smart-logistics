import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { releaseOrderStock } from "@/lib/inventory";
import { jalaliToIsoDate } from "@/lib/jalali";

export const dynamic = "force-dynamic";

const AGG = `
  (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS items_count,
  (SELECT COALESCE(SUM(oi.qty),0)::float8 FROM order_items oi WHERE oi.order_id = o.id) AS total_qty,
  (SELECT COALESCE(SUM(oi.qty * oi.unit_weight),0)::float8 FROM order_items oi WHERE oi.order_id = o.id) AS total_weight,
  (SELECT COALESCE(SUM(oi.qty * oi.unit_volume),0)::float8 FROM order_items oi WHERE oi.order_id = o.id) AS total_volume`;

export async function GET(req: Request) {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();
    const status = url.searchParams.get("status");
    const storeId = url.searchParams.get("storeId");
    const from = jalaliToIsoDate(url.searchParams.get("from") || "");
    const to = jalaliToIsoDate(url.searchParams.get("to") || "");
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const pageSize = Math.min(200, Number(url.searchParams.get("pageSize") || 50));

    const params: any[] = [];
    const where: string[] = [];
    if (q) {
      params.push(`%${q}%`);
      where.push(`(o.number ILIKE $${params.length} OR s.name ILIKE $${params.length})`);
    }
    if (status && status !== "all") {
      params.push(status);
      where.push(`o.status = $${params.length}`);
    }
    if (storeId) {
      params.push(storeId);
      where.push(`o.store_id = $${params.length}`);
    }
    if (from) {
      params.push(from);
      where.push(`(o.created_at AT TIME ZONE 'Asia/Tehran')::date >= $${params.length}::date`);
    }
    if (to) {
      params.push(to);
      where.push(`(o.created_at AT TIME ZONE 'Asia/Tehran')::date <= $${params.length}::date`);
    }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS c FROM orders o JOIN stores s ON s.id = o.store_id ${whereSql}`,
      params
    );
    const total = (countRes.rows[0] as any).c;
    const res = await db.query(
      `SELECT o.*, s.name AS store_name, s.code AS store_code, ${AGG}
       FROM orders o JOIN stores s ON s.id = o.store_id ${whereSql}
       ORDER BY o.created_at DESC, o.id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      params
    );
    const statsRes = await db.query("SELECT status, COUNT(*)::int AS c FROM orders GROUP BY status");
    const stats: Record<string, number> = {};
    for (const r of statsRes.rows as any[]) stats[r.status] = Number(r.c);
    return ok({ rows: res.rows, total, page, pageSize, stats });
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = await requireUser();
    const body = await readJson(req);
    const db = await getDb();
    const storeId = num(body.store_id);
    const items = Array.isArray(body.items) ? body.items : [];
    if (!storeId) return Response.json({ ok: false, message: "فروشگاه را انتخاب کنید." }, { status: 400 });
    if (!items.length) return Response.json({ ok: false, message: "حداقل یک کالا به سفارش اضافه کنید." }, { status: 400 });

    const store = await db.query("SELECT id FROM stores WHERE id = $1", [storeId]);
    if (!store.rows.length) return Response.json({ ok: false, message: "فروشگاه یافت نشد." }, { status: 400 });

    const wh = await db.query("SELECT id FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
    const warehouseId = wh.rows[0]?.id;
    const shortages: string[] = [];
    for (const it of items) {
      const pid = num(it.product_id ?? it.productId);
      const qty = num(it.qty);
      if (!pid || qty <= 0) return Response.json({ ok: false, message: "مقدار کالا نامعتبر است." }, { status: 400 });
      const stockRes = await db.query(
        "SELECT i.qty - i.reserved_qty AS available, p.name FROM inventory i JOIN products p ON p.id=i.product_id WHERE i.product_id=$1 AND i.warehouse_id=$2",
        [pid, warehouseId]
      );
      const stock = stockRes.rows[0] as any;
      if (!stock) {
        shortages.push("کیالا در انبار تعریف نشده است");
        continue;
      }
      if (Number(stock.available) + 0.001 < qty) {
        shortages.push(`${stock.name}: موجود در دسترس ${Math.max(0, Number(stock.available))}`);
      }
    }
    if (shortages.length) {
      return Response.json(
        { ok: false, message: "موجودی کافی نیست: " + shortages.join(" — "), shortages },
        { status: 409 }
      );
    }

    const maxRes = await db.query("SELECT COALESCE(MAX(id),0)::int AS m FROM orders");
    const number = `ORD-${1000 + ((maxRes.rows[0] as any).m + 1)}`;
    const orderRes = await db.query(
      `INSERT INTO orders (number, store_id, status, priority, requested_date, requested_time, note, is_sample)
       VALUES ($1,$2,'registered',$3,$4,$5,$6,FALSE) RETURNING *`,
      [
        number,
        storeId,
        body.priority || "normal",
        body.requested_date || null,
        body.requested_time || null,
        body.note || null,
      ]
    );
    const order = orderRes.rows[0] as any;
    for (const it of items) {
      const pid = num(it.product_id ?? it.productId);
      const qty = num(it.qty);
      const pRes = await db.query("SELECT unit, weight_per_unit, volume_per_unit FROM products WHERE id=$1", [pid]);
      const p = pRes.rows[0] as any;
      await db.query(
        "INSERT INTO order_items (order_id, product_id, qty, unit, unit_weight, unit_volume) VALUES ($1,$2,$3,$4,$5,$6)",
        [order.id, pid, qty, p.unit, p.weight_per_unit, p.volume_per_unit]
      );
    }
    await logAudit(db, {
      entity: "order",
      entityId: order.id,
      action: "create",
      newData: { ...order, items: items.map((i: any) => ({ product_id: i.product_id ?? i.productId, qty: i.qty })) },
      userId: user.id,
    });
    return ok({ ...order, items }, 201);
  });
}
