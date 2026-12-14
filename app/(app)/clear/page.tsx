"use client";

import { useEffect, useState } from "react";
import {
  Trash2,
  AlertTriangle,
  Download,
  ShieldCheck,
  Database,
  Boxes,
  History,
  Layers,
  PackageOpen,
  CheckCircle2,
} from "lucide-react";
import { api } from "@/components/hooks";
import { PageHeader, Card, Modal, Badge, Spinner, InfoRow } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { fmtNum } from "@/lib/format";
import type { User } from "@/lib/types";

const PARTS = [
  { id: "orders", label: "سفارش‌ها و تحویل‌ها" },
  { id: "simulations", label: "شبیه‌سازی‌ها و مسیرها" },
  { id: "trips", label: "سفرها" },
  { id: "costs", label: "سوابق هزینه" },
  { id: "stores", label: "فروشگاه‌ها" },
  { id: "vehicles", label: "ناوگان" },
  { id: "inventory", label: "موجودی و تراکنش‌ها" },
  { id: "products", label: "کالاها" },
];

export default function ClearPage() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [me, setMe] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [target, setTarget] = useState<{ scope: string; label: string } | null>(null);
  const [parts, setParts] = useState<string[]>([]);
  const [pickOpen, setPickOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const load = async () => {
    try {
      const [c, meta] = await Promise.all([api("/api/clear"), api("/api/meta")]);
      setCounts(c);
      setMe(meta.user);
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const isAdmin = me?.role === "admin";

  const start = (scope: string, label: string) => {
    setTarget({ scope, label });
    setDeleteText("");
    setStep(1);
  };

  const doClear = async () => {
    if (!target) return;
    if (deleteText.trim() !== "DELETE") return toast("عبارت DELETE را دقیق وارد کنید.", "error");
    setBusy(true);
    try {
      const body: any = { scope: target.scope, confirm: "DELETE" };
      if (target.scope === "selected") body.parts = parts;
      const res = await api("/api/clear", { method: "POST", body: JSON.stringify(body) });
      toast(`پاک‌سازی انجام شد؛ ${fmtNum(res.deleted)} رکورد حذف شد.`);
      setStep(0);
      setTarget(null);
      setParts([]);
      await load();
    } catch (e: any) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const items = [
    {
      scope: "sample",
      label: "پاک‌سازی اطلاعات نمونه",
      desc: "فروشگاه‌ها، سفارش‌ها، شبیه‌سازی‌ها و ناوگان نمونه حذف می‌شوند.",
      icon: PackageOpen,
      tone: "blue",
      detail: `${fmtNum((counts.stores || 0))} فروشگاه • ${fmtNum(counts.orders || 0)} سفارش • ${fmtNum(counts.simulations || 0)} شبیه‌سازی`,
    },
    {
      scope: "orders",
      label: "پاک‌سازی سفارش‌ها",
      desc: "همه سفارش‌ها و تحویل‌های ثبت‌شده حذف و رزروهای موجودی آزاد می‌شود.",
      icon: Boxes,
      tone: "amber",
      detail: `${fmtNum(counts.orders || 0)} سفارش • ${fmtNum(counts.deliveries || 0)} تحویل`,
    },
    {
      scope: "simulations",
      label: "پاک‌سازی تاریخچه شبیه‌سازی",
      desc: "شبیه‌سازی‌ها، مسیرها، توقف‌ها و هزینه‌های مرتبط حذف می‌شوند.",
      icon: History,
      tone: "violet",
      detail: `${fmtNum(counts.simulations || 0)} شبیه‌سازی • ${fmtNum(counts.simulation_routes || 0)} مسیر`,
    },
    {
      scope: "selected",
      label: "پاک‌سازی اطلاعات انتخابی",
      desc: "بخش‌های موردنظر را از فهرست انتخاب و پاک کنید.",
      icon: Layers,
      tone: "green",
      detail: "انتخاب چند بخش به‌صورت هم‌زمان",
    },
    {
      scope: "all",
      label: "پاک‌سازی کامل پایگاه داده",
      desc: "همه داده‌های عملیاتی حذف می‌شوند؛ کاربران و تنظیمات باقی می‌مانند. ابتدا نسخه پشتیبان تهیه کنید.",
      icon: Trash2,
      tone: "rose",
      detail: `${fmtNum(counts.orders || 0)} سفارش • ${fmtNum(counts.stores || 0)} فروشگاه • ${fmtNum(counts.products || 0)} کالا`,
    },
  ];

  return (
    <div>
      <PageHeader
        title="پاک‌سازی اطلاعات"
        subtitle="حذف کنترل‌شده داده‌ها با تأیید دو مرحله‌ای و دسترسی مدیر"
        actions={
          <a className="btn-ghost" href="/api/clear/backup" download>
            <Download size={15} /> نسخه پشتیبان JSON
          </a>
        }
      />

      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <ShieldCheck size={20} className="mt-0.5 shrink-0 text-amber-600" />
        <div className="text-xs leading-6 text-amber-900">
          <p className="font-bold">این بخش فقط برای مدیر سیستم فعال است.</p>
          <p>هر پاک‌سازی دو مرحله تأیید دارد: پیام هشدار و سپس وارد کردن عبارت DELETE. برای پاک‌سازی کامل، ابتدا از دکمه نسخه پشتیبان استفاده کنید.</p>
        </div>
      </div>

      {loading ? (
        <Spinner />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Card className="p-3 text-center">
              <p className="num text-lg font-black text-navy-900">{fmtNum(counts.stores || 0)}</p>
              <p className="text-[11px] text-slate-500">فروشگاه</p>
            </Card>
            <Card className="p-3 text-center">
              <p className="num text-lg font-black text-navy-900">{fmtNum(counts.orders || 0)}</p>
              <p className="text-[11px] text-slate-500">سفارش</p>
            </Card>
            <Card className="p-3 text-center">
              <p className="num text-lg font-black text-navy-900">{fmtNum(counts.simulations || 0)}</p>
              <p className="text-[11px] text-slate-500">شبیه‌سازی</p>
            </Card>
            <Card className="p-3 text-center">
              <p className="num text-lg font-black text-navy-900">{fmtNum(counts.vehicles || 0)}</p>
              <p className="text-[11px] text-slate-500">خودرو</p>
            </Card>
            <Card className="p-3 text-center">
              <p className="num text-lg font-black text-navy-900">{fmtNum(counts.inventory_transactions || 0)}</p>
              <p className="text-[11px] text-slate-500">تراکنش انبار</p>
            </Card>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map((it) => (
              <Card key={it.scope} className="flex flex-col">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-navy-900">
                    <it.icon size={19} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-ink">{it.label}</h3>
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">{it.desc}</p>
                  </div>
                </div>
                <p className="num mt-3 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600">{it.detail}</p>
                <button
                  className="btn-danger mt-3 w-full"
                  disabled={!isAdmin}
                  onClick={() => {
                    if (it.scope === "selected") {
                      setPickOpen(true);
                      setParts([]);
                    } else {
                      start(it.scope, it.label);
                    }
                  }}
                >
                  <AlertTriangle size={14} /> پاک‌سازی
                </button>
              </Card>
            ))}
          </div>

          <Card className="mt-4" title="دسترسی و محدودیت‌ها" subtitle="کنترل‌های ایمنی">
            <div className="grid gap-2 sm:grid-cols-2">
              <InfoRow label="نقش فعلی" value={me ? (me.role === "admin" ? "مدیر سیستم" : "کاربر عملیات") : "—"} />
              <InfoRow label="وضعیت دسترسی" value={isAdmin ? <Badge color="bg-emerald-50 text-emerald-700 ring-emerald-200">مجاز</Badge> : <Badge color="bg-rose-50 text-rose-700 ring-rose-200">غیرمجاز</Badge>} />
              <InfoRow label="تأیید مرحله اول" value="پیام هشدار و ادامه" />
              <InfoRow label="تأیید مرحله دوم" value="ورود عبارت DELETE" />
            </div>
          </Card>
        </>
      )}

      <Modal
        open={pickOpen}
        onClose={() => setPickOpen(false)}
        title="انتخاب بخش‌ها برای پاک‌سازی"
        subtitle="فقط بخش‌های علامت‌گذاری‌شده حذف می‌شوند"
        size="md"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setPickOpen(false)}>
              انصراف
            </button>
            <button
              className="btn-danger"
              disabled={!parts.length}
              onClick={() => {
                setPickOpen(false);
                start("selected", "پاک‌سازی اطلاعات انتخابی");
              }}
            >
              ادامه
            </button>
          </>
        }
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {PARTS.map((p) => (
            <label
              key={p.id}
              className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-xs transition ${
                parts.includes(p.id) ? "border-rose-300 bg-rose-50/60" : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="checkbox"
                checked={parts.includes(p.id)}
                onChange={(e) => setParts(e.target.checked ? [...parts, p.id] : parts.filter((x) => x !== p.id))}
              />
              {p.label}
            </label>
          ))}
        </div>
        <p className="mt-3 text-[11px] leading-5 text-slate-400">
          ترتیب حذف به‌صورت خودکار رعایت می‌شود. اگر بخشی به بخش دیگری وابسته باشد، سیستم پیام مناسب نمایش می‌دهد.
        </p>
      </Modal>

      <Modal
        open={step === 1 && !!target}
        onClose={() => setStep(0)}
        title="هشدار پاک‌سازی اطلاعات"
        size="sm"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setStep(0)}>
              انصراف
            </button>
            <button className="btn-danger" onClick={() => setStep(2)}>
              ادامه به تأیید نهایی
            </button>
          </>
        }
      >
        <div className="flex gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle size={22} />
          </div>
          <div>
            <p className="text-sm font-bold text-ink">{target?.label}</p>
            <p className="mt-2 text-xs leading-6 text-slate-600">
              آیا مطمئن هستید؟ این عملیات ممکن است باعث حذف اطلاعات شود و قابل بازگشت نیست.
            </p>
            <p className="mt-1 text-[11px] text-slate-400">در مرحله بعد باید عبارت DELETE را وارد کنید.</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={step === 2 && !!target}
        onClose={() => setStep(0)}
        title="تأیید نهایی پاک‌سازی"
        subtitle={target?.label}
        size="sm"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setStep(0)}>
              انصراف
            </button>
            <button className="btn-danger" onClick={doClear} disabled={busy || deleteText.trim() !== "DELETE"}>
              {busy ? "در حال پاک‌سازی…" : "پاک‌سازی نهایی"}
            </button>
          </>
        }
      >
        <div className="rounded-xl bg-rose-50 p-3 text-xs leading-6 text-rose-800">
          <p className="flex items-center gap-1 font-bold">
            <CheckCircle2 size={14} /> مرحله دوم تأیید
          </p>
          <p>برای جلوگیری از حذف تصادفی، عبارت زیر را دقیقاً وارد کنید:</p>
          <p className="mt-1 font-mono text-base font-bold tracking-[0.25em] text-rose-600">DELETE</p>
        </div>
        <label className="label mt-3">عبارت تأیید</label>
        <input
          className="input font-mono"
          dir="ltr"
          value={deleteText}
          onChange={(e) => setDeleteText(e.target.value)}
          placeholder="DELETE"
          autoFocus
        />
        {target?.scope === "all" && (
          <p className="mt-2 text-[11px] text-slate-400">
            پیشنهاد می‌شود پیش از ادامه، از دکمه «نسخه پشتیبان JSON» در بالای صفحه استفاده کنید.
          </p>
        )}
      </Modal>
    </div>
  );
}
