import type { PGlite } from "@electric-sql/pglite";
import { HttpError } from "./http";

async function defaultWarehouse(db: any): Promise<number> {
  const res = await db.query("SELECT id FROM warehouses ORDER BY is_default DESC, id ASC LIMIT 1");
  return res.rows[0]?.id ?? 1;
}

async function orderItems(db: any, orderId: number, warehouseId: number) {
  const res = await db.query(
    `SELECT oi.product_id, oi.qty, p.name, i.qty AS stock, i.reserved_qty
     FROM order_items oi JOIN products p ON p.id = oi.product_id
     JOIN inventory i ON i.product_id = oi.product_id AND i.warehouse_id = $2
     WHERE oi.order_id = $1`,
    [orderId, warehouseId]
  );
  return res.rows as any[];
}

export async function reserveOrderStock(db: any, orderId: number, userId?: number | null): Promise<void> {
  const whId = await defaultWarehouse(db);
  const items = await orderItems(db, orderId, whId);
  if (!items.length) throw new HttpError(400, "این سفارش آیتمی ندارد.");
  for (const it of items) {
    const available = Number(it.stock) - Number(it.reserved_qty);
    if (available + 0.001 < Number(it.qty)) {
      throw new HttpError(409, `موجودی کافی برای «${it.name}» وجود ندارد. موجود در دسترس: ${Math.max(0, available)}`);
    }
  }
  for (const it of items) {
    await db.query("UPDATE inventory SET reserved_qty = reserved_qty + $1, updated_at = now() WHERE product_id = $2", [
      it.qty,
      it.product_id,
    ]);
    await db.query(
      "INSERT INTO inventory_transactions (warehouse_id, product_id, tx_type, qty, ref_type, ref_id, note, user_id) VALUES ($1,$2,'reserve',$3,'order',$4,$5,$6)",
      [whId, it.product_id, it.qty, orderId, `رزرو برای سفارش ${orderId}`, userId ?? null]
    );
  }
  await db.query("UPDATE orders SET reserved_at = now(), updated_at = now() WHERE id = $1", [orderId]);
}

export async function releaseOrderStock(db: any, orderId: number, userId?: number | null): Promise<void> {
  const whId = await defaultWarehouse(db);
  const items = await orderItems(db, orderId, whId);
  for (const it of items) {
    await db.query("UPDATE inventory SET reserved_qty = GREATEST(0, reserved_qty - $1), updated_at = now() WHERE product_id = $2", [
      it.qty,
      it.product_id,
    ]);
    await db.query(
      "INSERT INTO inventory_transactions (warehouse_id, product_id, tx_type, qty, ref_type, ref_id, note, user_id) VALUES ($1,$2,'release',$3,'order',$4,$5,$6)",
      [whId, it.product_id, it.qty, orderId, `آزادسازی رزرو سفارش ${orderId}`, userId ?? null]
    );
  }
  await db.query("UPDATE orders SET reserved_at = NULL, updated_at = now() WHERE id = $1", [orderId]);
}

export async function consumeOrderStock(db: any, orderId: number, userId?: number | null): Promise<void> {
  const whId = await defaultWarehouse(db);
  const items = await orderItems(db, orderId, whId);
  for (const it of items) {
    await db.query(
      "UPDATE inventory SET qty = qty - $1, reserved_qty = GREATEST(0, reserved_qty - $1), updated_at = now() WHERE product_id = $2",
      [it.qty, it.product_id]
    );
    await db.query(
      "INSERT INTO inventory_transactions (warehouse_id, product_id, tx_type, qty, ref_type, ref_id, note, user_id) VALUES ($1,$2,'out',$3,'delivery',$4,$5,$6)",
      [whId, it.product_id, it.qty, orderId, `تحویل سفارش ${orderId}`, userId ?? null]
    );
  }
  await db.query("UPDATE orders SET reserved_at = NULL, updated_at = now() WHERE id = $1", [orderId]);
}
