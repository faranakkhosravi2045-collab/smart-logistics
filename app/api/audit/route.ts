import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return guard(async () => {
    await requireUser();
    const db = await getDb();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();
    const entity = url.searchParams.get("entity");
    const action = url.searchParams.get("action");
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const pageSize = Math.min(100, Number(url.searchParams.get("pageSize") || 25));
    const params: any[] = [];
    const where: string[] = [];
    if (q) {
      params.push(`%${q}%`);
      where.push(`(a.entity ILIKE $${params.length} OR a.action ILIKE $${params.length} OR a.entity_id ILIKE $${params.length})`);
    }
    if (entity) {
      params.push(entity);
      where.push(`a.entity = $${params.length}`);
    }
    if (action) {
      params.push(action);
      where.push(`a.action = $${params.length}`);
    }
    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
    const count = await db.query(`SELECT COUNT(*)::int AS c FROM audit_logs a ${whereSql}`, params);
    const res = await db.query(
      `SELECT a.*, u.name AS user_name FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
       ${whereSql} ORDER BY a.created_at DESC, a.id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      params
    );
    const entities = await db.query("SELECT entity, COUNT(*)::int AS c FROM audit_logs GROUP BY entity ORDER BY c DESC");
    return ok({
      rows: res.rows,
      total: (count.rows[0] as any).c,
      page,
      pageSize,
      entities: entities.rows,
    });
  });
}
