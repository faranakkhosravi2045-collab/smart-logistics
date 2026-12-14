"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, RotateCcw, FileBarChart, TrendingUp, Package, Truck, Store } from "lucide-react";
import { api } from "@/components/hooks";
import { PageHeader, Card, Badge, Spinner, EmptyState, StatCard, Tabs } from "@/components/ui";
import JalaliDateInput from "@/components/JalaliDateInput";
import {
  fmtMoney,
  fmtNum,
  fmtKm,
  fmtDuration,
  fmtPercent,
  fmtWeight,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_COLOR,
} from "@/lib/format";
import { formatJalaliDateTime, formatIsoDateJalali } from "@/lib/jalali";

const REPORTS = [
  { id: "trips", label: "سفرها", export: "trips" },
  { id: "fleet", label: "عملکرد ناوگان", export: "fleet" },
  { id: "costs", label: "هزینه‌ها", export: "costs" },
  { id: "orders", label: "سفارش‌ها", export: "orders" },
  { id: "inventory", label: "موجودی انبار", export: "inventory" },
  { id: "flow", label: "ورود و خروج کالا", export: "transactions" },
  { id: "savings", label: "صرفه‌جویی اقتصادی", export: "simulations" },
  { id: "stores", label: "فروشگاه‌ها", export: "stores" },
];

const COST_KIND: Record<string, string> = { manual: "دستی", auto: "خودکار", baseline: "واقعی", optimized: "بهینه" };
const TX_LABEL: Record<string, string> = { in: "ورود", out: "خروج", adjust: "اصلاح", reserve: "رزرو", release: "آزادسازی" };

export default function ReportsPage() {
  const [type, setType] = useState("trips");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const data = await api(`/api/reports?${params.toString()}`);
      setRows(data.rows || []);
      setLabel(data.label);
    } catch (e: any) {
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, from, to]);

  const summary = useMemo(() => {
    const sum = (key: string) => rows.reduce((a, r) => a + Number(r[key] || 0), 0);
    switch (type) {
      case "trips":
        return [
          { label: "تعداد سفر", value: fmtNum(rows.length) },
          { label: "مسافت کل", value: fmtKm(sum("distance")) },
          { label: "هزینه کل", value: fmtMoney(sum("cost")) },
          { label: "زمان کل", value: fmtDuration(sum("duration")) },
        ];
      case "fleet":
        return [
          { label: "تعداد خودرو", value: fmtNum(rows.length) },
          { label: "سفرها", value: fmtNum(sum("trips")) },
          { label: "مسافت کل", value: fmtKm(sum("distance")) },
          { label: "هزینه کل", value: fmtMoney(sum("cost")) },
        ];
      case "costs":
        return [
          { label: "هزینه دستی", value: fmtMoney(rows.filter((r) => r.kind === "manual").reduce((a, r) => a + Number(r.total), 0)) },
          { label: "هزینه خودکار", value: fmtMoney(rows.filter((r) => r.kind === "baseline" || r.kind === "auto").reduce((a, r) => a + Number(r.total), 0)) },
          { label: "هزینه بهینه", value: fmtMoney(rows.filter((r) => r.kind === "optimized").reduce((a, r) => a + Number(r.total), 0)) },
          { label: "تعداد رکورد", value: fmtNum(rows.length) },
        ];
      case "orders":
        return [
          { label: "سفارش‌ها", value: fmtNum(rows.length) },
          { label: "مقدار کل", value: fmtNum(sum("total_qty")) },
          { label: "وزن کل", value: fmtWeight(sum("total_weight")) },
          { label: "تحویل‌شده", value: fmtNum(rows.filter((r) => r.status === "delivered").length) },
        ];
      case "inventory":
        return [
          { label: "ارزش موجودی", value: fmtMoney(sum("stock_value")) },
          { label: "کل موجودی", value: fmtNum(sum("qty")) },
          { label: "رزروشده", value: fmtNum(sum("reserved_qty")) },
          { label: "زیر حد", value: fmtNum(rows.filter((r) => Number(r.available) < Number(r.min_stock)).length) },
        ];
      case "flow":
        return [
          { label: "ورود", value: fmtNum(rows.filter((r) => r.tx_type === "in").reduce((a, r) => a + Number(r.qty), 0)) },
          { label: "خروج", value: fmtNum(rows.filter((r) => r.tx_type === "out").reduce((a, r) => a + Number(r.qty), 0)) },
          { label: "رزرو", value: fmtNum(rows.filter((r) => r.tx_type === "reserve").reduce((a, r) => a + Number(r.qty), 0)) },
          { label: "تراکنش‌ها", value: fmtNum(rows.length) },
        ];
      case "savings":
        return [
          { label: "شبیه‌سازی‌ها", value: fmtNum(rows.length) },
          { label: "جمع هزینه واقعی", value: fmtMoney(sum("baseline_cost")) },
          { label: "جمع هزینه بهینه", value: fmtMoney(sum("optimized_cost")) },
          { label: "میانگین صرفه", value: rows.length ? fmtPercent(rows.reduce((a, r) => a + Number(r.saving_pct), 0) / rows.length) : "—" },
        ];
      case "stores":
        return [
          { label: "فروشگاه‌ها", value: fmtNum(rows.length) },
          { label: "سفارش‌ها", value: fmtNum(sum("orders_count")) },
          { label: "تحویل‌شده", value: fmtNum(sum("delivered_count")) },
          { label: "مقدار کل", value: fmtNum(sum("qty")) },
        ];
      default:
        return [];
    }
  }, [rows, type]);

  const exportHref = `/api/export/${REPORTS.find((r) => r.id === type)?.export}?${new URLSearchParams({ ...(from && { from }), ...(to && { to }) }).toString()}`;

  return (
    <div>
      <PageHeader
        title="گزارش‌ها و تحلیل عملکرد"
        subtitle="گزارش‌های تحلیلی با فیلتر تاریخ شمسی و خروجی CSV"
        actions={
          <a className="btn-primary" href={exportHref} download>
            <Download size={16} /> خروجی CSV گزارش
          </a>
        }
      />

      <div className="mb-3">
        <Tabs value={type} onChange={setType} tabs={REPORTS.map((r) => ({ id: r.id, label: r.label }))} />
      </div>

      <Card className="mb-4">
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <div>
            <label className="label">از تاریخ (شمسی)</label>
            <JalaliDateInput value={from} onChange={setFrom} />
          </div>
          <div>
            <label className="label">تا تاریخ (شمسی)</label>
            <JalaliDateInput value={to} onChange={setTo} />
          </div>
          <div className="flex items-end">
            <button
              className="btn-ghost"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              <RotateCcw size={14} /> همه بازه‌ها
            </button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summary.map((s) => (
          <StatCard key={s.label} label={s.label} value={s.value} icon={<FileBarChart size={16} />} tone="navy" />
        ))}
      </div>

      <Card className="mt-4" title={label} subtitle={`${fmtNum(rows.length)} ردیف — فیلتر تاریخ شمسی`}>
        {loading ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <EmptyState title="داده‌ای برای این گزارش ثبت نشده است" />
        ) : (
          <div className="max-h-[560px] overflow-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-max text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>{headers(type).map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2.5 text-right font-semibold">{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.id || i} className="border-t border-slate-100 hover:bg-slate-50/60">
                    {renderRow(type, r)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function headers(type: string): string[] {
  switch (type) {
    case "trips":
      return ["تاریخ", "خودرو", "مسافت", "زمان", "هزینه", "تعداد فروشگاه", "وضعیت"];
    case "fleet":
      return ["خودرو", "کد", "راننده", "سفرها", "مسافت", "زمان", "میانگین هزینه", "فروشگاه‌های سرویس‌شده", "هزینه کل"];
    case "costs":
      return ["تاریخ", "نوع", "مسافت", "خودروها", "جمع", "توضیح"];
    case "orders":
      return ["شماره", "فروشگاه", "تاریخ ثبت", "وضعیت", "مقدار", "وزن"];
    case "inventory":
      return ["کد", "کالا", "دسته", "موجودی", "رزرو", "در دسترس", "حداقل", "ارزش"];
    case "flow":
      return ["تاریخ", "نوع", "کالا", "مقدار", "توضیح", "کاربر"];
    case "savings":
      return ["تاریخ", "عنوان", "هزینه واقعی", "هزینه بهینه", "صرفه", "خودرو", "مسافت"];
    case "stores":
      return ["کد", "فروشگاه", "مسئول", "سفارش‌ها", "تحویل‌شده", "مقدار", "وضعیت"];
    default:
      return [];
  }
}

function renderRow(type: string, r: any) {
  const cell = (v: React.ReactNode, cls = "px-3 py-2") => <td className={cls}>{v}</td>;
  switch (type) {
    case "trips":
      return (
        <>
          {cell(formatJalaliDateTime(r.created_at), "num px-3 py-2")}
          {cell(r.vehicle_name)}
          {cell(fmtKm(r.distance), "num px-3 py-2")}
          {cell(fmtDuration(r.duration), "num px-3 py-2")}
          {cell(fmtMoney(r.cost), "num px-3 py-2 font-semibold")}
          {cell(fmtNum(r.stores_count), "num px-3 py-2")}
          {cell(r.finished_at ? <Badge color="bg-emerald-50 text-emerald-700 ring-emerald-200">انجام‌شده</Badge> : <Badge>برنامه‌ریزی‌شده</Badge>)}
        </>
      );
    case "fleet":
      return (
        <>
          {cell(r.name)}
          {cell(r.code, "num px-3 py-2")}
          {cell(r.driver_name || "—")}
          {cell(fmtNum(r.trips), "num px-3 py-2")}
          {cell(fmtKm(r.distance), "num px-3 py-2")}
          {cell(fmtDuration(r.duration), "num px-3 py-2")}
          {cell(fmtMoney(r.avg_cost), "num px-3 py-2")}
          {cell(fmtNum(r.stores_served), "num px-3 py-2")}
          {cell(fmtMoney(r.cost), "num px-3 py-2 font-semibold")}
        </>
      );
    case "costs":
      return (
        <>
          {cell(formatJalaliDateTime(r.created_at), "num px-3 py-2")}
          {cell(COST_KIND[r.kind] || r.kind)}
          {cell(fmtKm(r.distance), "num px-3 py-2")}
          {cell(fmtNum(r.vehicles_count), "num px-3 py-2")}
          {cell(fmtMoney(r.total), "num px-3 py-2 font-semibold")}
          {cell(r.note || "—", "px-3 py-2 text-slate-500")}
        </>
      );
    case "orders":
      return (
        <>
          {cell(r.number, "num px-3 py-2 font-semibold")}
          {cell(r.store_name)}
          {cell(formatJalaliDateTime(r.created_at), "num px-3 py-2")}
          {cell(<Badge color={ORDER_STATUS_COLOR[r.status]}>{ORDER_STATUS_LABEL[r.status]}</Badge>)}
          {cell(fmtNum(r.total_qty), "num px-3 py-2")}
          {cell(fmtWeight(r.total_weight), "num px-3 py-2")}
        </>
      );
    case "inventory":
      return (
        <>
          {cell(r.code, "num px-3 py-2")}
          {cell(r.name)}
          {cell(r.category || "—")}
          {cell(fmtNum(r.qty), "num px-3 py-2")}
          {cell(fmtNum(r.reserved_qty), "num px-3 py-2")}
          {cell(fmtNum(r.available), `num px-3 py-2 ${Number(r.available) < Number(r.min_stock) ? "font-bold text-rose-600" : ""}`)}
          {cell(fmtNum(r.min_stock), "num px-3 py-2")}
          {cell(fmtMoney(r.stock_value), "num px-3 py-2")}
        </>
      );
    case "flow":
      return (
        <>
          {cell(formatJalaliDateTime(r.created_at), "num px-3 py-2")}
          {cell(TX_LABEL[r.tx_type] || r.tx_type)}
          {cell(r.product_name)}
          {cell(fmtNum(r.qty), "num px-3 py-2")}
          {cell(r.note || "—", "px-3 py-2 text-slate-500")}
          {cell(r.user_name || "—", "px-3 py-2 text-slate-500")}
        </>
      );
    case "savings":
      return (
        <>
          {cell(formatJalaliDateTime(r.created_at), "num px-3 py-2")}
          {cell(r.title || "—")}
          {cell(fmtMoney(r.baseline_cost), "num px-3 py-2")}
          {cell(fmtMoney(r.optimized_cost), "num px-3 py-2")}
          {cell(fmtPercent(r.saving_pct), "num px-3 py-2 font-bold text-emerald-600")}
          {cell(fmtNum(r.vehicles_used), "num px-3 py-2")}
          {cell(fmtKm(r.total_distance), "num px-3 py-2")}
        </>
      );
    case "stores":
      return (
        <>
          {cell(r.code, "num px-3 py-2")}
          {cell(r.name)}
          {cell(r.manager || "—")}
          {cell(fmtNum(r.orders_count), "num px-3 py-2")}
          {cell(fmtNum(r.delivered_count), "num px-3 py-2")}
          {cell(fmtNum(r.qty), "num px-3 py-2")}
          {cell(r.is_active ? <Badge color="bg-emerald-50 text-emerald-700 ring-emerald-200">فعال</Badge> : <Badge>غیرفعال</Badge>)}
        </>
      );
    default:
      return null;
  }
}
