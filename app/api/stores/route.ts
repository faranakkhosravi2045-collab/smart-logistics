import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();
    const active = url.searchParams.get("active");
    const params: any[] = [];
    const where: string[] = [];
    if (q) {
      params.push(`%${q}%`);
      where.push(`(s.name ILIKE $${params.length} OR s.code ILIKE $${params.length} OR s.manager ILIKE $${params.length})`);
    }
    if (active === "true") where.push("s.is_active = TRUE");
    if (active === "false") where.push("s.is_active = FALSE");
    const sql = `SELECT s.*,
      (SELECT COUNT(*)::int FROM orders o WHERE o.store_id = s.id) AS orders_count,
      (SELECT COALESCE(SUM(oi.qty),0)::float8 FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.store_id = s.id) AS orders_qty,
      (SELECT COUNT(*)::int FROM orders o WHERE o.store_id = s.id AND o.status = 'delivered') AS delivered_count
      FROM stores s ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY s.id ASC`;
    const res = await db.query(sql, params);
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
    if (!code || !name) {
      return Response.json({ ok: false, message: "کد و نام فروشگاه الزامی است." }, { status: 400 });
    }
    const lat = num(body.lat);
    const lng = num(body.lng);
    if (!lat || !lng) {
      return Response.json({ ok: false, message: "موقعیت جغرافیایی فروشگاه را روی نقشه انتخاب کنید." }, { status: 400 });
    }
    if (String(body.window_start || "") >= String(body.window_end || "")) {
      return Response.json({ ok: false, message: "ساعت پایان دریافت باید بعد از ساعت شروع باشد." }, { status: 400 });
    }
    const res = await db.query(
      `INSERT INTO stores (code, name, manager, phone, address, lat, lng, window_start, window_end, notes, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE) RETURNING *`,
      [
        code,
        name,
        body.manager || null,
        body.phone || null,
        body.address || null,
        lat,
        lng,
        body.window_start || "08:00",
        body.window_end || "17:00",
        body.notes || null,
      ]
    );
    const store = res.rows[0];
    await logAudit(db, { entity: "store", entityId: store.id, action: "create", newData: store, userId: user.id });
    return ok(store, 201);
  });
}
