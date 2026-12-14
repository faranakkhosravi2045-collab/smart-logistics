"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Download, Package, AlertTriangle } from "lucide-react";
import { api } from "@/components/hooks";
import { PageHeader, Card, Modal, ConfirmDialog, Field, Spinner, Badge } from "@/components/ui";
import DataTable, { Column } from "@/components/DataTable";
import { useToast } from "@/components/Toast";
import { fmtMoney, fmtNum, fmtWeight, fmtVolume } from "@/lib/format";
import type { InventoryItem } from "@/lib/types";

const EMPTY = {
  code: "",
  name: "",
  category: "",
  unit: "عدد",
  weight_per_unit: 0,
  volume_per_unit: 0,
  purchase_price: 0,
  min_stock: 0,
};

export default function ProductsPage() {
  const [rows, setRows] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState<any>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [del, setDel] = useState<InventoryItem | null>(null);
  const toast = useToast();

  const load = async () => {
    try {
      setRows(await api("/api/products"));
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY);
    setModal(true);
  };
  const openEdit = (p: InventoryItem) => {
    setEditing(p);
    setForm({
      code: p.code,
      name: p.name,
      category: p.category || "",
      unit: p.unit,
      weight_per_unit: p.weight_per_unit,
      volume_per_unit: p.volume_per_unit,
      purchase_price: p.purchase_price,
      min_stock: p.min_stock,
    });
    setModal(true);
  };

  const save = async () => {
    if (!form.code || !form.name) return toast("کد و نام کالا الزامی است.", "error");
    setSaving(true);
    try {
      if (editing) await api(`/api/products/${editing.id}`, { method: "PUT", body: JSON.stringify(form) });
      else await api("/api/products", { method: "POST", body: JSON.stringify(form) });
      toast(editing ? "کالا ویرایش شد." : "کالا جدید ثبت شد.");
      setModal(false);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!del) return;
    try {
      await api(`/api/products/${del.id}`, { method: "DELETE" });
      toast("کالا حذف شد.");
      setDel(null);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
      setDel(null);
    }
  };

  const columns: Column<InventoryItem>[] = [
    {
      key: "name",
      header: "کالا",
      render: (p) => (
        <div>
          <p className="font-semibold text-ink">{p.name}</p>
          <p className="num text-[11px] text-slate-400">{p.code} — {p.category || "بدون دسته"}</p>
        </div>
      ),
      sort: (p) => p.name,
    },
    { key: "unit", header: "واحد", render: (p) => p.unit },
    { key: "weight", header: "وزن واحد", render: (p) => fmtWeight(p.weight_per_unit), hideOnMobile: true },
    { key: "volume", header: "حجم واحد", render: (p) => fmtVolume(p.volume_per_unit), hideOnMobile: true },
    { key: "purchase_price", header: "قیمت خرید", render: (p) => fmtMoney(p.purchase_price), sort: (p) => p.purchase_price },
    { key: "qty", header: "موجودی", align: "center", render: (p) => fmtNum(p.qty), sort: (p) => p.qty },
    {
      key: "available",
      header: "در دسترس",
      align: "center",
      render: (p) =>
        Number(p.available) < Number(p.min_stock) ? (
          <span className="flex items-center justify-center gap-1 font-bold text-rose-600">
            <AlertTriangle size={12} /> {fmtNum(p.available)}
          </span>
        ) : (
          <span className="font-bold text-emerald-600">{fmtNum(p.available)}</span>
        ),
      sort: (p) => p.available,
    },
    { key: "min_stock", header: "حداقل", align: "center", render: (p) => fmtNum(p.min_stock) },
    {
      key: "actions",
      header: "عملیات",
      render: (p) => (
        <div className="flex items-center gap-1">
          <button className="btn-ghost btn-xs" onClick={() => openEdit(p)}>
            <Pencil size={14} />
          </button>
          <button className="btn-ghost btn-xs text-rose-600" onClick={() => setDel(p)}>
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="مدیریت کالاها"
        subtitle={`${fmtNum(rows.length)} کالا — مشخصات وزن، حجم و حداقل موجودی برای شبیه‌سازی`}
        actions={
          <>
            <a className="btn-ghost" href="/api/export/inventory" download>
              <Download size={15} /> CSV
            </a>
            <button className="btn-primary" onClick={openAdd}>
              <Plus size={16} /> افزودن کالا
            </button>
          </>
        }
      />

      {loading ? (
        <Spinner />
      ) : (
        <Card noPad className="p-3">
          <DataTable rows={rows} columns={columns} searchKeys={["name", "code", "category"]} searchPlaceholder="جست‌وجوی کالا…" pageSize={10} />
        </Card>
      )}

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? "ویرایش کالا" : "افزودن کالای جدید"}
        size="lg"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setModal(false)}>
              انصراف
            </button>
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? "در حال ذخیره…" : "ذخیره کالا"}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="کد کالا" required>
            <input className="input num" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="PR-007" />
          </Field>
          <Field label="نام کالا" required>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="دسته‌بندی">
            <input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </Field>
          <Field label="واحد شمارش">
            <input className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
          </Field>
          <Field label="وزن هر واحد (کیلوگرم)" required>
            <input className="input num" type="number" step="0.1" value={form.weight_per_unit} onChange={(e) => setForm({ ...form, weight_per_unit: Number(e.target.value) })} />
          </Field>
          <Field label="حجم هر واحد (متر مکعب)" required>
            <input className="input num" type="number" step="0.001" value={form.volume_per_unit} onChange={(e) => setForm({ ...form, volume_per_unit: Number(e.target.value) })} />
          </Field>
          <Field label="قیمت خرید (تومان)">
            <input className="input num" type="number" value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: Number(e.target.value) })} />
          </Field>
          <Field label="حداقل موجودی">
            <input className="input num" type="number" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: Number(e.target.value) })} />
          </Field>
        </div>
        <div className="mt-3 rounded-xl bg-blue-50/60 p-3 text-[11px] leading-6 text-brand-700">
          وزن و حجم هر واحد در محاسبات ظرفیت خودرو و مسیریابی استفاده می‌شود. حداقل موجودی برای هشدار کمبود به کار می‌رود.
        </div>
      </Modal>

      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        title="حذف کالا"
        message={
          <>
            کالا <span className="font-bold text-ink">{del?.name}</span> حذف شود؟ اگر در سفارش یا موجودی استفاده شده باشد، حذف انجام نمی‌شود.
          </>
        }
        confirmText="حذف کالا"
      />
    </div>
  );
}
