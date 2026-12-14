"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Download, Truck, BarChart3, Gauge, Store } from "lucide-react";
import { api } from "@/components/hooks";
import { PageHeader, Card, Modal, ConfirmDialog, Badge, Field, Spinner, InfoRow, StatCard } from "@/components/ui";
import DataTable, { Column } from "@/components/DataTable";
import { useToast } from "@/components/Toast";
import { fmtMoney, fmtNum, fmtKm, fmtDuration, fmtWeight, fmtVolume } from "@/lib/format";
import { formatJalaliDateTime } from "@/lib/jalali";
import type { Vehicle } from "@/lib/types";

const EMPTY = {
  code: "",
  name: "",
  type: "وانت",
  capacity_weight: 1000,
  capacity_volume: 8,
  fixed_cost: 0,
  cost_per_km: 0,
  avg_speed: 45,
  traffic_speed: 28,
  status: "active",
  driver_name: "",
  driver_phone: "",
};

export default function FleetPage() {
  const [rows, setRows] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState<any>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [del, setDel] = useState<Vehicle | null>(null);
  const [perf, setPerf] = useState<any>(null);
  const toast = useToast();

  const load = async () => {
    try {
      setRows(await api("/api/vehicles"));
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
  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setForm({ ...EMPTY, ...v });
    setModal(true);
  };

  const save = async () => {
    if (!form.code || !form.name) return toast("شناسه و نام خودرو الزامی است.", "error");
    if (Number(form.capacity_weight) <= 0) return toast("ظرفیت وزنی باید مثبت باشد.", "error");
    setSaving(true);
    try {
      if (editing) await api(`/api/vehicles/${editing.id}`, { method: "PUT", body: JSON.stringify(form) });
      else await api("/api/vehicles", { method: "POST", body: JSON.stringify(form) });
      toast(editing ? "مشخصات خودرو ویرایش شد." : "خودرو جدید ثبت شد.");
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
      await api(`/api/vehicles/${del.id}`, { method: "DELETE" });
      toast("خودرو حذف شد.");
      setDel(null);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
      setDel(null);
    }
  };

  const openPerf = async (v: Vehicle) => {
    try {
      setPerf(await api(`/api/vehicles/${v.id}/performance`));
    } catch (e: any) {
      toast(e.message, "error");
    }
  };

  const toggle = async (v: Vehicle) => {
    try {
      await api(`/api/vehicles/${v.id}`, { method: "PUT", body: JSON.stringify({ ...v, status: v.status === "active" ? "inactive" : "active" }) });
      await load();
      toast("وضعیت خودرو تغییر کرد.");
    } catch (e: any) {
      toast(e.message, "error");
    }
  };

  const columns: Column<Vehicle>[] = [
    {
      key: "name",
      header: "نام خودرو",
      render: (v) => (
        <div>
          <p className="font-semibold text-ink">{v.name}</p>
          <p className="num text-[11px] text-slate-400">{v.code} — {v.type}</p>
        </div>
      ),
      sort: (v) => v.name,
    },
    {
      key: "capacity",
      header: "ظرفیت",
      render: (v) => (
        <span className="num text-xs">
          {fmtWeight(v.capacity_weight)} / {fmtVolume(v.capacity_volume)}
        </span>
      ),
    },
    { key: "fixed_cost", header: "هزینه ثابت", render: (v) => fmtMoney(v.fixed_cost), sort: (v) => v.fixed_cost },
    { key: "cost_per_km", header: "هزینه هر کیلومتر", render: (v) => fmtMoney(v.cost_per_km), sort: (v) => v.cost_per_km },
    {
      key: "speed",
      header: "سرعت",
      render: (v) => (
        <span className="num text-xs">
          {fmtNum(v.avg_speed)} / {fmtNum(v.traffic_speed)} km/h
        </span>
      ),
      hideOnMobile: true,
    },
    {
      key: "status",
      header: "وضعیت",
      render: (v) => (
        <Badge color={v.status === "active" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-500 ring-slate-200"}>
          {v.status === "active" ? "فعال" : "غیرفعال"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "عملیات",
      render: (v) => (
        <div className="flex items-center gap-1">
          <button className="btn-ghost btn-xs" onClick={() => openPerf(v)} title="عملکرد">
            <BarChart3 size={14} />
          </button>
          <button className="btn-ghost btn-xs" onClick={() => openEdit(v)} title="ویرایش">
            <Pencil size={14} />
          </button>
          <button className="btn-ghost btn-xs" onClick={() => toggle(v)} title="فعال/غیرفعال">
            {v.status === "active" ? "غیرفعال" : "فعال"}
          </button>
          <button className="btn-ghost btn-xs text-rose-600" onClick={() => setDel(v)} title="حذف">
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="مدیریت ناوگان حمل‌ونقل"
        subtitle={`${fmtNum(rows.length)} خودرو — ظرفیت، هزینه و سرعت در مسیریابی و محاسبه هزینه استفاده می‌شود`}
        actions={
          <>
            <a className="btn-ghost" href="/api/export/fleet" download>
              <Download size={15} /> CSV
            </a>
            <button className="btn-primary" onClick={openAdd}>
              <Plus size={16} /> افزودن خودرو
            </button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="ناوگان فعال" value={fmtNum(rows.filter((v) => v.status === "active").length)} icon={<Truck size={18} />} tone="navy" />
        <StatCard label="مجموع سفرها" value={fmtNum(rows.reduce((a, v) => a + Number(v.trips_count || 0), 0))} icon={<Gauge size={18} />} tone="blue" />
        <StatCard label="مسافت کل" value={fmtKm(rows.reduce((a, v) => a + Number(v.total_distance || 0), 0))} icon={<BarChart3 size={18} />} tone="green" />
        <StatCard label="هزینه ناوگان" value={fmtMoney(rows.reduce((a, v) => a + Number(v.total_cost || 0), 0))} icon={<Truck size={18} />} tone="amber" />
      </div>

      {loading ? (
        <Spinner />
      ) : (
        <Card noPad className="p-3">
          <DataTable rows={rows} columns={columns} searchKeys={["name", "code", "driver_name"]} searchPlaceholder="جست‌وجوی خودرو یا راننده…" pageSize={10} />
        </Card>
      )}

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? "ویرایش خودرو" : "افزودن خودروی جدید"}
        subtitle="ظرفیت وزنی و حجمی، هزینه ثابت و هزینه هر کیلومتر"
        size="lg"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setModal(false)}>
              انصراف
            </button>
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? "در حال ذخیره…" : "ذخیره خودرو"}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="شناسه خودرو" required>
            <input className="input num" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="VH-06" />
          </Field>
          <Field label="نام خودرو" required>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="نوع وسیله">
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="وانت">وانت</option>
              <option value="وان باری">وان باری</option>
              <option value="کامیونت">کامیونت</option>
              <option value="کامیون">کامیون</option>
              <option value="سه‌چرخه">سه‌چرخه بار</option>
              <option value="موتور">موتور</option>
            </select>
          </Field>
          <Field label="وضعیت">
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
            </select>
          </Field>
          <Field label="ظرفیت وزنی (کیلوگرم)" required>
            <input className="input num" type="number" value={form.capacity_weight} onChange={(e) => setForm({ ...form, capacity_weight: Number(e.target.value) })} />
          </Field>
          <Field label="ظرفیت حجمی (متر مکعب)" required>
            <input className="input num" type="number" step="0.1" value={form.capacity_volume} onChange={(e) => setForm({ ...form, capacity_volume: Number(e.target.value) })} />
          </Field>
          <Field label="هزینه ثابت هر سفر (تومان)">
            <input className="input num" type="number" value={form.fixed_cost} onChange={(e) => setForm({ ...form, fixed_cost: Number(e.target.value) })} />
          </Field>
          <Field label="هزینه هر کیلومتر (تومان)">
            <input className="input num" type="number" value={form.cost_per_km} onChange={(e) => setForm({ ...form, cost_per_km: Number(e.target.value) })} />
          </Field>
          <Field label="سرعت متوسط (km/h)">
            <input className="input num" type="number" value={form.avg_speed} onChange={(e) => setForm({ ...form, avg_speed: Number(e.target.value) })} />
          </Field>
          <Field label="سرعت در ترافیک (km/h)">
            <input className="input num" type="number" value={form.traffic_speed} onChange={(e) => setForm({ ...form, traffic_speed: Number(e.target.value) })} />
          </Field>
          <Field label="نام راننده">
            <input className="input" value={form.driver_name || ""} onChange={(e) => setForm({ ...form, driver_name: e.target.value })} />
          </Field>
          <Field label="تلفن راننده">
            <input className="input num" dir="ltr" value={form.driver_phone || ""} onChange={(e) => setForm({ ...form, driver_phone: e.target.value })} />
          </Field>
        </div>
      </Modal>

      <Modal
        open={!!perf}
        onClose={() => setPerf(null)}
        title={`عملکرد ${perf?.vehicle?.name || ""}`}
        subtitle="تعداد سفر، مسافت، زمان و هزینه خودرو"
        size="xl"
      >
        {perf && (
          <>
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <StatCard label="سفرها" value={fmtNum(perf.summary.trips)} icon={<Truck size={16} />} tone="navy" />
              <StatCard label="مسافت" value={fmtKm(perf.summary.distance)} icon={<Gauge size={16} />} tone="blue" />
              <StatCard label="زمان" value={fmtDuration(perf.summary.duration)} icon={<BarChart3 size={16} />} tone="green" />
              <StatCard label="فروشگاه‌های سرویس‌شده" value={fmtNum(perf.summary.stores_served)} icon={<Store size={16} />} tone="blue" />
              <StatCard label="هزینه" value={fmtMoney(perf.summary.cost)} icon={<Truck size={16} />} tone="amber" />
            </div>
            <div className="max-h-[360px] overflow-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-right">تاریخ</th>
                    <th className="px-3 py-2 text-right">مسافت</th>
                    <th className="px-3 py-2 text-right">زمان</th>
                    <th className="px-3 py-2 text-right">هزینه</th>
                    <th className="px-3 py-2 text-right">فروشگاه</th>
                  </tr>
                </thead>
                <tbody>
                  {perf.trips.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-3 py-8 text-center text-slate-400">
                        سفری ثبت نشده است.
                      </td>
                    </tr>
                  )}
                  {perf.trips.map((t: any) => (
                    <tr key={t.id} className="border-t border-slate-100">
                      <td className="num px-3 py-2">{formatJalaliDateTime(t.created_at)}</td>
                      <td className="num px-3 py-2">{fmtKm(t.distance)}</td>
                      <td className="num px-3 py-2">{fmtDuration(t.duration)}</td>
                      <td className="num px-3 py-2">{fmtMoney(t.cost)}</td>
                      <td className="num px-3 py-2">{t.stores_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        title="حذف خودرو"
        message={
          <>
            خودرو <span className="font-bold text-ink">{del?.name}</span> حذف شود؟ اگر سفر یا مسیر ثبت‌شده داشته باشد، حذف انجام نمی‌شود.
          </>
        }
        confirmText="حذف خودرو"
      />
    </div>
  );
}
