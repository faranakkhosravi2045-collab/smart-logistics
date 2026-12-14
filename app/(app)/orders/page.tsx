"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  Download,
  Filter,
  RotateCcw,
  Lock,
  CheckCircle2,
  XCircle,
  Package,
  Save,
} from "lucide-react";
import { api } from "@/components/hooks";
import {
  PageHeader,
  Card,
  Modal,
  ConfirmDialog,
  Badge,
  Field,
  Spinner,
  EmptyState,
  Tabs,
  InfoRow,
} from "@/components/ui";
import DataTable, { Column } from "@/components/DataTable";
import JalaliDateInput from "@/components/JalaliDateInput";
import TimeInput from "@/components/TimeInput";
import { useToast } from "@/components/Toast";
import {
  fmtNum,
  fmtWeight,
  fmtVolume,
  fmtMoney,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_COLOR,
  PRIORITY_LABEL,
  PRIORITY_COLOR,
} from "@/lib/format";
import { formatJalaliDateTime, formatIsoDateJalali } from "@/lib/jalali";
import type { Order, Product, Store } from "@/lib/types";

const EMPTY_FORM = {
  store_id: "",
  priority: "normal",
  requested_date: "",
  requested_time: "10:00",
  note: "",
  items: [{ product_id: "", qty: 1 }],
};

export default function OrdersPage() {
  const [rows, setRows] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [storeId, setStoreId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [form, setForm] = useState<any>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detail, setDetail] = useState<any>(null);
  const [del, setDel] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState("");
  const toast = useToast();

  useEffect(() => {
    Promise.all([api("/api/stores"), api("/api/products")]).then(([s, p]) => {
      setStores(s);
      setProducts(p);
    });
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (status !== "all") params.set("status", status);
      if (storeId) params.set("storeId", storeId);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      params.set("pageSize", "100");
      const data = await api(`/api/orders?${params.toString()}`);
      setRows(data.rows);
      setTotal(data.total);
      setStats(data.stats || {});
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, status, storeId, from, to]);

  const reset = () => {
    setQ("");
    setStatus("all");
    setStoreId("");
    setFrom("");
    setTo("");
  };

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModal(true);
  };

  const openEdit = async (o: Order) => {
    const d = await api(`/api/orders/${o.id}`);
    setEditing(o);
    setForm({
      store_id: d.store_id,
      priority: d.priority,
      requested_date: d.requested_date || "",
      requested_time: d.requested_time || "10:00",
      note: d.note || "",
      items: (d.items || []).map((i: any) => ({ product_id: String(i.product_id), qty: Number(i.qty) })),
    });
    setModal(true);
  };

  const save = async () => {
    const items = form.items.map((i: any) => ({ product_id: Number(i.product_id), qty: Number(i.qty) }));
    if (!form.store_id) return toast("فروشگاه را انتخاب کنید.", "error");
    if (items.some((i: any) => !i.product_id || i.qty <= 0)) return toast("کالا و تعداد را درست وارد کنید.", "error");
    setSaving(true);
    try {
      if (editing) await api(`/api/orders/${editing.id}`, { method: "PUT", body: JSON.stringify({ ...form, items }) });
      else await api("/api/orders", { method: "POST", body: JSON.stringify({ ...form, items }) });
      toast(editing ? "سفارش ویرایش شد." : "سفارش جدید ثبت شد و موجودی بررسی شد.");
      setModal(false);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (o: Order) => {
    try {
      setDetail(await api(`/api/orders/${o.id}`));
      setNextStatus("");
    } catch (e: any) {
      toast(e.message, "error");
    }
  };

  const remove = async () => {
    if (!del) return;
    try {
      await api(`/api/orders/${del.id}`, { method: "DELETE" });
      toast("سفارش حذف شد.");
      setDel(null);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
      setDel(null);
    }
  };

  const changeStatus = async () => {
    if (!detail || !nextStatus) return;
    try {
      await api(`/api/orders/${detail.id}/status`, { method: "POST", body: JSON.stringify({ status: nextStatus }) });
      toast("وضعیت سفارش تغییر کرد.");
      setNextStatus("");
      await openDetail(detail);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    }
  };

  const reserve = async () => {
    if (!detail) return;
    try {
      await api(`/api/orders/${detail.id}/reserve`, { method: "POST", body: "{}" });
      toast("موجودی برای سفارش رزرو شد.");
      await openDetail(detail);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    }
  };

  const addItem = () => setForm({ ...form, items: [...form.items, { product_id: "", qty: 1 }] });
  const updateItem = (idx: number, key: string, value: any) => {
    const items = form.items.map((it: any, i: number) => (i === idx ? { ...it, [key]: value } : it));
    setForm({ ...form, items });
  };
  const removeItem = (idx: number) => setForm({ ...form, items: form.items.filter((_: any, i: number) => i !== idx) });

  const exportHref = () => {
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    return `/api/export/orders?${p.toString()}`;
  };

  const columns: Column<Order>[] = [
    {
      key: "number",
      header: "شماره سفارش",
      render: (o) => <span className="num font-bold text-navy-900">{o.number}</span>,
      sort: (o) => o.number,
    },
    { key: "store_name", header: "فروشگاه", render: (o) => <span className="font-medium">{o.store_name}</span>, sort: (o) => o.store_name || "" },
    {
      key: "created_at",
      header: "تاریخ ثبت",
      render: (o) => <span className="num text-xs text-slate-500">{formatJalaliDateTime(o.created_at)}</span>,
      sort: (o) => o.created_at,
      hideOnMobile: true,
    },
    { key: "total_qty", header: "مقدار", align: "center", render: (o) => fmtNum(o.total_qty), sort: (o) => o.total_qty || 0 },
    {
      key: "total_weight",
      header: "وزن",
      hideOnMobile: true,
      render: (o) => fmtWeight(o.total_weight),
      sort: (o) => o.total_weight || 0,
    },
    {
      key: "priority",
      header: "اولویت",
      render: (o) => <Badge color={PRIORITY_COLOR[o.priority]}>{PRIORITY_LABEL[o.priority]}</Badge>,
    },
    {
      key: "status",
      header: "وضعیت",
      render: (o) => (
        <div className="flex flex-col items-start gap-1">
          <Badge color={ORDER_STATUS_COLOR[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
          {o.reserved_at && <span className="text-[10px] text-emerald-600">رزرو موجودی</span>}
        </div>
      ),
    },
    {
      key: "actions",
      header: "عملیات",
      render: (o) => (
        <div className="flex items-center gap-1">
          <button className="btn-ghost btn-xs" onClick={(e) => { e.stopPropagation(); openDetail(o); }} title="مشاهده">
            <Eye size={14} />
          </button>
          <button className="btn-ghost btn-xs" onClick={(e) => { e.stopPropagation(); openEdit(o); }} title="ویرایش">
            <Pencil size={14} />
          </button>
          <button
            className="btn-ghost btn-xs text-rose-600"
            onClick={(e) => { e.stopPropagation(); setDel(o); }}
            title="حذف"
            disabled={o.status === "delivered"}
          >
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="مدیریت سفارش‌ها"
        subtitle={`${fmtNum(total)} سفارش در فیلتر فعلی — ثبت، ویرایش، رزرو موجودی و تاریخچه`}
        actions={
          <>
            <a className="btn-ghost" href={exportHref()} download>
              <Download size={15} /> CSV
            </a>
            <button className="btn-primary" onClick={openAdd}>
              <Plus size={16} /> ثبت سفارش جدید
            </button>
          </>
        }
      />

      <Card className="mb-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <button
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              status === "all" ? "bg-navy-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
            onClick={() => setStatus("all")}
          >
            همه ({fmtNum(Object.values(stats).reduce((a, b) => a + b, 0))})
          </button>
          {Object.entries(stats).map(([k, v]) => (
            <button
              key={k}
              onClick={() => setStatus(k)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                status === k ? "bg-navy-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {ORDER_STATUS_LABEL[k] || k} ({fmtNum(v)})
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="label">جست‌وجو</label>
            <input className="input" placeholder="شماره یا فروشگاه…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div>
            <label className="label">وضعیت</label>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">همه وضعیت‌ها</option>
              {Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">فروشگاه</label>
            <select className="input" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
              <option value="">همه فروشگاه‌ها</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">از تاریخ (شمسی)</label>
            <JalaliDateInput value={from} onChange={setFrom} />
          </div>
          <div>
            <label className="label">تا تاریخ (شمسی)</label>
            <JalaliDateInput value={to} onChange={setTo} />
          </div>
          <div className="flex items-end">
            <button className="btn-ghost w-full" onClick={reset}>
              <RotateCcw size={14} /> پاک‌سازی فیلتر
            </button>
          </div>
        </div>
      </Card>

      {loading ? (
        <Spinner />
      ) : (
        <Card noPad className="p-3">
          <DataTable rows={rows} columns={columns} pageSize={15} onRowClick={openDetail} searchKeys={[]} />
        </Card>
      )}

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? "ویرایش سفارش" : "ثبت سفارش جدید"}
        subtitle="موجودی در لحظه ثبت بررسی می‌شود؛ در صورت کمبود، سیستم هشدار می‌دهد"
        size="lg"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setModal(false)}>
              انصراف
            </button>
            <button className="btn-primary" onClick={save} disabled={saving}>
              <Save size={15} /> {saving ? "در حال ذخیره…" : "ثبت سفارش"}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="فروشگاه" required>
            <select className="input" value={form.store_id} onChange={(e) => setForm({ ...form, store_id: e.target.value })}>
              <option value="">— انتخاب کنید —</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="اولویت سفارش">
            <select className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="high">زیاد</option>
              <option value="normal">متوسط</option>
              <option value="low">کم</option>
            </select>
          </Field>
          <Field label="تاریخ تحویل درخواستی (شمسی)">
            <JalaliDateInput value={form.requested_date} onChange={(v) => setForm({ ...form, requested_date: v })} />
          </Field>
          <Field label="ساعت تحویل">
            <TimeInput value={form.requested_time} onChange={(v) => setForm({ ...form, requested_time: v })} />
          </Field>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-bold text-slate-600">کالاهای سفارش</p>
            <button className="btn-ghost btn-xs" onClick={addItem}>
              <Plus size={13} /> افزودن کالا
            </button>
          </div>
          <div className="space-y-2">
            {form.items.map((it: any, idx: number) => (
              <div key={idx} className="grid grid-cols-[1fr_100px_auto] gap-2 rounded-xl border border-slate-100 bg-slate-50/50 p-2">
                <select className="input" value={it.product_id} onChange={(e) => updateItem(idx, "product_id", e.target.value)}>
                  <option value="">— کالا —</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code}) — {p.unit}
                    </option>
                  ))}
                </select>
                <input
                  className="input num"
                  type="number"
                  min="1"
                  value={it.qty}
                  onChange={(e) => updateItem(idx, "qty", Number(e.target.value))}
                />
                <button className="btn-ghost btn-xs text-rose-600" onClick={() => removeItem(idx)} disabled={form.items.length === 1}>
                  <XCircle size={14} />
                </button>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-400">وزن و حجم سفارش از مشخصات کالا محاسبه و در شبیه‌سازی استفاده می‌شود.</p>
        </div>

        <div className="mt-4">
          <Field label="توضیحات">
            <textarea className="input min-h-[64px]" value={form.note || ""} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </Field>
        </div>
      </Modal>

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={`سفارش ${detail?.number || ""}`}
        subtitle={detail ? `${detail.store_name} — ثبت در ${formatJalaliDateTime(detail.created_at)}` : ""}
        size="xl"
      >
        {detail && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-100 p-3">
                <InfoRow label="فروشگاه" value={detail.store_name} />
                <InfoRow label="وضعیت" value={<Badge color={ORDER_STATUS_COLOR[detail.status]}>{ORDER_STATUS_LABEL[detail.status]}</Badge>} />
                <InfoRow label="اولویت" value={PRIORITY_LABEL[detail.priority]} />
                <InfoRow label="تاریخ تحویل درخواستی" value={detail.requested_date ? formatIsoDateJalali(detail.requested_date) : "—"} />
                <InfoRow label="ساعت تحویل" value={detail.requested_time || "—"} />
                <InfoRow label="رزرو موجودی" value={detail.reserved_at ? formatJalaliDateTime(detail.reserved_at) : "نشده"} />
                <InfoRow label="تحویل" value={detail.delivery ? formatJalaliDateTime(detail.delivery.delivered_at) : "ثبت نشده"} />
              </div>
              {detail.status !== "delivered" && detail.status !== "cancelled" && (
                <button
                  className="btn-green w-full"
                  onClick={reserve}
                  disabled={!!detail.reserved_at || detail.status === "shipping"}
                >
                  <Lock size={15} /> {detail.reserved_at ? "موجودی رزرو شده است" : "رزرو موجودی سفارش"}
                </button>
              )}
              <div>
                <label className="label">تغییر وضعیت</label>
                <div className="flex gap-2">
                  <select className="input" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                    <option value="">— انتخاب —</option>
                    {Object.entries(ORDER_STATUS_LABEL)
                      .filter(([k]) => k !== "delivered" && k !== detail.status)
                      .map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                  </select>
                  <button className="btn-ghost" onClick={changeStatus} disabled={!nextStatus}>
                    اعمال
                  </button>
                </div>
              </div>
              {detail.status !== "delivered" && (
                <button className="btn-ghost w-full text-rose-600" onClick={() => setDel(detail)}>
                  <Trash2 size={15} /> حذف سفارش
                </button>
              )}
            </div>

            <div className="lg:col-span-2 space-y-3">
              <p className="text-xs font-bold text-slate-600">اقلام سفارش</p>
              {detail.items?.length ? (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-right">کالا</th>
                        <th className="px-3 py-2 text-right">تعداد</th>
                        <th className="px-3 py-2 text-right">وزن</th>
                        <th className="px-3 py-2 text-right">حجم</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items.map((it: any) => (
                        <tr key={it.id} className="border-t border-slate-100">
                          <td className="px-3 py-2 font-medium">{it.product_name}</td>
                          <td className="num px-3 py-2">{fmtNum(it.qty)}</td>
                          <td className="num px-3 py-2">{fmtWeight(it.qty * it.unit_weight)}</td>
                          <td className="num px-3 py-2">{fmtVolume(it.qty * it.unit_volume)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="آیتمی ثبت نشده" />
              )}

              <p className="text-xs font-bold text-slate-600">تاریخچه تغییرات</p>
              {detail.history?.length ? (
                <div className="max-h-[220px] space-y-2 overflow-y-auto">
                  {detail.history.map((h: any) => (
                    <div key={h.id} className="rounded-lg border border-slate-100 bg-slate-50/60 p-2 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy-900">
                          {h.action === "create" ? "ایجاد" : h.action === "update" ? "ویرایش" : h.action === "status" ? "تغییر وضعیت" : h.action === "reserve" ? "رزرو" : h.action}
                        </span>
                        <span className="num text-slate-400">{formatJalaliDateTime(h.created_at)}</span>
                      </div>
                      {h.old_data && <p className="mt-1 text-slate-500">قبلی: {JSON.stringify(h.old_data).slice(0, 120)}</p>}
                      {h.new_data && <p className="text-slate-500">جدید: {JSON.stringify(h.new_data).slice(0, 120)}</p>}
                      {h.user_name && <p className="text-slate-400">توسط: {h.user_name}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">تاریخچه‌ای ثبت نشده است.</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        title="حذف سفارش"
        message={
          <>
            سفارش <span className="font-bold text-ink">{del?.number}</span> حذف شود؟ در صورت رزرو موجودی، رزرو آزاد می‌شود.
          </>
        }
        confirmText="حذف سفارش"
      />
    </div>
  );
}
