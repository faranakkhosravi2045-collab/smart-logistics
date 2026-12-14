import type { PGlite } from "@electric-sql/pglite";

export interface AuditInput {
  entity: string;
  entityId?: string | number | null;
  action: string;
  oldData?: any;
  newData?: any;
  userId?: number | null;
}

export async function logAudit(db: PGlite, input: AuditInput): Promise<void> {
  await db.query(
    "INSERT INTO audit_logs (entity, entity_id, action, old_data, new_data, user_id) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6)",
    [
      input.entity,
      input.entityId == null ? null : String(input.entityId),
      input.action,
      input.oldData ? JSON.stringify(input.oldData) : null,
      input.newData ? JSON.stringify(input.newData) : null,
      input.userId ?? null,
    ]
  );
}

export const AUDIT_LABELS: Record<string, string> = {
  create: "ایجاد",
  update: "ویرایش",
  delete: "حذف",
  status: "تغییر وضعیت",
  reserve: "رزرو موجودی",
  release: "آزادسازی رزرو",
  deliver: "ثبت تحویل",
  inventory_in: "ورود کالا",
  inventory_out: "خروج کالا",
  inventory_adjust: "اصلاح موجودی",
  login: "ورود",
  simulation: "اجرای شبیه‌سازی",
  settings: "تغییر تنظیمات",
  clear: "پاک‌سازی",
  seed: "راه‌اندازی داده",
};

export const ENTITY_LABELS: Record<string, string> = {
  store: "فروشگاه",
  order: "سفارش",
  product: "کالا",
  inventory: "موجودی",
  vehicle: "خودرو",
  user: "کاربر",
  simulation: "شبیه‌سازی",
  settings: "تنظیمات",
  system: "سیستم",
  delivery: "تحویل",
  cost: "هزینه",
  warehouse: "انبار",
  trip: "سفر",
};
