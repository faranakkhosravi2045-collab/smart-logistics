import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { guard } from "@/lib/http";

export const dynamic = "force-dynamic";

const TABLES = [
  "warehouses",
  "products",
  "inventory",
  "inventory_transactions",
  "stores",
  "orders",
  "order_items",
  "vehicles",
  "simulations",
  "simulation_orders",
  "simulation_routes",
  "simulation_stops",
  "route_geometries",
  "trips",
  "deliveries",
  "cost_records",
  "settings",
  "audit_logs",
];

export async function GET() {
  return guard(async () => {
    await requireAdmin();
    const db = await getDb();
    const data: Record<string, any[]> = {};
    for (const table of TABLES) {
      const res = await db.query(`SELECT * FROM ${table}`);
      data[table] = res.rows;
    }
    const users = await db.query("SELECT id, name, username, role, is_active, created_at FROM users");
    data.users = users.rows;
    const payload = {
      app: "SMART LOGISTICS",
      version: "1.0",
      generated_at: new Date().toISOString(),
      note: "نسخه پشتیبان از پایگاه داده؛ رمزهای عبور در فایل ذخیره نشده‌اند.",
      data,
    };
    return new Response(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="smart-logistics-backup-${new Date().toISOString().slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
