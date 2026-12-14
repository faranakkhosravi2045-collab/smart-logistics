import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

export async function GET() {
  return guard(async () => {
    await requireAdmin();
    const db = await getDb();
    const res = await db.query("SELECT id, name, username, role, is_active, created_at FROM users ORDER BY id ASC");
    return ok(res.rows);
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = await requireAdmin();
    const body = await readJson(req);
    const db = await getDb();
    const name = String(body.name || "").trim();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    if (!name || !username || !password) {
      return Response.json({ ok: false, message: "نام، نام کاربری و رمز عبور الزامی است." }, { status: 400 });
    }
    if (password.length < 4) return Response.json({ ok: false, message: "رمز عبور باید حداقل ۴ کاراکتر باشد." }, { status: 400 });
    const exists = await db.query("SELECT id FROM users WHERE username = $1", [username]);
    if (exists.rows.length) return Response.json({ ok: false, message: "این نام کاربری قبلاً ثبت شده است." }, { status: 409 });
    const hash = await hashPassword(password);
    const res = await db.query(
      "INSERT INTO users (name, username, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id, name, username, role, is_active, created_at",
      [name, username, hash, body.role === "admin" ? "admin" : "operator"]
    );
    await logAudit(db, { entity: "user", entityId: res.rows[0].id, action: "create", newData: res.rows[0], userId: user.id });
    return ok(res.rows[0], 201);
  });
}
