import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, num, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const q = new URL(req.url).searchParams.get("q")?.trim();
    const params: any[] = [];
    let where = "";
    if (q) {
      params.push(`%${q}%`);
      where = "WHERE p.name ILIKE $1 OR p.code ILIKE $1 OR p.category ILIKE $1";
    }
    const res = await db.query(
      `SELECT p.*, i.qty, i.reserved_qty, (i.qty - i.reserved_qty) AS available,
              (i.qty * p.purchase_price) AS stock_value
       FROM products p
       LEFT JOIN inventory i ON i.product_id = p.id AND i.warehouse_id = (SELECT id FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1)
       ${where} ORDER BY p.id ASC`,
      params
    );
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
    if (!code || !name) return Response.json({ ok: false, message: "کد و نام کالا الزامی است." }, { status: 400 });
    const res = await db.query(
      `INSERT INTO products (code, name, category, unit, weight_per_unit, volume_per_unit, purchase_price, min_stock)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        code,
        name,
        body.category || null,
        body.unit || "عدد",
        num(body.weight_per_unit),
        num(body.volume_per_unit),
        num(body.purchase_price),
        num(body.min_stock),
      ]
    );
    const product = res.rows[0];
    const wh = await db.query("SELECT id FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
    if (wh.rows[0]) {
      await db.query("INSERT INTO inventory (warehouse_id, product_id, qty) VALUES ($1,$2,0)", [wh.rows[0].id, product.id]);
    }
    await logAudit(db, { entity: "product", entityId: product.id, action: "create", newData: product, userId: user.id });
    return ok(product, 201);
  });
}
