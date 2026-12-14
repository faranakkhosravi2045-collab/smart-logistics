"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Package, Loader2, ShieldCheck, Map, BarChart3 } from "lucide-react";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "ورود ناموفق بود");
        return;
      }
      router.replace(params.get("next") || "/");
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, #fff 0, transparent 2px), radial-gradient(circle at 70% 60%, #fff 0, transparent 2px)", backgroundSize: "46px 46px" }} />
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-10 h-80 w-80 rounded-full bg-success-600/20 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-success-600 shadow-xl">
            <Package size={24} />
          </div>
          <div>
            <p className="text-sm font-black tracking-[0.2em]">SMART LOGISTICS</p>
            <p className="text-[10px] tracking-[0.28em] text-white/50">DISTRIBUTION OPTIMIZATION</p>
          </div>
        </div>

        <div className="relative">
          <h1 className="max-w-md text-3xl font-black leading-relaxed sm:text-4xl">
            توزیع هوشمند کالا،
            <span className="text-success-400"> از انبار تا فروشگاه</span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-7 text-white/55">
            مسیریابی جاده‌ای واقعی، شبیه‌سازی توزیع با الگوریتم VRP، محاسبه هزینه واقعی و بهینه و گزارش‌های تحلیلی — همه در یک سامانه.
          </p>
          <div className="mt-8 grid max-w-md grid-cols-3 gap-3">
            {[
              { icon: Map, title: "مسیر جاده‌ای", sub: "OpenStreetMap + OSRM" },
              { icon: BarChart3, title: "بهینه‌سازی VRP", sub: "صرفه‌جویی واقعی" },
              { icon: ShieldCheck, title: "پایگاه داده", sub: "PostgreSQL دائمی" },
            ].map((f) => (
              <div key={f.title} className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur">
                <f.icon size={18} className="text-success-400" />
                <p className="mt-2 text-xs font-bold">{f.title}</p>
                <p className="mt-0.5 text-[10px] text-white/45">{f.sub}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[11px] text-white/35">نسخه ۱٫۰ — سامانه سازمانی مدیریت لجستیک</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-success-600 text-white">
              <Package size={22} />
            </div>
            <div>
              <p className="text-sm font-black tracking-[0.18em] text-navy-900">SMART LOGISTICS</p>
              <p className="text-[10px] text-slate-400">سامانه مدیریت توزیع</p>
            </div>
          </div>

          <h2 className="text-2xl font-black text-ink">ورود به سامانه</h2>
          <p className="mt-2 text-sm text-slate-500">برای ادامه وارد حساب کاربری خود شوید.</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <label className="label">نام کاربری</label>
              <input
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                autoComplete="username"
                dir="ltr"
              />
            </div>
            <div>
              <label className="label">رمز عبور</label>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                dir="ltr"
              />
            </div>
            {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">{error}</p>}
            <button className="btn-primary w-full py-3" disabled={loading}>
              {loading && <Loader2 size={18} className="animate-spin" />}
              ورود به داشبورد
            </button>
          </form>

          <div className="mt-6 rounded-2xl border border-dashed border-brand-600/30 bg-brand-600/5 p-4 text-xs leading-6 text-slate-600">
            <p className="font-bold text-navy-900">حساب‌های نمایشی</p>
            <p>
              مدیر: <span className="font-mono" dir="ltr">admin / admin123</span>
            </p>
            <p>
              کاربر عملیات: <span className="font-mono" dir="ltr">operator / user123</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
