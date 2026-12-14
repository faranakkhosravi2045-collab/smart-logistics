import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const url = new URL(req.url);
    const type = url.searchParams.get("type");
    const productId = url.searchParams.get("productId");
    const limit = Math.min(1000, Number(url.searchParams.get("limit") || 200));
    const params: any[] = [];
    const where: string[] = [];
    if (type) {
      params.push(type);
      where.push(`t.tx_type = $${params.length}`);
    }
    if (productId) {
      params.push(productId);
      where.push(`t.product_id = $${params.length}`);
    }
    const sql = `SELECT t.*, p.name AS product_name, p.code AS product_code, w.name AS warehouse_name, u.name AS user_name
      FROM inventory_transactions t
      JOIN products p ON p.id = t.product_id
      JOIN warehouses w ON w.id = t.warehouse_id
      LEFT JOIN users u ON u.id = t.user_id
      ${where.length ? "WHERE " + where.join(" AND ") : ""}
      ORDER BY t.created_at DESC, t.id DESC LIMIT ${limit}`;
    const res = await db.query(sql, params);
    return ok(res.rows);
  });
}
