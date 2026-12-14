"use client";

import {
  Store,
  ShoppingCart,
  Clock,
  CheckCircle2,
  Package,
  Truck,
  Route,
  Map as MapIcon,
  Banknote,
  Sparkles,
  AlertTriangle,
  Timer,
} from "lucide-react";
import { useApi } from "@/components/hooks";
import { Card, StatCard, Spinner, EmptyState, PageHeader } from "@/components/ui";
import {
  CompareCostChart,
  CostTrendChart,
  OrdersTrendChart,
  FleetTripsChart,
  FleetDistanceChart,
  FlowChart,
  CapacityChart,
} from "@/components/charts";
import { fmtMoney, fmtNum, fmtKm, fmtPercent } from "@/lib/format";
import { formatJalaliDateTime } from "@/lib/jalali";

export default function DashboardPage() {
  const { data, loading, error } = useApi("/api/dashboard");

  if (loading) return <Spinner label="در حال محاسبه شاخص‌ها…" />;
  if (error || !data) return <EmptyState title="اطلاعات داشبورد در دسترس نیست" hint={error} />;

  const s = data.stats;

  const stats = [
    { label: "فروشگاه‌ها", value: fmtNum(s.stores), icon: <Store size={19} />, tone: "navy" as const, sub: "فروشگاه فعال" },
    { label: "کل سفارش‌ها", value: fmtNum(s.orders), icon: <ShoppingCart size={19} />, tone: "blue" as const, sub: "به‌جز لغوشده" },
    { label: "در انتظار ارسال", value: fmtNum(s.pending), icon: <Clock size={19} />, tone: "amber" as const, sub: "ثبت‌شده / در انتظار" },
    { label: "تحویل‌شده", value: fmtNum(s.delivered), icon: <CheckCircle2 size={19} />, tone: "green" as const, sub: "تکمیل‌شده" },
    { label: "موجودی کل انبار", value: fmtNum(s.inventory), icon: <Package size={19} />, tone: "slate" as const, sub: "واحد کالا" },
    { label: "ناوگان فعال", value: fmtNum(s.vehicles), icon: <Truck size={19} />, tone: "navy" as const, sub: "خودرو آماده" },
    { label: "سفرهای انجام‌شده", value: fmtNum(s.trips), icon: <Route size={19} />, tone: "green" as const, sub: "ثبت‌شده" },
    { label: "مسافت طی‌شده", value: fmtKm(s.distance), icon: <MapIcon size={19} />, tone: "blue" as const, sub: "مجموع سفرها" },
    { label: "هزینه ارسال", value: fmtMoney(s.totalCost), icon: <Banknote size={19} />, tone: "slate" as const, sub: "سفر + هزینه دستی" },
    {
      label: "هزینه آخرین شبیه‌سازی",
      value: fmtMoney(s.lastSimCost),
      icon: <Sparkles size={19} />,
      tone: "green" as const,
      sub: s.lastSimDate ? `اجرا در ${formatJalaliDateTime(s.lastSimDate).slice(0, 10)}` : "هنوز اجرا نشده",
    },
  ];

  return (
    <div>
      <PageHeader
        title="داشبورد مدیریتی"
        subtitle="نمای لحظه‌ای سفارش‌ها، انبار، ناوگان و هزینه‌های لجستیک"
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
            <span className="h-2 w-2 animate-pulse rounded-full bg-success-500" />
            به‌روزرسانی خودکار از پایگاه داده
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {stats.map((st) => (
          <StatCard key={st.label} label={st.label} value={st.value} sub={st.sub} icon={st.icon} tone={st.tone} />
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card title="هزینه واقعی در برابر هزینه بهینه" subtitle="شش شبیه‌سازی اخیر — خط پایه: ارسال مجزا">
          <CompareCostChart data={data.costCompare} />
        </Card>
        <Card title="هزینه ارسال در بازه‌های زمانی" subtitle="۱۴ روز گذشته — تومان">
          <CostTrendChart data={data.costSeries} />
        </Card>
        <Card title="تعداد سفارش‌های روزانه" subtitle="۱۴ روز گذشته">
          <OrdersTrendChart data={data.costSeries} />
        </Card>
        <Card title="عملکرد ناوگان" subtitle="تعداد سفر هر خودرو">
          <FleetTripsChart data={data.fleetPerformance} />
        </Card>
        <Card title="مسافت طی‌شده توسط خودروها" subtitle="کیلومتر">
          <FleetDistanceChart data={data.fleetPerformance} />
        </Card>
        <Card title="میزان استفاده از ظرفیت خودروها" subtitle="آخرین شبیه‌سازی">
          {data.capacity.length ? <CapacityChart data={data.capacity} /> : <EmptyState title="شبیه‌سازی ثبت نشده است" />}
        </Card>
        <Card title="ورود و خروج کالا از انبار" subtitle="۱۴ روز گذشته">
          <FlowChart data={data.costSeries} />
        </Card>

        <Card title="هشدارهای عملیاتی" subtitle="کمبود موجودی و تأخیر تحویل" noPad={false}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-600">
                <AlertTriangle size={14} /> کمبود موجودی
              </p>
              {data.lowStock.length ? (
                <ul className="space-y-1.5">
                  {data.lowStock.map((i: any, idx: number) => (
                    <li key={idx} className="flex items-center justify-between rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs">
                      <span className="text-slate-700">{i.name}</span>
                      <span className="num font-semibold text-rose-700">{fmtNum(i.available)} از {fmtNum(i.min)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">موجودی همه کالاها کافی است.</p>
              )}
            </div>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-600">
                <Timer size={14} /> تأخیر در آخرین شبیه‌سازی
              </p>
              {data.delayed.length ? (
                <ul className="space-y-1.5">
                  {data.delayed.map((i: any, idx: number) => (
                    <li key={idx} className="flex items-center justify-between rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs">
                      <span className="text-slate-700">{i.name}</span>
                      <span className="num font-semibold text-amber-700">{fmtNum(i.delay)} دقیقه</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">تأخیری ثبت نشده است.</p>
              )}
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card p-4 text-xs text-slate-500">
          <p className="font-bold text-ink">هزینه کل</p>
          <p className="num mt-1 text-lg font-black text-navy-900">{fmtMoney(s.totalCost)}</p>
          <p className="mt-1">شامل سفرهای ثبت‌شده و هزینه‌های دستی</p>
        </div>
        <div className="card p-4 text-xs text-slate-500">
          <p className="font-bold text-ink">آخرین شبیه‌سازی</p>
          <p className="num mt-1 text-lg font-black text-navy-900">{fmtMoney(s.lastSimCost)}</p>
          <p className="num mt-1">مسافت: {fmtKm(s.lastSimDistance)}</p>
        </div>
        <div className="card p-4 text-xs text-slate-500">
          <p className="font-bold text-ink">میانگین صرفه‌جویی</p>
          <p className="num mt-1 text-lg font-black text-success-700">
            {data.costCompare.length
              ? fmtPercent(data.costCompare.reduce((a: number, b: any) => a + ((b.baseline - b.optimized) / (b.baseline || 1)) * 100, 0) / data.costCompare.length)
              : "—"}
          </p>
          <p className="mt-1">نسبت هزینه واقعی به بهینه</p>
        </div>
      </div>
    </div>
  );
}
