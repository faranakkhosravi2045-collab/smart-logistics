"use client";

import { useEffect, useState } from "react";
import { History, FileClock, Filter, Eye, ChevronLeft } from "lucide-react";
import { api } from "@/components/hooks";
import { PageHeader, Card, Tabs, Badge, Spinner, Pager } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { fmtMoney, fmtNum, fmtPercent, fmtKm } from "@/lib/format";
import { formatJalaliDateTime } from "@/lib/jalali";

const ENTITY_LABEL: Record<string, string> = {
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

const ACTION_LABEL: Record<string, string> = {
  create: "ایجاد",
  update: "ویرایش",
  delete: "حذف",
  status: "تغییر وضعیت",
  reserve: "رزرو موجودی",
  release: "آزادسازی",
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

const ACTION_COLOR: Record<string, string> = {
  create: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  update: "bg-blue-50 text-blue-700 ring-blue-200",
  delete: "bg-rose-50 text-rose-700 ring-rose-200",
  login: "bg-slate-100 text-slate-600 ring-slate-200",
  simulation: "bg-violet-50 text-violet-700 ring-violet-200",
  clear: "bg-rose-50 text-rose-700 ring-rose-200",
};

export default function HistoryPage() {
  const [tab, setTab] = useState("audit");
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [entities, setEntities] = useState<any[]>([]);
  const [entity, setEntity] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [sims, setSims] = useState<any[]>([]);
  const toast = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (entity) params.set("entity", entity);
      if (q) params.set("q", q);
      const data = await api(`/api/audit?${params.toString()}`);
      setRows(data.rows);
      setTotal(data.total);
      setEntities(data.entities);
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, entity]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  useEffect(() => {
    api("/api/simulations?limit=100").then(setSims).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader
        title="تاریخچه عملیات"
        subtitle="ردپای تمام تغییرات مهم سیستم با اطلاعات قبلی و جدید"
        actions={
          <a className="btn-ghost" href="/api/export/simulations" download>
            <Eye size={15} /> CSV شبیه‌سازی‌ها
          </a>
        }
      />

      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "audit", label: "تاریخچه عملیات", count: total },
            { id: "sims", label: "تاریخچه شبیه‌سازی", count: sims.length },
          ]}
        />
      </div>

      {tab === "audit" ? (
        <Card>
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <div className="w-full sm:w-56">
              <label className="label">جست‌وجو</label>
              <input className="input" placeholder="موجودیت، عملیات یا شناسه…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="w-full sm:w-52">
              <label className="label">موجودیت</label>
              <select className="input" value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }}>
                <option value="">همه</option>
                {entities.map((e: any) => (
                  <option key={e.entity} value={e.entity}>
                    {ENTITY_LABEL[e.entity] || e.entity} ({e.c})
                  </option>
                ))}
              </select>
            </div>
            <span className="flex items-center gap-1 text-xs text-slate-400">
              <Filter size={13} /> {fmtNum(total)} رکورد
            </span>
          </div>

          {loading ? (
            <Spinner />
          ) : rows.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">تاریخچه‌ای ثبت نشده است.</div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-max text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-right">زمان</th>
                    <th className="px-3 py-2.5 text-right">کاربر</th>
                    <th className="px-3 py-2.5 text-right">موجودیت</th>
                    <th className="px-3 py-2.5 text-right">عملیات</th>
                    <th className="px-3 py-2.5 text-right">جزئیات</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => (
                    <tr key={a.id} className="border-t border-slate-100 align-top">
                      <td className="num whitespace-nowrap px-3 py-2 text-slate-500">{formatJalaliDateTime(a.created_at)}</td>
                      <td className="whitespace-nowrap px-3 py-2">{a.user_name || "سیستم"}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge>{ENTITY_LABEL[a.entity] || a.entity}</Badge>
                        {a.entity_id && <span className="num mr-1 text-[10px] text-slate-400">#{a.entity_id}</span>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge color={ACTION_COLOR[a.action] || "bg-slate-100 text-slate-600 ring-slate-200"}>
                          {ACTION_LABEL[a.action] || a.action}
                        </Badge>
                      </td>
                      <td className="max-w-[300px] px-3 py-2 text-slate-500">
                        <div dir="ltr" className="max-w-[300px] space-y-0.5 truncate font-mono text-[10px] leading-4">
                          {a.old_data && <div className="truncate">قبلی: {JSON.stringify(a.old_data).slice(0, 90)}</div>}
                          {a.new_data && <div className="truncate">جدید: {JSON.stringify(a.new_data).slice(0, 90)}</div>}
                        </div>
                        {!a.old_data && !a.new_data && "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3">
            <Pager page={page} pages={Math.max(1, Math.ceil(total / 20))} onChange={setPage} total={total} pageSize={20} />
          </div>
        </Card>
      ) : (
        <Card noPad className="p-3">
          {sims.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">شبیه‌سازی ثبت نشده است.</div>
          ) : (
            <table className="w-full min-w-max text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 text-right">شناسه</th>
                  <th className="px-3 py-2.5 text-right">تاریخ</th>
                  <th className="px-3 py-2.5 text-right">عنوان</th>
                  <th className="px-3 py-2.5 text-right">هزینه واقعی</th>
                  <th className="px-3 py-2.5 text-right">هزینه بهینه</th>
                  <th className="px-3 py-2.5 text-right">صرفه</th>
                  <th className="px-3 py-2.5 text-right">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {sims.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="num px-3 py-2 font-bold text-navy-900">#{s.id}</td>
                    <td className="num px-3 py-2 text-slate-500">{formatJalaliDateTime(s.created_at)}</td>
                    <td className="px-3 py-2">{s.title || "—"}</td>
                    <td className="num px-3 py-2">{fmtMoney(s.baseline_cost)}</td>
                    <td className="num px-3 py-2 font-semibold">{fmtMoney(s.optimized_cost)}</td>
                    <td className="num px-3 py-2 font-bold text-emerald-600">{fmtPercent(s.saving_pct)}</td>
                    <td className="px-3 py-2">
                      <a className="btn-ghost btn-xs" href={`/simulation?id=${s.id}`}>
                        <Eye size={13} /> مشاهده
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </div>
  );
}
