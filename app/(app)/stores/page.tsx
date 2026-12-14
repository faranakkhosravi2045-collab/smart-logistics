"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Eye, Download, MapPin, Phone, Clock } from "lucide-react";
import { api } from "@/components/hooks";
import {
  PageHeader,
  Card,
  Modal,
  ConfirmDialog,
  Badge,
  Field,
  EmptyState,
  Spinner,
  InfoRow,
} from "@/components/ui";
import DataTable, { Column } from "@/components/DataTable";
import LocationPicker from "@/components/LocationPicker";
import TimeInput from "@/components/TimeInput";
import { useToast } from "@/components/Toast";
import { fmtMoney, fmtNum, ORDER_STATUS_LABEL, ORDER_STATUS_COLOR } from "@/lib/format";
import { formatJalaliDateTime } from "@/lib/jalali";
import type { Store, Order } from "@/lib/types";

const emptyForm = {
  code: "",
  name: "",
  manager: "",
  phone: "",
  address: "",
  lat: 35.7219,
  lng: 51.3347,
  window_start: "08:00",
  window_end: "17:00",
  notes: "",
  is_active: true,
};

export default function StoresPage() {
  const [rows, setRows] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Store | null>(null);
  const [form, setForm] = useState<any>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<Store | null>(null);
  const [detailOrders, setDetailOrders] = useState<Order[]>([]);
  const [del, setDel] = useState<Store | null>(null);
  const toast = useToast();

  const load = async () => {
    try {
      const data = await api("/api/stores");
      setRows(data);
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
    setForm(emptyForm);
    setModal(true);
  };
  const openEdit = (s: Store) => {
    setEditing(s);
    setForm({ ...emptyForm, ...s });
    setModal(true);
  };
  const openDetail = async (s: Store) => {
    setDetail(s);
    try {
      setDetailOrders(await api(`/api/stores/${s.id}/orders`));
    } catch {
      setDetailOrders([]);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      if (editing) await api(`/api/stores/${editing.id}`, { method: "PUT", body: JSON.stringify(form) });
      else await api("/api/stores", { method: "POST", body: JSON.stringify(form) });
      toast(editing ? "فروشگاه ویرایش شد." : "فروشگاه جدید ثبت شد.");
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
      await api(`/api/stores/${del.id}`, { method: "DELETE" });
      toast("فروشگاه حذف شد.");
      setDel(null);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
      setDel(null);
    }
  };

  const toggle = async (s: Store) => {
    try {
      await api(`/api/stores/${s.id}`, { method: "PUT", body: JSON.stringify({ ...s, is_active: !s.is_active }) });
      await load();
      toast(s.is_active ? "فروشگاه غیرفعال شد." : "فروشگاه فعال شد.");
    } catch (e: any) {
      toast(e.message, "error");
    }
  };

  const columns: Column<Store>[] = [
    {
      key: "code",
      header: "کد",
      render: (s) => <span className="num font-semibold text-navy-900">{s.code}</span>,
      sort: (s) => s.code,
    },
    { key: "name", header: "نام فروشگاه", render: (s) => <span className="font-semibold">{s.name}</span>, sort: (s) => s.name },
    {
      key: "coords",
      header: "مختصات",
      hideOnMobile: true,
      render: (s) => (
        <span className="num text-[11px] text-slate-500" dir="ltr">
          {s.lat.toFixed(5)}، {s.lng.toFixed(5)}
        </span>
      ),
    },
    { key: "orders_count", header: "تعداد سفارش", align: "center", render: (s) => fmtNum(s.orders_count || 0), sort: (s) => s.orders_count || 0 },
    { key: "orders_qty", header: "مقدار سفارش", align: "center", render: (s) => fmtNum(s.orders_qty || 0), sort: (s) => s.orders_qty || 0 },
    {
      key: "is_active",
      header: "وضعیت",
      render: (s) => (
        <Badge color={s.is_active ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-500 ring-slate-200"}>
          {s.is_active ? "فعال" : "غیرفعال"}
        </Badge>
      ),
      sort: (s) => (s.is_active ? 1 : 0),
    },
    {
      key: "actions",
      header: "عملیات",
      render: (s) => (
        <div className="flex items-center gap-1">
          <button className="btn-ghost btn-xs" onClick={(e) => { e.stopPropagation(); openDetail(s); }} title="مشاهده">
            <Eye size={14} />
          </button>
          <button className="btn-ghost btn-xs" onClick={(e) => { e.stopPropagation(); openEdit(s); }} title="ویرایش">
            <Pencil size={14} />
          </button>
          <button className="btn-ghost btn-xs" onClick={(e) => { e.stopPropagation(); toggle(s); }} title="فعال/غیرفعال">
            {s.is_active ? "غیرفعال" : "فعال"}
          </button>
          <button className="btn-ghost btn-xs text-rose-600" onClick={(e) => { e.stopPropagation(); setDel(s); }} title="حذف">
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="مدیریت فروشگاه‌ها"
        subtitle={`${fmtNum(rows.length)} فروشگاه — اطلاعات تماس، پنجره زمانی و موقعیت جغرافیایی`}
        actions={
          <>
            <a className="btn-ghost" href="/api/export/stores" download>
              <Download size={15} /> CSV
            </a>
            <button className="btn-primary" onClick={openAdd}>
              <Plus size={16} /> افزودن فروشگاه
            </button>
          </>
        }
      />

      {loading ? <Spinner /> : (
        <Card noPad className="p-3">
          <DataTable
            rows={rows}
            columns={columns}
            searchKeys={["name", "code", "manager", "address"]}
            searchPlaceholder="جست‌وجوی نام، کد یا مسئول…"
            onRowClick={openDetail}
            pageSize={10}
          />
        </Card>
      )}

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? "ویرایش فروشگاه" : "افزودن فروشگاه جدید"}
        subtitle="تمام اطلاعات پس از ذخیره در پایگاه داده ثبت می‌شود"
        size="lg"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setModal(false)}>
              انصراف
            </button>
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? "در حال ذخیره…" : "ذخیره اطلاعات"}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="کد فروشگاه" required>
            <input className="input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="ST-13" />
          </Field>
          <Field label="نام فروشگاه" required>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="فروشگاه …" />
          </Field>
          <Field label="نام مسئول">
            <input className="input" value={form.manager || ""} onChange={(e) => setForm({ ...form, manager: e.target.value })} />
          </Field>
          <Field label="شماره تماس">
            <input className="input num" dir="ltr" value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="آدرس" className="sm:col-span-2">
            <input className="input" value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </Field>
          <Field label="ساعت شروع دریافت">
            <TimeInput value={form.window_start} onChange={(v) => setForm({ ...form, window_start: v })} />
          </Field>
          <Field label="ساعت پایان دریافت">
            <TimeInput value={form.window_end} onChange={(v) => setForm({ ...form, window_end: v })} />
          </Field>
          <Field label="انتخاب موقعیت روی نقشه" className="sm:col-span-2" hint="موقعیت مبدأ مسیریابی جاده‌ای همین نقطه است.">
            <LocationPicker
              lat={Number(form.lat) || 0}
              lng={Number(form.lng) || 0}
              onChange={(la, lo) => setForm({ ...form, lat: la, lng: lo })}
            />
          </Field>
          <Field label="توضیحات" className="sm:col-span-2">
            <textarea className="input min-h-[70px]" value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            فروشگاه فعال است
          </label>
        </div>
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.name || ""}
        subtitle={detail ? `${detail.code} — ${detail.address}` : ""}
        size="xl"
      >
        {detail && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-100 p-3">
                <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-500">
                  <MapPin size={14} className="text-brand-600" /> موقعیت و تماس
                </div>
                <InfoRow label="مسئول" value={detail.manager || "—"} />
                <InfoRow label="تلفن" value={detail.phone || "—"} />
                <InfoRow
                  label="مختصات"
                  value={
                    <span dir="ltr" className="text-[11px]">
                      {detail.lat.toFixed(5)}، {detail.lng.toFixed(5)}
                    </span>
                  }
                />
                <InfoRow label="پنجره دریافت" value={`${detail.window_start} تا ${detail.window_end}`} />
                <InfoRow label="تعداد سفارش" value={fmtNum(detail.orders_count || 0)} />
                <InfoRow label="مقدار سفارش" value={fmtNum(detail.orders_qty || 0)} />
              </div>
              <button
                className="btn-ghost w-full"
                onClick={() => {
                  setDetail(null);
                  openEdit(detail);
                }}
              >
                <Pencil size={15} /> ویرایش اطلاعات
              </button>
            </div>
            <div className="lg:col-span-2">
              <p className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-500">
                <Clock size={14} className="text-brand-600" /> سفارش‌ها و تاریخچه ارسال
              </p>
              {detailOrders.length === 0 ? (
                <EmptyState title="سفارشی ثبت نشده است" />
              ) : (
                <div className="max-h-[420px] overflow-auto rounded-xl border border-slate-200">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-right">شماره</th>
                        <th className="px-3 py-2 text-right">تاریخ</th>
                        <th className="px-3 py-2 text-right">وضعیت</th>
                        <th className="px-3 py-2 text-right">مقدار</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailOrders.map((o) => (
                        <tr key={o.id} className="border-t border-slate-100">
                          <td className="num px-3 py-2 font-semibold text-navy-900">{o.number}</td>
                          <td className="num px-3 py-2 text-slate-500">{formatJalaliDateTime(o.created_at)}</td>
                          <td className="px-3 py-2">
                            <Badge color={ORDER_STATUS_COLOR[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                          </td>
                          <td className="num px-3 py-2">{fmtNum(o.total_qty || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        title="حذف فروشگاه"
        message={
          <>
            آیا از حذف <span className="font-bold text-ink">{del?.name}</span> مطمئن هستید؟ این عملیات قابل بازگشت نیست و در صورت وجود سفارش انجام
            نمی‌شود.
          </>
        }
        confirmText="حذف کن"
      />
    </div>
  );
}
