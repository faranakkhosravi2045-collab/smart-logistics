import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard, ok, readJson } from "@/lib/http";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  return guard(async () => {
    await requireAdmin();
    const db = await getDb();
    const tables = ["stores", "orders", "order_items", "simulations", "simulation_routes", "trips", "deliveries", "cost_records", "vehicles", "products", "inventory", "inventory_transactions", "audit_logs", "users"];
    const counts: Record<string, number> = {};
    for (const t of tables) {
      const r = await db.query(`SELECT COUNT(*)::int AS c FROM ${t}`);
      counts[t] = (r.rows[0] as any).c;
    }
    return ok(counts);
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = await requireAdmin();
    const body = await readJson(req);
    const scope = String(body.scope || "");
    if (String(body.confirm || "") !== "DELETE") {
      return Response.json({ ok: false, message: "تأیید دوم نامعتبر است؛ عبارت DELETE را وارد کنید." }, { status: 400 });
    }
    const db = await getDb();
    let deleted = 0;

    const count = async (sql: string, params: any[] = []) => {
      const r = await db.query(sql, params);
      const n = Number(r.affectedRows ?? r.rows?.length ?? 0);
      deleted += n;
      return n;
    };

    if (scope === "sample") {
      await count("DELETE FROM route_geometries WHERE simulation_id IN (SELECT id FROM simulations WHERE is_sample = TRUE)");
      await count("DELETE FROM simulation_stops WHERE simulation_id IN (SELECT id FROM simulations WHERE is_sample = TRUE)");
      await count("DELETE FROM simulation_routes WHERE simulation_id IN (SELECT id FROM simulations WHERE is_sample = TRUE)");
      await count("DELETE FROM simulations WHERE is_sample = TRUE");
      await count("DELETE FROM trips WHERE is_sample = TRUE");
      await count("DELETE FROM cost_records WHERE note ILIKE '%نمونه%'");
      await count("DELETE FROM deliveries WHERE order_id IN (SELECT id FROM orders WHERE is_sample = TRUE)");
      await count("DELETE FROM orders WHERE is_sample = TRUE");
      await count("DELETE FROM stores WHERE is_sample = TRUE");
      await count("DELETE FROM vehicles WHERE is_sample = TRUE");
      await count("DELETE FROM inventory_transactions WHERE note ILIKE '%نمونه%'");
      await count("DELETE FROM inventory WHERE product_id IN (SELECT id FROM products WHERE is_sample = TRUE)");
      await count("DELETE FROM products WHERE is_sample = TRUE");
      await count("DELETE FROM warehouses WHERE is_sample = TRUE");
    } else if (scope === "orders") {
      await count("DELETE FROM deliveries");
      await count("DELETE FROM orders");
      await db.query("UPDATE inventory SET reserved_qty = 0");
    } else if (scope === "simulations") {
      await count("DELETE FROM route_geometries");
      await count("DELETE FROM simulation_stops");
      await count("DELETE FROM simulation_routes");
      await count("DELETE FROM simulation_orders");
      await count("DELETE FROM simulations");
      await count("DELETE FROM trips WHERE simulation_id IS NOT NULL");
      await count("DELETE FROM cost_records WHERE kind IN ('baseline','optimized','auto')");
    } else if (scope === "selected") {
      const parts = new Set<string>(Array.isArray(body.parts) ? body.parts : []);
      if (!parts.size) return Response.json({ ok: false, message: "هیچ بخشی انتخاب نشده است." }, { status: 400 });
      if (parts.has("orders")) {
        await count("DELETE FROM deliveries");
        await count("DELETE FROM orders");
        await db.query("UPDATE inventory SET reserved_qty = 0");
      }
      if (parts.has("simulations")) {
        await count("DELETE FROM route_geometries");
        await count("DELETE FROM simulation_stops");
        await count("DELETE FROM simulation_routes");
        await count("DELETE FROM simulation_orders");
        await count("DELETE FROM simulations");
        await count("DELETE FROM trips WHERE simulation_id IS NOT NULL");
        await count("DELETE FROM cost_records WHERE kind IN ('baseline','optimized','auto')");
      }
      if (parts.has("trips")) await count("DELETE FROM trips");
      if (parts.has("costs")) await count("DELETE FROM cost_records");
      if (parts.has("stores")) {
        const o = await db.query("SELECT COUNT(*)::int AS c FROM orders");
        if ((o.rows[0] as any).c > 0) {
          return Response.json({ ok: false, message: "برای حذف فروشگاه‌ها ابتدا سفارش‌ها را پاک کنید." }, { status: 409 });
        }
        await count("DELETE FROM stores");
      }
      if (parts.has("vehicles")) {
        const t = await db.query("SELECT COUNT(*)::int AS c FROM trips");
        const r = await db.query("SELECT COUNT(*)::int AS c FROM simulation_routes WHERE vehicle_id IS NOT NULL");
        if ((t.rows[0] as any).c > 0 || (r.rows[0] as any).c > 0) {
          return Response.json({ ok: false, message: "برای حذف ناوگان ابتدا سفرها و مسیرها را پاک کنید." }, { status: 409 });
        }
        await count("DELETE FROM vehicles");
      }
      if (parts.has("inventory")) {
        await count("DELETE FROM inventory_transactions");
        await count("DELETE FROM inventory");
      }
      if (parts.has("products")) {
        const oi = await db.query("SELECT COUNT(*)::int AS c FROM order_items");
        if ((oi.rows[0] as any).c > 0) {
          return Response.json({ ok: false, message: "برای حذف کالاها ابتدا سفارش‌ها را پاک کنید." }, { status: 409 });
        }
        await count("DELETE FROM products");
      }
    } else if (scope === "all") {
      await count("DELETE FROM deliveries");
      await count("DELETE FROM route_geometries");
      await count("DELETE FROM simulation_stops");
      await count("DELETE FROM simulation_routes");
      await count("DELETE FROM simulation_orders");
      await count("DELETE FROM simulations");
      await count("DELETE FROM trips");
      await count("DELETE FROM cost_records");
      await count("DELETE FROM order_items");
      await count("DELETE FROM orders");
      await count("DELETE FROM inventory_transactions");
      await count("DELETE FROM inventory");
      await count("DELETE FROM products");
      await count("DELETE FROM stores");
      await count("DELETE FROM vehicles");
      await count("DELETE FROM warehouses");
    } else {
      return Response.json({ ok: false, message: "دامنه پاک‌سازی نامعتبر است." }, { status: 400 });
    }

    await logAudit(db, {
      entity: "system",
      entityId: "clear",
      action: "clear",
      oldData: { scope },
      newData: { deleted },
      userId: user.id,
    });
    return ok({ scope, deleted });
  });
}
