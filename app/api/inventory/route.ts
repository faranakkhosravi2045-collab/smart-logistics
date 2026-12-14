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
      `SELECT p.*, i.id AS inventory_id, i.warehouse_id, i.qty, i.reserved_qty, (i.qty - i.reserved_qty) AS available,
              (i.qty * p.purchase_price) AS stock_value, w.name AS warehouse_name
       FROM products p
       JOIN inventory i ON i.product_id = p.id
       JOIN warehouses w ON w.id = i.warehouse_id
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
    const productId = num(body.productId);
    const type = String(body.type || "");
    const qty = num(body.qty);
    if (!productId || !qty) return Response.json({ ok: false, message: "کالا و مقدار را وارد کنید." }, { status: 400 });
    if (!["in", "out", "adjust", "supply"].includes(type)) {
      return Response.json({ ok: false, message: "نوع تراکنش نامعتبر است." }, { status: 400 });
    }
    const wh = await db.query("SELECT id FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
    const warehouseId = wh.rows[0]?.id;
    if (!warehouseId) return Response.json({ ok: false, message: "ابتدا انبار مرکزی را تعریف کنید." }, { status: 400 });
    await db.query(
      "INSERT INTO inventory (warehouse_id, product_id, qty) VALUES ($1,$2,0) ON CONFLICT (warehouse_id, product_id) DO NOTHING",
      [warehouseId, productId]
    );
    const cur = await db.query("SELECT qty, reserved_qty FROM inventory WHERE product_id=$1 AND warehouse_id=$2", [
      productId,
      warehouseId,
    ]);
    const row = cur.rows[0] as any;
    const stock = Number(row?.qty || 0);
    const reserved = Number(row?.reserved_qty || 0);
    if (type === "out" && qty > stock - reserved + 0.001) {
      return Response.json(
        { ok: false, message: `موجودی در دسترس کافی نیست. موجود در دسترس: ${Math.max(0, stock - reserved)}` },
        { status: 409 }
      );
    }
    const delta = type === "in" || type === "supply" ? Math.abs(qty) : type === "out" ? -Math.abs(qty) : qty;
    if (type === "adjust" && stock + delta < 0) {
      return Response.json({ ok: false, message: "موجودی نمی‌تواند منفی شود." }, { status: 409 });
    }
    await db.query("UPDATE inventory SET qty = qty + $1, updated_at = now() WHERE product_id=$2 AND warehouse_id=$3", [
      delta,
      productId,
      warehouseId,
    ]);
    const txType = type === "in" || type === "supply" ? "in" : type === "out" ? "out" : "adjust";
    await db.query(
      "INSERT INTO inventory_transactions (warehouse_id, product_id, tx_type, qty, ref_type, note, user_id) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [
        warehouseId,
        productId,
        txType,
        Math.abs(delta),
        type,
        body.note || (type === "supply" ? "ثبت تأمین جدید کالا" : "ثبت تراکنش انبار"),
        user.id,
      ]
    );
    await logAudit(db, {
      entity: "inventory",
      entityId: productId,
      action: type === "out" ? "inventory_out" : type === "adjust" ? "inventory_adjust" : "inventory_in",
      oldData: { qty: stock, reserved },
      newData: { qty: stock + delta, type, amount: delta },
      userId: user.id,
    });
    const after = await db.query(
      "SELECT qty, reserved_qty FROM inventory WHERE product_id=$1 AND warehouse_id=$2",
      [productId, warehouseId]
    );
    return ok({ ...after.rows[0], warehouse_id: warehouseId, product_id: productId }, 201);
  });
}
