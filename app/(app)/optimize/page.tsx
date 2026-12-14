"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Calculator,
  Save,
  Download,
  TrendingUp,
  TrendingDown,
  Clock,
  Route as RouteIcon,
  RefreshCw,
  ArrowLeftRight,
} from "lucide-react";
import { api } from "@/components/hooks";
import { PageHeader, Card, StatCard, Field, Spinner, EmptyState, Badge } from "@/components/ui";
import { CostKindsChart } from "@/components/charts";
import { useToast } from "@/components/Toast";
import { fmtMoney, fmtNum, fmtKm, fmtDuration, fmtPercent } from "@/lib/format";
import { formatJalaliDateTime } from "@/lib/jalali";
import { routeColor } from "@/lib/colors";
import type { CostRecord, Simulation, SimulationRoute } from "@/lib/types";

const EMPTY = {
  vehicle_fixed: 1800000,
  distance: 60,
  cost_per_km: 6500,
  tolls: 0,
  stop_cost: 120000,
  extras: 0,
  vehicles_count: 1,
  note: "",
};

const KIND_LABEL: Record<string, string> = {
  manual: "هزینه واقعی دستی",
  auto: "هزینه خودکار از مسیرها",
  baseline: "هزینه واقعی خودکار",
  optimized: "هزینه بهینه",
};

export default function OptimizePage() {
  const [costs, setCosts] = useState<CostRecord[]>([]);
  const [sims, setSims] = useState<Simulation[]>([]);
  const [selectedSim, setSelectedSim] = useState<number | "">("");
  const [routes, setRoutes] = useState<SimulationRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const toast = useToast();

  const load = async () => {
    try {
      const [c, s] = await Promise.all([api("/api/costs"), api("/api/simulations?limit=60")]);
      setCosts(c.rows);
      setSims(s);
      const latest = s[0];
      if (latest) {
        setSelectedSim((prev) => (prev ? prev : latest.id));
      }
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!selectedSim) return;
    api(`/api/simulations/${selectedSim}`)
      .then((d) => setRoutes(d.routes || []))
      .catch(() => setRoutes([]));
  }, [selectedSim]);

  const sums = useMemo(() => {
    const out: Record<string, number> = { manual: 0, auto: 0, baseline: 0, optimized: 0 };
    for (const c of costs) out[c.kind] = (out[c.kind] || 0) + Number(c.total || 0);
    return out;
  }, [costs]);

  const latest = sims[0];
  const savingPct = latest ? Number(latest.saving_pct) : 0;

  const manualTotal =
    Number(form.vehicle_fixed) +
    Number(form.distance) * Number(form.cost_per_km) +
    Number(form.tolls) +
    Number(form.stop_cost) +
    Number(form.extras);

  const saveManual = async () => {
    setSaving(true);
    try {
      await api("/api/costs", { method: "POST", body: JSON.stringify({ ...form, kind: "manual" }) });
      toast("هزینه واقعی دستی ثبت شد.");
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const addKind = async (kind: string) => {
    if (!selectedSim) return toast("ابتدا یک شبیه‌سازی انتخاب کنید.", "error");
    try {
      if (kind === "auto") {
        await api("/api/costs/auto", { method: "POST", body: JSON.stringify({ simulationId: Number(selectedSim) }) });
      } else {
        await api("/api/costs", {
          method: "POST",
          body: JSON.stringify({ simulationId: Number(selectedSim), kind }),
        });
      }
      toast(`${KIND_LABEL[kind]} ثبت شد.`);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    }
  };

  const chartData = [
    { name: "واقعی دستی", value: sums.manual, color: "#94a3b8" },
    { name: "واقعی خودکار", value: sums.baseline || sums.auto, color: "#f59e0b" },
    { name: "بهینه", value: sums.optimized, color: "#0f9d76" },
  ];

  return (
    <div>
      <PageHeader
        title="بهینه‌سازی مسیرها و هزینه‌ها"
        subtitle="محاسبه هزینه واقعی دستی و خودکار، هزینه بهینه و مقایسه سناریوها"
        actions={
          <>
            <a className="btn-ghost" href="/api/export/costs" download>
              <Download size={15} /> CSV هزینه‌ها
            </a>
            <a className="btn-primary" href="/simulation">
              <RouteIcon size={16} /> اجرای شبیه‌سازی
            </a>
          </>
        }
      />

      {loading ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard label="هزینه واقعی دستی" value={fmtMoney(sums.manual)} icon={<Calculator size={17} />} tone="slate" />
            <StatCard label="هزینه واقعی خودکار" value={fmtMoney(sums.baseline || sums.auto)} icon={<TrendingDown size={17} />} tone="amber" />
            <StatCard label="هزینه بهینه" value={fmtMoney(sums.optimized)} icon={<TrendingUp size={17} />} tone="green" />
            <StatCard
              label="درصد صرفه‌جویی"
              value={latest ? fmtPercent(latest.saving_pct) : "—"}
              icon={<ArrowLeftRight size={17} />}
              tone={savingPct >= 0 ? "green" : "rose"}
            />
            <StatCard label="زمان ارسال آخرین سفر" value={latest ? fmtDuration(latest.total_duration) : "—"} icon={<Clock size={17} />} tone="blue" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card title="محاسبه دستی هزینه واقعی" subtitle="فرم هزینه ثابت، مسافت، عوارض و هزینه‌های جانبی">
              <div className="grid grid-cols-2 gap-3">
                <Field label="هزینه ثابت خودرو (تومان)">
                  <input className="input num" type="number" value={form.vehicle_fixed} onChange={(e) => setForm({ ...form, vehicle_fixed: Number(e.target.value) })} />
                </Field>
                <Field label="مسافت طی‌شده (کیلومتر)">
                  <input className="input num" type="number" value={form.distance} onChange={(e) => setForm({ ...form, distance: Number(e.target.value) })} />
                </Field>
                <Field label="هزینه هر کیلومتر (تومان)">
                  <input className="input num" type="number" value={form.cost_per_km} onChange={(e) => setForm({ ...form, cost_per_km: Number(e.target.value) })} />
                </Field>
                <Field label="تعداد خودروها">
                  <input className="input num" type="number" min="1" value={form.vehicles_count} onChange={(e) => setForm({ ...form, vehicles_count: Number(e.target.value) })} />
                </Field>
                <Field label="هزینه عوارض (تومان)">
                  <input className="input num" type="number" value={form.tolls} onChange={(e) => setForm({ ...form, tolls: Number(e.target.value) })} />
                </Field>
                <Field label="هزینه توقف (تومان)">
                  <input className="input num" type="number" value={form.stop_cost} onChange={(e) => setForm({ ...form, stop_cost: Number(e.target.value) })} />
                </Field>
                <Field label="هزینه‌های جانبی (تومان)" className="col-span-2">
                  <input className="input num" type="number" value={form.extras} onChange={(e) => setForm({ ...form, extras: Number(e.target.value) })} />
                </Field>
                <Field label="توضیح" className="col-span-2">
                  <input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                </Field>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-navy-950 p-3 text-white">
                <span className="text-xs text-white/60">مجموع هزینه واقعی</span>
                <span className="num text-lg font-black">{fmtMoney(manualTotal)}</span>
              </div>
              <button className="btn-primary mt-3 w-full" onClick={saveManual} disabled={saving}>
                <Save size={16} /> {saving ? "در حال ثبت…" : "ثبت هزینه واقعی دستی"}
              </button>
            </Card>

            <Card title="محاسبه خودکار هزینه" subtitle="بر پایه مسیرهای واقعی جاده‌ای شبیه‌سازی">
              <Field label="انتخاب شبیه‌سازی">
                <select className="input" value={selectedSim} onChange={(e) => setSelectedSim(Number(e.target.value))}>
                  <option value="">— انتخاب کنید —</option>
                  {sims.map((s) => (
                    <option key={s.id} value={s.id}>
                      #{s.id} — {s.title || formatJalaliDateTime(s.created_at)} ({fmtMoney(s.optimized_cost)})
                    </option>
                  ))}
                </select>
              </Field>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button className="btn-green" onClick={() => addKind("baseline")} disabled={!selectedSim}>
                  هزینه واقعی خودکار
                </button>
                <button className="btn-primary" onClick={() => addKind("optimized")} disabled={!selectedSim}>
                  هزینه بهینه
                </button>
                <button className="btn-ghost" onClick={() => addKind("auto")} disabled={!selectedSim}>
                  جمع مسیرهای شبیه‌سازی
                </button>
                <a className="btn-ghost" href={`/simulation?id=${selectedSim || ""}`}>
                  مشاهده جزئیات
                </a>
              </div>

              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[11px] leading-6 text-slate-500">
                <p>
                  هزینه واقعی خودکار = هزینه ثابت خودرو + (مسافت واقعی رفت و برگشت × هزینه هر کیلومتر) + هزینه‌های جانبی.
                </p>
                <p>
                  هزینه بهینه از حل مسئله VRP با ترکیب خودروها و ترتیب مراجعه به‌دست می‌آید و عدد ثابت یا تصادفی نیست.
                </p>
                {latest && (
                  <div className="num mt-2 grid grid-cols-3 gap-2 border-t border-slate-200 pt-2">
                    <span>واقعی: <b className="text-ink">{fmtMoney(latest.baseline_cost)}</b></span>
                    <span>بهینه: <b className="text-ink">{fmtMoney(latest.optimized_cost)}</b></span>
                    <span>صرفه: <b className="text-emerald-600">{fmtPercent(latest.saving_pct)}</b></span>
                  </div>
                )}
              </div>
            </Card>

            <Card title="مقایسه هزینه‌ها" subtitle="دستی، خودکار و بهینه — بر حسب تومان">
              <CostKindsChart data={chartData} />
            </Card>

            <Card title="پیشنهاد مسیرهای بهینه" subtitle={latest ? `آخرین شبیه‌سازی #${latest.id}` : ""}>
              {routes.length === 0 ? (
                <EmptyState title="مسیری ثبت نشده است" />
              ) : (
                <div className="space-y-2">
                  {routes.map((r, i) => (
                    <div key={r.id || i} className="rounded-xl border border-slate-200 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-xs font-bold">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: routeColor(i) }} />
                          {r.vehicle_name}
                        </span>
                        <span className="num text-[11px] font-semibold text-ink">{fmtMoney(r.cost)}</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-6 text-slate-500">
                        ترتیب: {(r.stops || []).map((s) => s.store_name).join(" ← ") || "—"}
                      </p>
                      <div className="num mt-1 flex gap-3 text-[10px] text-slate-400">
                        <span>{fmtKm(r.distance)}</span>
                        <span>{fmtDuration(r.duration + (r.return_duration || 0))}</span>
                        <span>{r.stops?.length || 0} توقف</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card className="mt-4" title="سوابق هزینه‌ها" subtitle={`${fmtNum(costs.length)} رکورد — همه محاسبات با زمان و کاربر ثبت می‌شوند`} noPad>
            <div className="max-h-[420px] overflow-auto p-2">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-right">تاریخ</th>
                    <th className="px-3 py-2 text-right">نوع</th>
                    <th className="px-3 py-2 text-right">مسافت</th>
                    <th className="px-3 py-2 text-right">جمع</th>
                    <th className="px-3 py-2 text-right">توضیح</th>
                  </tr>
                </thead>
                <tbody>
                  {costs.map((c) => (
                    <tr key={c.id} className="border-t border-slate-100">
                      <td className="num px-3 py-2">{formatJalaliDateTime(c.created_at)}</td>
                      <td className="px-3 py-2">
                        <Badge
                          color={
                            c.kind === "optimized"
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                              : c.kind === "manual"
                                ? "bg-slate-100 text-slate-600 ring-slate-200"
                                : "bg-amber-50 text-amber-700 ring-amber-200"
                          }
                        >
                          {KIND_LABEL[c.kind]}
                        </Badge>
                      </td>
                      <td className="num px-3 py-2">{fmtKm(c.distance)}</td>
                      <td className="num px-3 py-2 font-bold text-ink">{fmtMoney(c.total)}</td>
                      <td className="px-3 py-2 text-slate-500">{c.note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
