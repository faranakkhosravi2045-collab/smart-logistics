import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return guard(async () => {
    await requireUser();
    const { id } = await params;
    const db = await getDb();
    const res = await db.query(
      `SELECT o.*, s.name AS store_name,
        (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS items_count,
        (SELECT COALESCE(SUM(oi.qty),0)::float8 FROM order_items oi WHERE oi.order_id = o.id) AS total_qty
       FROM orders o JOIN stores s ON s.id = o.store_id
       WHERE o.store_id = $1 ORDER BY o.created_at DESC`,
      [id]
    );
    return ok(res.rows);
  });
}
