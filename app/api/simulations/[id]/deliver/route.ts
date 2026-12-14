import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { consumeOrderStock } from "@/lib/inventory";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const orderId = num((await readJson(req)).orderId);
    if (!orderId) return Response.json({ ok: false, message: "سفارش مشخص نشده است." }, { status: 400 });
    const db = await getDb();

    const simRes = await db.query("SELECT * FROM simulations WHERE id = $1", [id]);
    if (!simRes.rows.length) return Response.json({ ok: false, message: "شبیه‌سازی یافت نشد." }, { status: 404 });

    const link = await db.query(
      "SELECT order_id FROM simulation_orders WHERE simulation_id = $1 AND order_id = $2",
      [id, orderId]
    );
    if (!link.rows.length) {
      return Response.json({ ok: false, message: "این سفارش جزء سفارش‌های شبیه‌سازی نیست." }, { status: 400 });
    }
    const existing = await db.query("SELECT id FROM deliveries WHERE order_id = $1", [orderId]);
    if (existing.rows.length) {
      return Response.json({ ok: false, message: "این سفارش قبلاً تحویل ثبت شده است؛ ثبت مجدد باعث کاهش دوباره موجودی نمی‌شود." }, { status: 409 });
    }
    const orderRes = await db.query("SELECT * FROM orders WHERE id = $1", [orderId]);
    const order = orderRes.rows[0] as any;
    if (!order) return Response.json({ ok: false, message: "سفارش یافت نشد." }, { status: 404 });
    if (order.status === "delivered") {
      return Response.json({ ok: false, message: "سفارش قبلاً تحویل شده است." }, { status: 409 });
    }

    const qtyRes = await db.query("SELECT COALESCE(SUM(qty),0)::float8 AS q FROM order_items WHERE order_id = $1", [orderId]);
    const qty = Number((qtyRes.rows[0] as any).q);

    await consumeOrderStock(db, orderId, user.id);

    const routeRes = await db.query(
      `SELECT sr.id, sr.route_index FROM simulation_routes sr
       JOIN simulation_stops ss ON ss.route_id = sr.id AND ss.simulation_id = sr.simulation_id
       WHERE sr.simulation_id = $1 AND $2 = ANY(ss.order_ids) LIMIT 1`,
      [id, orderId]
    );
    let tripId: number | null = null;
    if (routeRes.rows.length) {
      const route = routeRes.rows[0] as any;
      await db.query("UPDATE simulation_routes SET delivered_count = delivered_count + 1 WHERE id = $1", [route.id]);
      const trip = await db.query("SELECT id FROM trips WHERE simulation_id = $1 AND route_index = $2 LIMIT 1", [
        id,
        route.route_index,
      ]);
      if (trip.rows.length) {
        tripId = trip.rows[0].id;
        await db.query("UPDATE trips SET finished_at = now() WHERE id = $1", [tripId]);
      }
    }

    await db.query(
      "INSERT INTO deliveries (order_id, trip_id, qty, note, user_id) VALUES ($1,$2,$3,$4,$5)",
      [orderId, tripId, qty, `تحویل از شبیه‌سازی ${id}`, user.id]
    );
    await db.query("UPDATE orders SET status='delivered', reserved_at = NULL, updated_at=now() WHERE id=$1", [orderId]);

    const remaining = await db.query(
      `SELECT COUNT(*)::int AS c FROM simulation_orders so
       LEFT JOIN deliveries d ON d.order_id = so.order_id
       WHERE so.simulation_id = $1 AND d.id IS NULL`,
      [id]
    );
    if ((remaining.rows[0] as any).c === 0) {
      await db.query("UPDATE trips SET finished_at = now() WHERE simulation_id = $1 AND finished_at IS NULL", [id]);
    }

    await logAudit(db, {
      entity: "delivery",
      entityId: String(orderId),
      action: "deliver",
      newData: { orderId, qty, simulationId: Number(id), tripId },
      userId: user.id,
    });
    return ok({ delivered: true, orderId, qty, simulationComplete: (remaining.rows[0] as any).c === 0 });
  });
}
