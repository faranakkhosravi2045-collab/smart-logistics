"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Play,
  CheckCircle2,
  AlertTriangle,
  Truck,
  Store,
  Route as RouteIcon,
  Clock,
  Map as MapIcon,
  Save,
  RotateCcw,
  Package,
  Timer,
  ArrowRight,
  History,
} from "lucide-react";
import { api } from "@/components/hooks";
import { PageHeader, Card, Badge, Field, Spinner, EmptyState, StatCard, Modal } from "@/components/ui";
import Map from "@/components/Map";
import TimeInput from "@/components/TimeInput";
import { CompareCostChart, ScenarioChart } from "@/components/charts";
import { useToast } from "@/components/Toast";
import { routeColor } from "@/lib/colors";
import {
  fmtMoney,
  fmtNum,
  fmtKm,
  fmtDuration,
  fmtPercent,
  fmtWeight,
  fmtVolume,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_COLOR,
  PRIORITY_LABEL,
} from "@/lib/format";
import { formatJalaliDateTime } from "@/lib/jalali";
import type { Order, Simulation, SimulationRoute, Vehicle } from "@/lib/types";

const MODES = [
  { id: "cost", label: "اولویت هزینه", desc: "کمترین هزینه ممکن", icon: Package },
  { id: "time", label: "اولویت زمان", desc: "کمترین زمان ارسال", icon: Timer },
  { id: "balanced", label: "حالت متعادل", desc: "تعادل هزینه و زمان", icon: RouteIcon },
] as const;

const EMPTY_CONFIG = {
  mode: "balanced" as const,
  costWeight: 0.6,
  timeWeight: 0.4,
  departureTime: "08:00",
  serviceTime: 10,
  trafficMode: "normal",
  maxStops: 20,
  maxDelay: 60,
  title: "",
};

export default function SimulationPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [config, setConfig] = useState<any>({ ...EMPTY_CONFIG });
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Simulation | null>(null);
  const [history, setHistory] = useState<Simulation[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [deliverId, setDeliverId] = useState<number | null>(null);
  const toast = useToast();

  const eligible = useMemo(
    () => orders.filter((o) => ["registered", "pending", "approved", "ready"].includes(o.status)),
    [orders]
  );

  const loadInitial = useCallback(async () => {
    try {
      const [ordersData, vehiclesData, historyData, settingsData] = await Promise.all([
        api("/api/orders?pageSize=300"),
        api("/api/vehicles"),
        api("/api/simulations?limit=12"),
        api("/api/settings"),
      ]);
      setOrders(ordersData.rows);
      setVehicles(vehiclesData);
      setHistory(historyData);
      const st = settingsData.settings || {};
      setConfig((c: any) => ({
        ...c,
        departureTime: st.work_start || "08:00",
        serviceTime: Number(st.service_time || 10),
        maxStops: Number(st.max_stops || 20),
        maxDelay: Number(st.max_delay || 60),
        costWeight: Number(st.cost_weight ?? 0.6),
        timeWeight: Number(st.time_weight ?? 0.4),
      }));
      const id = Number(new URLSearchParams(window.location.search).get("id") || 0);
      if (id) {
        setResult(await api(`/api/simulations/${id}`));
      }
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const toggle = (id: number) => {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const selectAll = () => {
    if (selected.size === eligible.length) setSelected(new Set());
    else setSelected(new Set(eligible.map((o) => o.id)));
  };

  const selectedOrders = eligible.filter((o) => selected.has(o.id));
  const totalWeight = selectedOrders.reduce((a, o) => a + Number(o.total_weight || 0), 0);
  const totalVolume = selectedOrders.reduce((a, o) => a + Number(o.total_volume || 0), 0);

  const run = async () => {
    if (!selected.size) return toast("حداقل یک سفارش انتخاب کنید.", "error");
    setRunning(true);
    try {
      const data = await api("/api/simulations", {
        method: "POST",
        body: JSON.stringify({ orderIds: [...selected], ...config }),
      });
      setResult(data);
      setSelected(new Set());
      const h = await api("/api/simulations?limit=12");
      setHistory(h);
      toast("شبیه‌سازی اجرا و در پایگاه داده ذخیره شد.");
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setRunning(false);
    }
  };

  const loadDetail = async (id: number) => {
    try {
      setResult(await api(`/api/simulations/${id}`));
      router.replace(`/simulation?id=${id}`, { scroll: false });
    } catch (e: any) {
      toast(e.message, "error");
    }
  };

  const deliver = async (orderId: number) => {
    if (!result) return;
    setDeliverId(orderId);
    try {
      const res = await api(`/api/simulations/${result.id}/deliver`, { method: "POST", body: JSON.stringify({ orderId }) });
      toast(res.simulationComplete ? "تحویل ثبت شد و سفر تکمیل شد." : "تحویل ثبت شد و موجودی انبار کاهش یافت.");
      await loadDetail(Number(result.id));
      const h = await api("/api/simulations?limit=12");
      setHistory(h);
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setDeliverId(null);
    }
  };

  const reset = () => {
    setResult(null);
    setSelected(new Set());
    router.replace("/simulation", { scroll: false });
  };

  const mapRoutes = (result?.routes || []).map((r: SimulationRoute, i: number) => ({
    id: r.id || r.route_index,
    name: r.vehicle_name || `مسیر ${i + 1}`,
    color: routeColor(i),
    geometry: r.geometry || [],
    stops: r.stops || [],
    distance: r.distance,
    duration: r.duration,
  }));

  return (
    <div>
      <PageHeader
        title="شبیه‌سازی توزیع کالا"
        subtitle="انتخاب سفارش، اجرای الگوریتم VRP و محاسبه مسیر جاده‌ای واقعی"
        actions={
          <>
            {result && (
              <button className="btn-ghost" onClick={reset}>
                <RotateCcw size={15} /> شبیه‌سازی جدید
              </button>
            )}
            <a className="btn-ghost" href="/api/export/simulations" download>
                <Save size={15} /> CSV شبیه‌سازی‌ها
              </a>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-2">
          <Card
            title="انتخاب سفارش‌ها"
            subtitle={`${fmtNum(selected.size)} از ${fmtNum(eligible.length)} سفارش واجد شرایط`}
            actions={
              <button className="btn-ghost btn-xs" onClick={selectAll}>
                {selected.size === eligible.length ? "حذف همه" : "انتخاب همه"}
              </button>
            }
            noPad
          >
            <div className="max-h-[330px] overflow-y-auto p-2">
              {loadingOrders ? (
                <Spinner />
              ) : eligible.length === 0 ? (
                <EmptyState title="سفارش واجد شرایطی نیست" hint="ابتدا سفارش جدیدی ثبت کنید." />
              ) : (
                eligible.map((o) => (
                  <label
                    key={o.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 transition ${
                      selected.has(o.id) ? "border-brand-600 bg-blue-50/60" : "border-transparent hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(o.id)}
                      onChange={() => toggle(o.id)}
                      className="h-4 w-4 accent-brand-600"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-xs font-bold text-ink">
                        {o.number}
                        <span className="font-normal text-slate-500">{o.store_name}</span>
                      </p>
                      <p className="num mt-0.5 text-[10px] text-slate-400">
                        {fmtNum(o.total_qty)} عدد • {fmtWeight(o.total_weight)} • {fmtVolume(o.total_volume)}
                      </p>
                    </div>
                    <Badge color={ORDER_STATUS_COLOR[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                  </label>
                ))
              )}
            </div>
          </Card>

          <Card title="پارامترهای شبیه‌سازی" subtitle="اولویت، زمان و ظرفیت">
            <div className="grid gap-2">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setConfig({ ...config, mode: m.id })}
                  className={`flex items-center gap-3 rounded-xl border p-2.5 text-right transition ${
                    config.mode === m.id
                      ? "border-brand-600 bg-blue-50/60"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <m.icon size={17} className={config.mode === m.id ? "text-brand-600" : "text-slate-400"} />
                  <span className="flex-1">
                    <span className="block text-xs font-bold text-ink">{m.label}</span>
                    <span className="block text-[10px] text-slate-400">{m.desc}</span>
                  </span>
                </button>
              ))}
            </div>

            {config.mode === "balanced" && (
              <div className="mt-3 rounded-xl bg-slate-50 p-3">
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-600">وزن هزینه</span>
                  <span className="num font-bold text-brand-700">{fmtPercent(config.costWeight * 100, 0)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(config.costWeight * 100)}
                  onChange={(e) => {
                    const cw = Number(e.target.value) / 100;
                    setConfig({ ...config, costWeight: cw, timeWeight: 1 - cw });
                  }}
                  className="w-full accent-brand-600"
                />
                <div className="mt-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-600">وزن زمان</span>
                  <span className="num font-bold text-success-700">{fmtPercent(config.timeWeight * 100, 0)}</span>
                </div>
              </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label="ساعت اعزام">
                <TimeInput value={config.departureTime} onChange={(v) => setConfig({ ...config, departureTime: v })} />
              </Field>
              <Field label="زمان خدمات (دقیقه)">
                <input
                  className="input num"
                  type="number"
                  value={config.serviceTime}
                  onChange={(e) => setConfig({ ...config, serviceTime: Number(e.target.value) })}
                />
              </Field>
              <Field label="شرایط ترافیک">
                <select
                  className="input"
                  value={config.trafficMode}
                  onChange={(e) => setConfig({ ...config, trafficMode: e.target.value })}
                >
                  <option value="normal">عادی</option>
                  <option value="traffic">ترافیک سنگین</option>
                </select>
              </Field>
              <Field label="حداکثر توقف در مسیر">
                <input
                  className="input num"
                  type="number"
                  value={config.maxStops}
                  onChange={(e) => setConfig({ ...config, maxStops: Number(e.target.value) })}
                />
              </Field>
              <Field label="حداکثر تأخیر مجاز (دقیقه)">
                <input
                  className="input num"
                  type="number"
                  value={config.maxDelay}
                  onChange={(e) => setConfig({ ...config, maxDelay: Number(e.target.value) })}
                />
              </Field>
              <Field label="عنوان">
                <input
                  className="input"
                  value={config.title}
                  onChange={(e) => setConfig({ ...config, title: e.target.value })}
                  placeholder="اختیاری"
                />
              </Field>
            </div>

            <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-[11px] leading-6 text-slate-500">
              <div className="flex justify-between">
                <span>سفارش انتخاب‌شده</span>
                <span className="num font-semibold text-ink">{fmtNum(selected.size)}</span>
              </div>
              <div className="flex justify-between">
                <span>وزن کل</span>
                <span className="num font-semibold text-ink">{fmtWeight(totalWeight)}</span>
              </div>
              <div className="flex justify-between">
                <span>حجم کل</span>
                <span className="num font-semibold text-ink">{fmtVolume(totalVolume)}</span>
              </div>
              <div className="flex justify-between">
                <span>ظرفیت کل ناوگان فعال</span>
                <span className="num font-semibold text-ink">
                  {fmtWeight(vehicles.filter((v) => v.status === "active").reduce((a, v) => a + Number(v.capacity_weight), 0))}
                </span>
              </div>
            </div>

            <button className="btn-primary mt-4 w-full py-3 text-sm" onClick={run} disabled={running || !selected.size}>
              {running ? <Spinner label="در حال حل مسئله VRP و مسیریابی جاده‌ای…" /> : <><Play size={17} /> اجرای شبیه‌سازی</>}
            </button>
            <p className="mt-2 text-center text-[10px] leading-5 text-slate-400">
              الگوریتم: Savings + 2-Opt/Or-Opt • مسافت از OSRM • نتایج به‌صورت خودکار ذخیره می‌شوند
            </p>
          </Card>

          <Card title="تاریخچه شبیه‌سازی" subtitle="نتایج قبلی قابل مشاهده و مقایسه" noPad>
            <div className="max-h-[260px] space-y-1 overflow-y-auto p-2">
              {history.length === 0 && <p className="p-3 text-xs text-slate-400">شبیه‌سازی ثبت نشده است.</p>}
              {history.map((h) => (
                <button
                  key={h.id}
                  onClick={() => loadDetail(h.id)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-right transition hover:bg-slate-50"
                >
                  <span>
                    <span className="num block text-xs font-bold text-navy-900">#{h.id}</span>
                    <span className="block text-[10px] text-slate-400">{formatJalaliDateTime(h.created_at)}</span>
                  </span>
                  <span className="num text-left text-[11px] text-slate-500">
                    {fmtMoney(h.optimized_cost)}
                    <span className={Number(h.saving_pct) >= 0 ? "mr-1 text-emerald-600" : "mr-1 text-rose-600"}>
                      {fmtPercent(h.saving_pct)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4 xl:col-span-3">
          {!result ? (
            <Card>
              <EmptyState
                title="هنوز شبیه‌سازی اجرا نشده است"
                hint="سفارش‌ها را انتخاب کنید و اجرای شبیه‌سازی را بزنید؛ نتایج در پایگاه داده ذخیره می‌شود."
                action={
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <History size={14} /> نتایج قبلی از کارت تاریخچه در همین صفحه قابل بازخوانی است
                  </div>
                }
              />
            </Card>
          ) : (
            <>
              <Card
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    <span>نتایج شبیه‌سازی #{result.id}</span>
                    <Badge color="bg-emerald-50 text-emerald-700 ring-emerald-200">
                      <CheckCircle2 size={11} /> ذخیره‌شده
                    </Badge>
                    {result.is_sample && <Badge>داده نمونه</Badge>}
                  </span>
                }
                subtitle={`${result.title || ""} — ${formatJalaliDateTime(result.created_at)}`}
                actions={
                  <a className="btn-ghost btn-xs" href="/map">
                    <MapIcon size={13} /> نقشه زنده
                  </a>
                }
              >
                {result.warning && (
                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    {result.warning}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  <StatCard label="هزینه بهینه" value={fmtMoney(result.optimized_cost)} icon={<Package size={16} />} tone="green" valueClass="text-[13px] leading-5" sub={`واقعی: ${fmtMoney(result.baseline_cost)}`} />
                  <StatCard
                    label="درصد صرفه‌جویی"
                    value={fmtPercent(result.saving_pct)}
                    icon={<CheckCircle2 size={16} />}
                    tone={Number(result.saving_pct) >= 0 ? "green" : "rose"}
                  />
                  <StatCard label="خودروهای استفاده‌شده" value={fmtNum(result.vehicles_used)} icon={<Truck size={16} />} tone="navy" valueClass="text-[13px] leading-5" sub={`از ${fmtNum(vehicles.length)} خودرو فعال`} />
                  <StatCard label="فروشگاه‌های پوشش‌داده‌شده" value={fmtNum(result.stores_covered)} icon={<Store size={16} />} tone="blue" valueClass="text-[13px] leading-5" sub={`${fmtNum(result.orders_count)} سفارش`} />
                  <StatCard label="مسافت کل" value={fmtKm(result.total_distance)} icon={<RouteIcon size={16} />} tone="navy" valueClass="text-[13px] leading-5" sub="شامل مسیر برگشت" />
                  <StatCard label="زمان کل" value={fmtDuration(result.total_duration)} icon={<Clock size={16} />} tone="blue" valueClass="text-[13px] leading-5" />
                  <StatCard label="فروشگاه‌های دارای تأخیر" value={fmtNum(result.delays_count)} icon={<Timer size={16} />} valueClass="text-[13px] leading-5" tone={result.delays_count > 0 ? "amber" : "green"} />
                  <StatCard
                    label="موتور مسیریابی"
                    value={result.routing_engine === "osrm" ? "OSRM" : "تخمینی"} valueClass="text-[13px] leading-5"
                    icon={<MapIcon size={16} />}
                    tone={result.routing_engine === "osrm" ? "green" : "amber"}
                  />
                </div>
              </Card>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card title="نقشه مسیرها" subtitle="مسیر رفت و برگشت روی شبکه جاده‌ای">
                  {mapRoutes.length ? (
                    <Map
                      height="400px"
                      warehouse={
                        (result as any).snapshot?.warehouse
                          ? { ...(result as any).snapshot.warehouse }
                          : undefined
                      }
                      routes={mapRoutes}
                      selectedRouteId={null}
                    />
                  ) : (
                    <EmptyState title="مسیری برای نمایش نیست" />
                  )}
                </Card>
                <Card title="مقایسه هزینه‌ها" subtitle="هزینه واقعی (ارسال مجزا) در برابر هزینه بهینه">
                  <CompareCostChart
                    data={[
                      {
                        name: `#${result.id}`,
                        baseline: Number(result.baseline_cost),
                        optimized: Number(result.optimized_cost),
                      },
                    ]}
                  />
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-slate-50 p-2">
                      <p className="text-slate-400">اختلاف هزینه</p>
                      <p className="num font-bold text-emerald-700">
                        {fmtMoney(Number(result.baseline_cost) - Number(result.optimized_cost))}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      <p className="text-slate-400">درصد صرفه‌جویی</p>
                      <p className="num font-bold text-emerald-700">{fmtPercent(result.saving_pct)}</p>
                    </div>
                  </div>
                </Card>
              </div>

              {result.scenarios && result.scenarios.length > 0 && (
                <Card title="مقایسه سناریوها" subtitle="خروجی واقعی حل مسئله با سه اولویت متفاوت">
                  <ScenarioChart data={result.scenarios.map((s: any) => ({ name: s.label, cost: Number(s.cost), duration: Number(s.duration) }))} />
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                    {result.scenarios.map((s: any) => (
                      <div key={s.mode} className="rounded-lg border border-slate-100 p-2">
                        <p className="font-bold text-ink">{s.label}</p>
                        <p className="num text-slate-500">{fmtMoney(s.cost)}</p>
                        <p className="num text-slate-500">{fmtDuration(s.duration)}</p>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <Card title="مسیرهای خودروها" subtitle="ترتیب مراجعه و بار هر خودرو" noPad>
                <div className="space-y-3 p-3">
                  {(result.routes || []).map((r: SimulationRoute, i: number) => (
                    <div key={r.id || i} className="rounded-xl border border-slate-200 overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2">
                        <span className="flex items-center gap-2 text-sm font-bold text-ink">
                          <span className="h-3 w-3 rounded-full" style={{ background: routeColor(i) }} />
                          {r.vehicle_name || `مسیر ${i + 1}`}
                          <span className="text-[10px] font-normal text-slate-400">{r.vehicle_code}</span>
                        </span>
                        <span className="num flex flex-wrap gap-3 text-[11px] text-slate-500">
                          <span>{r.stops?.length || 0} توقف</span>
                          <span>{fmtKm(r.distance)}</span>
                          <span>{fmtDuration(r.duration + (r.return_duration || 0))}</span>
                          <span className="font-bold text-ink">{fmtMoney(r.cost)}</span>
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {(r.stops || []).map((s) => (
                          <div key={s.stop_order} className="flex items-center gap-2 px-3 py-1.5 text-xs">
                            <span
                              className="num flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                              style={{ background: routeColor(i) }}
                            >
                              {s.stop_order}
                            </span>
                            <span className="flex-1 font-medium text-ink">{s.store_name}</span>
                            <span className="num text-slate-500">{fmtKm(s.distance_from_prev)}</span>
                            <span className="num flex items-center gap-1 text-slate-500">
                              <Clock size={11} /> {s.arrival_time}
                            </span>
                            {s.delay_minutes > 0 ? (
                              <span className="num rounded bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-600">
                                +{fmtNum(s.delay_minutes)} دقیقه
                              </span>
                            ) : (
                              <span className="num rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-600">سر وقت</span>
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-4 gap-1 border-t border-slate-100 bg-slate-50/60 px-3 py-2 text-[10px] text-slate-500">
                        <span>بار: <b className="num text-ink">{fmtWeight(r.load_weight)}</b></span>
                        <span>حجم: <b className="num text-ink">{fmtVolume(r.load_volume)}</b></span>
                        <span>مسافت برگشت: <b className="num text-ink">{fmtKm(r.return_distance)}</b></span>
                        <span>زمان برگشت: <b className="num text-ink">{fmtDuration(r.return_duration)}</b></span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {(result.unassigned || []).length > 0 && (
                <Card title="سفارش‌های باقی‌مانده" subtitle="به دلیل ظرفیت ناوگان پوشش داده نشد">
                  <ul className="space-y-1 text-xs">
                    {(result.unassigned || []).map((u: any, i: number) => (
                      <li key={i} className="flex justify-between rounded-lg bg-rose-50 px-3 py-1.5">
                        <span>{u.name}</span>
                        <span className="text-rose-600">{u.reason}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              <Card title="سفارش‌های این شبیه‌سازی" subtitle="ثبت تحویل، کاهش موجودی و تکمیل سفر" noPad>
                <div className="overflow-x-auto p-2">
                  <table className="w-full text-xs">
                    <thead className="text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-right">سفارش</th>
                        <th className="px-3 py-2 text-right">فروشگاه</th>
                        <th className="px-3 py-2 text-right">مقدار</th>
                        <th className="px-3 py-2 text-right">وضعیت</th>
                        <th className="px-3 py-2 text-right">عملیات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(result.orders || []).map((o: any) => (
                        <tr key={o.id} className="border-t border-slate-100">
                          <td className="num px-3 py-2 font-bold text-navy-900">{o.number}</td>
                          <td className="px-3 py-2">{o.store_name}</td>
                          <td className="num px-3 py-2">{fmtNum(o.qty)}</td>
                          <td className="px-3 py-2">
                            <Badge color={o.delivered || o.status === "delivered" ? ORDER_STATUS_COLOR.delivered : ORDER_STATUS_COLOR[o.status]}>
                              {o.delivered || o.status === "delivered" ? "تحویل‌شده" : ORDER_STATUS_LABEL[o.status]}
                            </Badge>
                          </td>
                          <td className="px-3 py-2">
                            {o.delivered || o.status === "delivered" ? (
                              <span className="flex items-center gap-1 text-[11px] text-emerald-600">
                                <CheckCircle2 size={13} /> ثبت‌شده
                              </span>
                            ) : (
                              <button
                                className="btn-green btn-xs"
                                onClick={() => deliver(o.id)}
                                disabled={deliverId === o.id}
                              >
                                {deliverId === o.id ? "…" : "ثبت تحویل"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
