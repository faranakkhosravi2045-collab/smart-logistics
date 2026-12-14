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
    const oldRes = await db.query("SELECT * FROM vehicles WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "خودرو یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    if (body.capacity_weight !== undefined && num(body.capacity_weight) <= 0) {
      return Response.json({ ok: false, message: "ظرفیت وزنی باید مثبت باشد." }, { status: 400 });
    }
    const res = await db.query(
      `UPDATE vehicles SET code=$2, name=$3, type=$4, capacity_weight=$5, capacity_volume=$6, fixed_cost=$7,
        cost_per_km=$8, avg_speed=$9, traffic_speed=$10, status=$11, driver_name=$12, driver_phone=$13, updated_at=now()
       WHERE id=$1 RETURNING *`,
      [
        id,
        String(body.code ?? old.code),
        String(body.name ?? old.name),
        body.type ?? old.type,
        num(body.capacity_weight ?? old.capacity_weight),
        num(body.capacity_volume ?? old.capacity_volume),
        num(body.fixed_cost ?? old.fixed_cost),
        num(body.cost_per_km ?? old.cost_per_km),
        num(body.avg_speed ?? old.avg_speed),
        num(body.traffic_speed ?? old.traffic_speed),
        body.status ?? old.status,
        body.driver_name ?? old.driver_name,
        body.driver_phone ?? old.driver_phone,
      ]
    );
    await logAudit(db, { entity: "vehicle", entityId: id, action: "update", oldData: old, newData: res.rows[0], userId: user.id });
    return ok(res.rows[0]);
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM vehicles WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "خودرو یافت نشد." }, { status: 404 });
    const usage = await db.query(
      `SELECT (SELECT COUNT(*)::int FROM trips WHERE vehicle_id=$1) AS trips,
              (SELECT COUNT(*)::int FROM simulation_routes WHERE vehicle_id=$1) AS routes`,
      [id]
    );
    const u = usage.rows[0] as any;
    if (u.trips > 0 || u.routes > 0) {
      return Response.json(
        { ok: false, message: "این خودرو دارای سفر یا مسیر ثبت‌شده است و حذف نمی‌شود؛ آن را غیرفعال کنید." },
        { status: 409 }
      );
    }
    await db.query("DELETE FROM vehicles WHERE id = $1", [id]);
    await logAudit(db, { entity: "vehicle", entityId: id, action: "delete", oldData: oldRes.rows[0], userId: user.id });
    return ok({ deleted: true });
  });
}
