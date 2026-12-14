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
    const res = await db.query("SELECT * FROM warehouses WHERE id = $1", [Number(id)]);
    if (!res.rows.length) return Response.json({ ok: false, message: "انبار یافت نشد." }, { status: 404 });
    return ok(res.rows[0]);
  });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const body = await readJson(req);
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM warehouses WHERE id = $1", [Number(id)]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "انبار یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    if (body.is_default) await db.query("UPDATE warehouses SET is_default = FALSE WHERE id <> $1", [Number(id)]);
    const res = await db.query(
      `UPDATE warehouses SET code=$2, name=$3, address=$4, manager=$5, phone=$6, lat=$7, lng=$8,
        is_default=COALESCE($9, is_default), updated_at=now() WHERE id=$1 RETURNING *`,
      [
        Number(id),
        String(body.code ?? old.code),
        String(body.name ?? old.name),
        body.address ?? old.address,
        body.manager ?? old.manager,
        body.phone ?? old.phone,
        num(body.lat ?? old.lat),
        num(body.lng ?? old.lng),
        body.is_default === undefined ? null : !!body.is_default,
      ]
    );
    await logAudit(db, { entity: "warehouse", entityId: id, action: "update", oldData: old, newData: res.rows[0], userId: user.id });
    return ok(res.rows[0]);
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM warehouses WHERE id = $1", [Number(id)]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "انبار یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    const usage = await db.query("SELECT COUNT(*)::int AS c FROM inventory WHERE warehouse_id = $1", [Number(id)]);
    if (old.is_default || (usage.rows[0] as any).c > 0) {
      return Response.json(
        { ok: false, message: "انبار پیش‌فرض یا دارای موجودی است و قابل حذف نیست؛ ابتدا موجودی را منتقل/صفر کنید." },
        { status: 409 }
      );
    }
    await db.query("DELETE FROM warehouses WHERE id = $1", [Number(id)]);
    await logAudit(db, { entity: "warehouse", entityId: id, action: "delete", oldData: old, userId: user.id });
    return ok({ deleted: true });
  });
}
