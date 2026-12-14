import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const me = await requireAdmin();
    const { id } = await params;
    const body = await readJson(req);
    const db = await getDb();
    const oldRes = await db.query("SELECT id, name, username, role, is_active FROM users WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "کاربر یافت نشد." }, { status: 404 });
    const old = oldRes.rows[0] as any;
    if (Number(id) === me.id && (body.is_active === false || (body.role && body.role !== "admin"))) {
      return Response.json({ ok: false, message: "شما نمی‌توانید نقش یا دسترسی حساب خود را تغییر دهید." }, { status: 409 });
    }
    let hash: string | null = null;
    if (body.password) {
      if (String(body.password).length < 4) return Response.json({ ok: false, message: "رمز عبور کوتاه است." }, { status: 400 });
      hash = await hashPassword(String(body.password));
    }
    const res = await db.query(
      `UPDATE users SET name=$2, username=$3, role=$4, is_active=$5, password_hash = COALESCE($6, password_hash)
       WHERE id=$1 RETURNING id, name, username, role, is_active, created_at`,
      [
        id,
        String(body.name ?? old.name),
        String(body.username ?? old.username),
        body.role === "admin" ? "admin" : body.role === "operator" ? "operator" : old.role,
        body.is_active === undefined ? old.is_active : !!body.is_active,
        hash,
      ]
    );
    await logAudit(db, { entity: "user", entityId: id, action: "update", oldData: old, newData: res.rows[0], userId: me.id });
    return ok(res.rows[0]);
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    const me = await requireAdmin();
    const { id } = await params;
    if (Number(id) === me.id) {
      return Response.json({ ok: false, message: "حذف حساب خود مجاز نیست." }, { status: 409 });
    }
    const db = await getDb();
    const oldRes = await db.query("SELECT * FROM users WHERE id = $1", [id]);
    if (!oldRes.rows.length) return Response.json({ ok: false, message: "کاربر یافت نشد." }, { status: 404 });
    await db.query("DELETE FROM users WHERE id = $1", [id]);
    await logAudit(db, { entity: "user", entityId: id, action: "delete", oldData: oldRes.rows[0], userId: me.id });
    return ok({ deleted: true });
  });
}
