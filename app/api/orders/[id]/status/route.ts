import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { releaseOrderStock } from "@/lib/inventory";

export const dynamic = "force-dynamic";

const ALLOWED = ["registered", "pending", "approved", "ready", "shipping", "delivered", "cancelled"];

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const user = await requireUser();
    const { id } = await params;
    const body = await readJson(req);
    const status = String(body.status || "");
    if (!ALLOWED.includes(status)) return Response.json({ ok: false, message: "وضعیت نامعتبر است." }, { status: 400 });
    if (status === "delivered") {
      return Response.json(
        { ok: false, message: "وضعیت «تحویل‌شده» فقط از طریق ثبت تحویل در شبیه‌سازی تغییر می‌کند." },
        { status: 400 }
      );
    }
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM orders WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "سفارش یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    if (old.status === "delivered") {
      return Response.json({ ok: false, message: "سفارش تحویل‌شده قابل تغییر وضعیت نیست." }, { status: 409 });
    }
    if (status === "cancelled" && old.reserved_at) {
      await releaseOrderStock(db, Number(id), user.id);
    }
    const res = await db.query(
      "UPDATE orders SET status = $2, updated_at = now() WHERE id = $1 RETURNING *",
      [id, status]
    );
    await logAudit(db, {
      entity: "order",
      entityId: id,
      action: "status",
      oldData: { status: old.status },
      newData: { status },
      userId: user.id,
    });
    return ok(res.rows[0]);
  });
}
