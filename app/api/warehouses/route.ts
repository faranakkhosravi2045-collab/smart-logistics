import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const res = await db.query("SELECT * FROM warehouses ORDER BY is_default DESC, id ASC");
    return ok(res.rows);
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = await requireUser();
    const body = await readJson(req);
    const db = await getDb();
    const code = String(body.code || "").trim();
    const name = String(body.name || "").trim();
    if (!code || !name) return Response.json({ ok: false, message: "کد و نام انبار الزامی است." }, { status: 400 });
    const lat = num(body.lat);
    const lng = num(body.lng);
    if (!lat || !lng) return Response.json({ ok: false, message: "موقعیت جغرافیایی انبار را روی نقشه انتخاب کنید." }, { status: 400 });
    const count = await db.query("SELECT COUNT(*)::int AS c FROM warehouses");
    const makeDefault = !!body.is_default || (count.rows[0] as any).c === 0;
    if (makeDefault) await db.query("UPDATE warehouses SET is_default = FALSE");
    const res = await db.query(
      `INSERT INTO warehouses (code, name, address, manager, phone, lat, lng, is_default, is_sample)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,FALSE) RETURNING *`,
      [code, name, body.address || null, body.manager || null, body.phone || null, lat, lng, makeDefault]
    );
    const wh = res.rows[0];
    await logAudit(db, { entity: "warehouse", entityId: wh.id, action: "create", newData: wh, userId: user.id });
    return ok(wh, 201);
  });
}
