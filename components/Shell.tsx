"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Map,
  ShoppingCart,
  Store,
  Warehouse,
  Package,
  Truck,
  FlaskConical,
  Route,
  BarChart3,
  History,
  Settings,
  BookOpen,
  Trash2,
  PanelRightClose,
  PanelRightOpen,
  Menu,
  LogOut,
  X,
  ChevronLeft,
} from "lucide-react";
import { faNum, toJalaliDate } from "@/lib/jalali";

const NAV = [
  { href: "/", label: "داشبورد", icon: LayoutDashboard },
  { href: "/map", label: "نقشه زنده توزیع", icon: Map },
  { href: "/orders", label: "مدیریت سفارش‌ها", icon: ShoppingCart },
  { href: "/stores", label: "مدیریت فروشگاه‌ها", icon: Store },
  { href: "/warehouse", label: "مدیریت انبار مرکزی", icon: Warehouse },
  { href: "/products", label: "مدیریت کالاها", icon: Package },
  { href: "/fleet", label: "مدیریت ناوگان", icon: Truck },
  { href: "/simulation", label: "شبیه‌سازی توزیع", icon: FlaskConical },
  { href: "/optimize", label: "بهینه‌سازی مسیرها", icon: Route },
  { href: "/reports", label: "گزارش‌ها و تحلیل‌ها", icon: BarChart3 },
  { href: "/history", label: "تاریخچه عملیات", icon: History },
  { href: "/settings", label: "تنظیمات", icon: Settings },
  { href: "/guide", label: "راهنمای سیستم", icon: BookOpen },
  { href: "/clear", label: "پاک‌سازی اطلاعات", icon: Trash2, danger: true },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    setCollapsed(localStorage.getItem("sl_sidebar") === "1");
    fetch("/api/meta")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setUser(d?.data?.user || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  };

  const toggle = () => {
    setCollapsed((c) => {
      localStorage.setItem("sl_sidebar", c ? "0" : "1");
      return !c;
    });
  };

  const today = (() => {
    const j = toJalaliDate(new Date());
    return faNum(`${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`);
  })();

  const nav = (isMobile = false) => (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
      {NAV.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => isMobile && setMobileOpen(false)}
            title={collapsed && !isMobile ? item.label : undefined}
            className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
              active
                ? "bg-white/12 text-white shadow-sm"
                : item.danger
                  ? "text-rose-100/80 hover:bg-white/8 hover:text-white"
                  : "text-white/65 hover:bg-white/8 hover:text-white"
            }`}
          >
            {active && <span className="absolute right-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-l-full bg-success-500" />}
            <Icon size={18} className={active ? "text-success-400" : item.danger ? "text-rose-200" : "text-white/50 group-hover:text-white"} />
            {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#f2f6fb]">
      {/* Desktop sidebar */}
      <aside
        className={`fixed inset-y-0 right-0 z-40 hidden flex-col bg-navy-950 text-white transition-all duration-300 lg:flex ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div className={`flex h-16 items-center gap-3 border-b border-white/8 ${collapsed ? "justify-center px-2" : "px-4"}`}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-success-600 shadow-lg shadow-brand-900/40">
            <Package size={20} />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <p className="text-[13px] font-black tracking-[0.18em]">SMART</p>
              <p className="text-[9px] font-semibold tracking-[0.22em] text-white/55">LOGISTICS</p>
            </div>
          )}
        </div>
        {nav()}
        <div className="border-t border-white/8 p-3">
          {user && !collapsed && (
            <div className="mb-2 rounded-xl bg-white/6 px-3 py-2">
              <p className="truncate text-xs font-semibold">{user.name}</p>
              <p className="text-[10px] text-white/45">{user.role === "admin" ? "مدیر سیستم" : "کاربر عملیات"}</p>
            </div>
          )}
          <div className="flex gap-1.5">
            <button
              onClick={logout}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg px-2 py-2 text-[11px] text-white/55 transition hover:bg-white/8 hover:text-white"
            >
              <LogOut size={15} />
              {!collapsed && <span>خروج</span>}
            </button>
            <button
              onClick={toggle}
              className="rounded-lg p-2 text-white/55 transition hover:bg-white/8 hover:text-white"
              aria-label={collapsed ? "باز کردن منو" : "جمع کردن منو"}
            >
              {collapsed ? <PanelRightOpen size={16} /> : <PanelRightClose size={16} />}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 right-0 flex w-[280px] flex-col bg-navy-950 text-white shadow-2xl anim-pop">
            <div className="flex h-16 items-center justify-between border-b border-white/8 px-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-success-600">
                  <Package size={20} />
                </div>
                <div className="leading-tight">
                  <p className="text-[13px] font-black tracking-[0.18em]">SMART</p>
                  <p className="text-[9px] tracking-[0.22em] text-white/55">LOGISTICS</p>
                </div>
              </div>
              <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1.5 text-white/60 hover:bg-white/10">
                <X size={18} />
              </button>
            </div>
            {nav(true)}
            <div className="border-t border-white/8 p-3">
              <button
                onClick={logout}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/8 px-3 py-2.5 text-xs text-white/80 hover:bg-white/12"
              >
                <LogOut size={15} /> خروج از حساب
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className={`transition-all duration-300 ${collapsed ? "lg:pr-[76px]" : "lg:pr-64"}`}>
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg border border-slate-200 p-2 text-slate-500 lg:hidden" aria-label="منو">
              <Menu size={18} />
            </button>
            <div className="hidden sm:block">
              <p className="text-sm font-bold text-navy-900">سامانه هوشمند مدیریت لجستیک</p>
              <p className="text-[11px] text-slate-400">توزیع، مسیریابی و بهینه‌سازی هزینه</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="num hidden rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 md:block">
              {today}
            </span>
            {user && (
              <span className="hidden rounded-full bg-navy-900 px-3 py-1.5 text-[11px] font-semibold text-white sm:block">
                {user.name}
              </span>
            )}
            <button
              onClick={logout}
              className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-rose-600"
              aria-label="خروج"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <div key={pathname} className="anim-fade">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
