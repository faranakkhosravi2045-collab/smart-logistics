import { faNum } from "./jalali";

const nf = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });

export function fmtNum(v: number | string | null | undefined, digits = 0): string {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "۰";
  if (digits === 1) return nf1.format(n);
  if (digits === 2) return nf2.format(n);
  return nf.format(n);
}

export function fmtMoney(v: number | string | null | undefined, unit = "تومان"): string {
  return `${nf.format(Number(v ?? 0))} ${unit}`;
}

export function fmtKm(v: number | string | null | undefined, digits = 1): string {
  return `${fmtNum(v, digits)} کیلومتر`;
}

export function fmtDuration(minutes: number | string | null | undefined): string {
  const m = Math.round(Number(minutes ?? 0));
  if (m < 60) return `${faNum(m)} دقیقه`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (mm === 0) return `${faNum(h)} ساعت`;
  return `${faNum(h)} ساعت و ${faNum(mm)} دقیقه`;
}

export function fmtPercent(v: number | string | null | undefined, digits = 1): string {
  return `${fmtNum(v, digits)}٪`;
}

export function fmtWeight(v: number | string | null | undefined): string {
  const n = Number(v ?? 0);
  return n >= 1000 ? `${fmtNum(n / 1000, 2)} تن` : `${fmtNum(n, 1)} کیلوگرم`;
}

export function fmtVolume(v: number | string | null | undefined): string {
  return `${fmtNum(v, 2)} متر مکعب`;
}

export function fmtClockMinutes(v: number): string {
  const m = Math.round(v) % 1440;
  return faNum(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  registered: "ثبت‌شده",
  pending: "در انتظار تأیید",
  approved: "تأییدشده",
  ready: "آماده ارسال",
  shipping: "در حال ارسال",
  delivered: "تحویل‌شده",
  cancelled: "لغوشده",
};

export const ORDER_STATUS_COLOR: Record<string, string> = {
  registered: "bg-slate-100 text-slate-700 ring-slate-200",
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  approved: "bg-blue-50 text-blue-700 ring-blue-200",
  ready: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  shipping: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-200",
};

export const PRIORITY_LABEL: Record<string, string> = { high: "زیاد", normal: "متوسط", low: "کم" };
export const PRIORITY_COLOR: Record<string, string> = {
  high: "bg-rose-50 text-rose-700 ring-rose-200",
  normal: "bg-slate-100 text-slate-700 ring-slate-200",
  low: "bg-slate-50 text-slate-500 ring-slate-200",
};
