import { getDb } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { guard, readJson } from "@/lib/http";
import { SESSION_COOKIE, createSessionToken } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { cookies } from "next/headers";

export async function POST(req: Request) {
  return guard(async () => {
    const body = await readJson(req);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    if (!username || !password) {
      return Response.json({ ok: false, message: "نام کاربری و رمز عبور را وارد کنید." }, { status: 400 });
    }
    const db = await getDb();
    const res = await db.query("SELECT * FROM users WHERE username = $1 AND is_active = TRUE", [username]);
    const user = res.rows[0] as any;
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return Response.json({ ok: false, message: "نام کاربری یا رمز عبور نادرست است." }, { status: 401 });
    }
    const token = createSessionToken(user.id);
    (await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === "true",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 86400,
    });
    await logAudit(db, {
      entity: "system",
      entityId: String(user.id),
      action: "login",
      newData: { username },
      userId: user.id,
    });
    return Response.json({
      ok: true,
      data: { id: user.id, name: user.name, username: user.username, role: user.role },
    });
  });
}
