import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { reserveOrderStock } from "@/lib/inventory";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM orders WHERE id = $1", [Number(id)]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "سفارش یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    if (old.reserved_at) return Response.json({ ok: false, message: "این سفارش قبلاً رزرو شده است." }, { status: 409 });
    if (["delivered", "cancelled", "shipping"].includes(old.status)) {
      return Response.json({ ok: false, message: "در وضعیت فعلی رزرو مجاز نیست." }, { status: 409 });
    }
    await reserveOrderStock(db, Number(id), user.id);
    await logAudit(db, { entity: "order", entityId: id, action: "reserve", newData: { order: id }, userId: user.id });
    const res = await db.query("SELECT * FROM orders WHERE id = $1", [Number(id)]);
    return ok(res.rows[0]);
  });
}
