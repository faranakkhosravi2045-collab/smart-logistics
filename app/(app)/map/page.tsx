"use client";

import { useState } from "react";
import { Layers, MapPin, Clock, Route as RouteIcon, RefreshCw } from "lucide-react";
import { useApi } from "@/components/hooks";
import { Card, Spinner, EmptyState, PageHeader, Badge } from "@/components/ui";
import Map from "@/components/Map";
import type { Store, SimulationStop } from "@/lib/types";
import { fmtMoney, fmtNum, fmtKm, fmtDuration } from "@/lib/format";
import { formatJalaliDateTime } from "@/lib/jalali";

export default function MapPage() {
  const { data, loading, error, reload } = useApi("/api/map");
  const [selected, setSelected] = useState<number | null>(null);
  const [store, setStore] = useState<Store | null>(null);

  if (loading) return <Spinner label="در حال بارگذاری نقشه…" />;
  if (error || !data) return <EmptyState title="نقشه در دسترس نیست" hint={error} />;

  const routes = data.routes || [];
  const sel = selected === null ? null : routes.find((r: any) => r.id === selected);

  return (
    <div>
      <PageHeader
        title="نقشه زنده توزیع کالا"
        subtitle="مسیرهای جاده‌ای واقعی، ترتیب مراجعه و موقعیت ناوگان"
        actions={
          <>
            <button className="btn-ghost" onClick={() => reload()}>
              <RefreshCw size={15} /> به‌روزرسانی
            </button>
            {data.simulation && (
              <Badge color="bg-blue-50 text-blue-700 ring-blue-200">
                آخرین شبیه‌سازی: {formatJalaliDateTime(data.simulation.created_at)}
              </Badge>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Map
            height="560px"
            warehouse={data.warehouse}
            stores={data.stores}
            routes={routes}
            vehicles={data.vehicles}
            selectedRouteId={selected}
            onStoreClick={(s) => setStore(s)}
          />
          <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-navy-900" /> انبار مرکزی
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-brand-600" /> فروشگاه
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-success-600" /> خودرو / توقف
            </span>
            <span className="flex items-center gap-1.5">
              <Layers size={13} /> خطوط = مسیر جاده‌ای
            </span>
            
          </div>

          {store && (
            <Card className="mt-3" title={store.name} subtitle={`${store.code} — ${store.address}`}>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <div>
                  <p className="text-slate-400">مسئول</p>
                  <p className="font-semibold text-ink">{store.manager || "—"}</p>
                </div>
                <div>
                  <p className="text-slate-400">تلفن</p>
                  <p className="num font-semibold text-ink">{store.phone || "—"}</p>
                </div>
                <div>
                  <p className="text-slate-400">پنجره دریافت</p>
                  <p className="num font-semibold text-ink">
                    {store.window_start} تا {store.window_end}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">مختصات</p>
                  <p className="num font-semibold text-ink">
                    {store.lat.toFixed(5)}، {store.lng.toFixed(5)}
                  </p>
                </div>
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-3">
          {data.simulation ? (
            <>
              <Card
                title="مسیرهای شبیه‌سازی"
                subtitle={`${fmtKm(data.simulation.total_distance)} • ${fmtDuration(data.simulation.total_duration)}`}
                noPad
              >
                <div className="max-h-[430px] space-y-2 overflow-y-auto p-3">
                  {routes.length === 0 && <EmptyState title="مسیری ثبت نشده است" />}
                  {routes.map((r: any, i: number) => (
                    <button
                      key={r.id}
                      onClick={() => setSelected(selected === r.id ? null : r.id)}
                      className={`w-full rounded-xl border p-3 text-right transition ${
                        selected === r.id ? "border-brand-600 bg-blue-50/60" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-sm font-bold text-ink">
                          <span className="h-3 w-3 rounded-full" style={{ background: r.color }} />
                          {r.vehicle_name || r.vehicle_snapshot?.name || `مسیر ${i + 1}`}
                        </span>
                        <span className="num text-[11px] text-slate-400">{r.stops?.length || 0} توقف</span>
                      </div>
                      <div className="num mt-2 grid grid-cols-3 gap-1 text-[11px] text-slate-500">
                        <span>{fmtKm(r.distance + (r.return_distance || 0))}</span>
                        <span>{fmtDuration(r.duration + (r.return_duration || 0))}</span>
                        <span>{fmtMoney(r.cost)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </Card>

              {sel && (
                <Card title={`جزئیات مسیر ${sel.route_index}`} subtitle={sel.vehicle_name} noPad>
                  <div className="divide-y divide-slate-100">
                    {(sel.stops || []).map((s: SimulationStop) => (
                      <div key={s.stop_order} className="flex items-center gap-2 px-4 py-2.5 text-xs">
                        <span
                          className="num flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                          style={{ background: sel.color }}
                        >
                          {s.stop_order}
                        </span>
                        <span className="flex-1 font-semibold text-ink">{s.store_name}</span>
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
                  <div className="grid grid-cols-3 gap-2 border-t border-slate-100 p-4 text-center text-xs">
                    <div>
                      <p className="text-slate-400">مسافت رفت</p>
                      <p className="num font-bold text-ink">{fmtKm(sel.distance - (sel.return_distance || 0))}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">مسافت برگشت</p>
                      <p className="num font-bold text-ink">{fmtKm(sel.return_distance)}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">زمان کل</p>
                      <p className="num font-bold text-ink">{fmtDuration(sel.duration + (sel.return_duration || 0))}</p>
                    </div>
                  </div>
                </Card>
              )}
            </>
          ) : (
            <Card title="مسیری برای نمایش نیست">
              <p className="text-sm leading-7 text-slate-500">
                هنوز شبیه‌سازی اجرا نشده است. از بخش «شبیه‌سازی توزیع» یک شبیه‌سازی اجرا کنید تا مسیرهای جاده‌ای روی نقشه نمایش داده شود.
              </p>
            </Card>
          )}

          <Card title="راهنمای نقشه" subtitle="تعامل با لایه‌ها">
            <ul className="space-y-2 text-xs leading-6 text-slate-500">
              <li className="flex gap-2">
                <MapPin size={14} className="mt-1 shrink-0 text-brand-600" />
                روی نشانگر فروشگاه کلیک کنید تا مشخصات نمایش داده شود.
              </li>
              <li className="flex gap-2">
                <RouteIcon size={14} className="mt-1 shrink-0 text-success-600" />
                با انتخاب هر مسیر، برجسته‌سازی و بزرگ‌نمایی انجام می‌شود.
              </li>
              <li>مسیرها از شبکه واقعی جاده‌های OpenStreetMap و موتور OSRM محاسبه شده‌اند.</li>
              <li className={data.simulation?.routing_engine === "estimated" ? "text-amber-600" : "text-emerald-600"}>
                {data.simulation?.routing_engine === "estimated"
                  ? "سرویس مسیریابی در دسترس نبود؛ فاصله‌ها تخمینی است."
                  : "مسیرها بر اساس جاده‌های واقعی هستند."}
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
