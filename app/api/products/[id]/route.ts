import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const body = await readJson(req);
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM products WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "کالا یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    const res = await db.query(
      `UPDATE products SET code=$2, name=$3, category=$4, unit=$5, weight_per_unit=$6, volume_per_unit=$7,
        purchase_price=$8, min_stock=$9, updated_at=now() WHERE id=$1 RETURNING *`,
      [
        id,
        String(body.code ?? old.code),
        String(body.name ?? old.name),
        body.category ?? old.category,
        body.unit ?? old.unit,
        num(body.weight_per_unit ?? old.weight_per_unit),
        num(body.volume_per_unit ?? old.volume_per_unit),
        num(body.purchase_price ?? old.purchase_price),
        num(body.min_stock ?? old.min_stock),
      ]
    );
    await logAudit(db, { entity: "product", entityId: id, action: "update", oldData: old, newData: res.rows[0], userId: user.id });
    return ok(res.rows[0]);
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM products WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "کالا یافت نشد." }, { status: 404 });
    const usage = await db.query(
      `SELECT (SELECT COUNT(*)::int FROM order_items WHERE product_id = $1) AS orders,
              (SELECT COALESCE(SUM(qty),0)::float8 FROM inventory WHERE product_id = $1) AS stock`,
      [id]
    );
    const u = usage.rows[0] as any;
    if (u.orders > 0 || u.stock > 0) {
      return Response.json(
        { ok: false, message: "این کالا در سفارش‌ها یا موجودی استفاده شده و قابل حذف نیست." },
        { status: 409 }
      );
    }
    await db.query("DELETE FROM products WHERE id = $1", [id]);
    await logAudit(db, { entity: "product", entityId: id, action: "delete", oldData: oldRes.rows[0], userId: user.id });
    return ok({ deleted: true });
  });
}
