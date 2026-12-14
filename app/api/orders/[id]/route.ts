import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { releaseOrderStock } from "@/lib/inventory";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    await requireUser();
    const { id } = await params;
    const db = await getDb();
    const res = await db.query(
      `SELECT o.*, s.name AS store_name, s.code AS store_code, s.lat AS store_lat, s.lng AS store_lng,
        s.window_start AS store_window_start, s.window_end AS store_window_end,
        (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS items_count,
        (SELECT COALESCE(SUM(oi.qty),0)::float8 FROM order_items oi WHERE oi.order_id = o.id) AS total_qty,
        (SELECT COALESCE(SUM(oi.qty * oi.unit_weight),0)::float8 FROM order_items oi WHERE oi.order_id = o.id) AS total_weight,
        (SELECT COALESCE(SUM(oi.qty * oi.unit_volume),0)::float8 FROM order_items oi WHERE oi.order_id = o.id) AS total_volume
       FROM orders o JOIN stores s ON s.id = o.store_id WHERE o.id = $1`,
      [id]
    );
    if (!res.rows.length) return Response.json({ ok: false, message: "سفارش یافت نشد." }, { status: 404 });
    const items = await db.query(
      `SELECT oi.*, p.name AS product_name, p.code AS product_code
       FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = $1`,
      [id]
    );
    const history = await db.query(
      "SELECT a.*, u.name AS user_name FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id WHERE a.entity = 'order' AND a.entity_id = $1 ORDER BY a.created_at DESC",
      [id]
    );
    const deliveries = await db.query("SELECT * FROM deliveries WHERE order_id = $1", [id]);
    return ok({ ...res.rows[0], items: items.rows, history: history.rows, delivery: deliveries.rows[0] || null });
  });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const body = await readJson(req);
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM orders WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "سفارش یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    if (old.status === "delivered") {
      return Response.json({ ok: false, message: "سفارش تحویل‌شده قابل ویرایش نیست؛ از ثبت اصلاحیه استفاده کنید." }, { status: 409 });
    }
    if (body.items !== undefined) {
      if (!Array.isArray(body.items) || !body.items.length) {
        return Response.json({ ok: false, message: "حداقل یک کالا الزامی است." }, { status: 400 });
      }
      const wh = await db.query("SELECT id FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
      const warehouseId = wh.rows[0]?.id;
      for (const it of body.items) {
        const pid = num(it.product_id ?? it.productId);
        const qty = num(it.qty);
        if (!pid || qty <= 0) return Response.json({ ok: false, message: "مقدار کالا نامعتبر است." }, { status: 400 });
        const stockRes = await db.query(
          "SELECT i.qty - i.reserved_qty AS available, p.name FROM inventory i JOIN products p ON p.id=i.product_id WHERE i.product_id=$1 AND i.warehouse_id=$2",
          [pid, warehouseId]
        );
        const stock = stockRes.rows[0] as any;
        if (!stock || Number(stock.available) + 0.001 < qty) {
          return Response.json(
            { ok: false, message: `موجودی کافی برای «${stock?.name || "کالا"}» موجود نیست.` },
            { status: 409 }
          );
        }
      }
      await db.query("DELETE FROM order_items WHERE order_id = $1", [id]);
      for (const it of body.items) {
        const pid = num(it.product_id ?? it.productId);
        const qty = num(it.qty);
        const pRes = await db.query("SELECT unit, weight_per_unit, volume_per_unit FROM products WHERE id=$1", [pid]);
        const p = pRes.rows[0] as any;
        await db.query(
          "INSERT INTO order_items (order_id, product_id, qty, unit, unit_weight, unit_volume) VALUES ($1,$2,$3,$4,$5,$6)",
          [id, pid, qty, p.unit, p.weight_per_unit, p.volume_per_unit]
        );
      }
    }
    const res = await db.query(
      `UPDATE orders SET store_id=$2, priority=$3, requested_date=$4, requested_time=$5, note=$6, updated_at=now()
       WHERE id=$1 RETURNING *`,
      [
        id,
        num(body.store_id ?? old.store_id),
        body.priority ?? old.priority,
        body.requested_date ?? old.requested_date,
        body.requested_time ?? old.requested_time,
        body.note ?? old.note,
      ]
    );
    await logAudit(db, { entity: "order", entityId: id, action: "update", oldData: old, newData: res.rows[0], userId: user.id });
    return ok(res.rows[0]);
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM orders WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "سفارش یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    if (old.status === "delivered") {
      return Response.json({ ok: false, message: "سفارش تحویل‌شده قابل حذف نیست." }, { status: 409 });
    }
    if (old.reserved_at) {
      await releaseOrderStock(db, Number(id), user.id);
    }
    await db.query("DELETE FROM orders WHERE id = $1", [id]);
    await logAudit(db, { entity: "order", entityId: id, action: "delete", oldData: old, userId: user.id });
    return ok({ deleted: true });
  });
}
