import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    await requireUser();
    const { id } = await params;
    const db = await getDb();
    const res = await db.query(
      `SELECT s.*,
        (SELECT COUNT(*)::int FROM orders o WHERE o.store_id = s.id) AS orders_count,
        (SELECT COALESCE(SUM(oi.qty),0)::float8 FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.store_id = s.id) AS orders_qty
       FROM stores s WHERE s.id = $1`,
      [id]
    );
    if (!res.rows.length) return Response.json({ ok: false, message: "فروشگاه یافت نشد." }, { status: 404 });
    return ok(res.rows[0]);
  });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const body = await readJson(req);
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM stores WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "فروشگاه یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    if (String(body.window_start || old.window_start) >= String(body.window_end || old.window_end)) {
      return Response.json({ ok: false, message: "ساعت پایان دریافت باید بعد از ساعت شروع باشد." }, { status: 400 });
    }
    const res = await db.query(
      `UPDATE stores SET code=$2, name=$3, manager=$4, phone=$5, address=$6, lat=$7, lng=$8, window_start=$9, window_end=$10,
        notes=$11, is_active=$12, updated_at=now() WHERE id=$1 RETURNING *`,
      [
        id,
        String(body.code ?? old.code),
        String(body.name ?? old.name),
        body.manager ?? old.manager,
        body.phone ?? old.phone,
        body.address ?? old.address,
        num(body.lat ?? old.lat),
        num(body.lng ?? old.lng),
        body.window_start ?? old.window_start,
        body.window_end ?? old.window_end,
        body.notes ?? old.notes,
        body.is_active === undefined ? old.is_active : !!body.is_active,
      ]
    );
    await logAudit(db, { entity: "store", entityId: id, action: "update", oldData: old, newData: res.rows[0], userId: user.id });
    return ok(res.rows[0]);
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM stores WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "فروشگاه یافت نشد." }, { status: 404 });
    const orders = await db.query("SELECT COUNT(*)::int AS c FROM orders WHERE store_id = $1", [id]);
    if ((orders.rows[0] as any).c > 0) {
      return Response.json(
        {
          ok: false,
          message:
            "این فروشگاه دارای سفارش است و حذف مستقیم آن مجاز نیست. ابتدا سفارش‌ها را لغو/حذف کنید یا فروشگاه را غیرفعال نمایید.",
        },
        { status: 409 }
      );
    }
    await db.query("DELETE FROM stores WHERE id = $1", [id]);
    await logAudit(db, { entity: "store", entityId: id, action: "delete", oldData: oldRes.rows[0], userId: user.id });
    return ok({ deleted: true });
  });
}
