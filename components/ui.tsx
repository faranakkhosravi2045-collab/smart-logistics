"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, AlertTriangle, Loader2, ChevronRight, ChevronLeft, Inbox } from "lucide-react";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-black text-ink sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const TONES: Record<string, string> = {
  navy: "from-navy-900 to-navy-800",
  blue: "from-brand-700 to-brand-600",
  green: "from-success-700 to-success-600",
  amber: "from-amber-600 to-amber-500",
  rose: "from-rose-600 to-rose-500",
  slate: "from-slate-600 to-slate-500",
};

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "navy",
  valueClass,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon: React.ReactNode;
  tone?: keyof typeof TONES;
  valueClass?: string;
}) {
  return (
    <div className="card group relative overflow-hidden p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs">{label}</p>
          <p className={`num mt-1.5 break-words font-black leading-6 text-ink ${valueClass || "text-[15px] sm:text-base xl:text-lg"}`}>{value}</p>
          {sub && <div className="mt-1 text-[11px] text-slate-400">{sub}</div>}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${TONES[tone]} text-white shadow-sm`}
        >
          {icon}
        </div>
      </div>
      <div className={`absolute -bottom-6 -left-6 h-16 w-16 rounded-full bg-gradient-to-br ${TONES[tone]} opacity-10`} />
    </div>
  );
}

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = "",
  noPad,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPad?: boolean;
}) {
  return (
    <section className={`card ${noPad ? "" : "p-4 sm:p-5"} ${className}`}>
      {(title || actions) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-sm font-bold text-ink sm:text-base">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const sizes = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-2 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-navy-950/55 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={`anim-pop relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ${sizes[size]}`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-ink">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="بستن"
          >
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({
  open,
  title = "تأیید عملیات",
  message,
  confirmText = "تأیید",
  cancelText = "انصراف",
  onConfirm,
  onClose,
  danger = true,
  requireText,
}: {
  open: boolean;
  title?: string;
  message: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onClose: () => void;
  danger?: boolean;
  requireText?: string;
}) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!open) setText("");
  }, [open]);
  const blocked = !!requireText && text.trim() !== requireText;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            {cancelText}
          </button>
          <button
            className={danger ? "btn-danger" : "btn-primary"}
            disabled={blocked}
            onClick={() => {
              onConfirm();
            }}
          >
            {confirmText}
          </button>
        </>
      }
    >
      <div className="flex gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
          <AlertTriangle size={20} />
        </div>
        <div className="text-sm leading-7 text-slate-600">{message}</div>
      </div>
      {requireText && (
        <div className="mt-4">
          <label className="label">برای ادامه عبارت <span className="font-mono text-red-600">{requireText}</span> را وارد کنید</label>
          <input className="input font-mono" value={text} onChange={(e) => setText(e.target.value)} placeholder={requireText} />
        </div>
      )}
    </Modal>
  );
}

export function Badge({
  children,
  color = "bg-slate-100 text-slate-700 ring-slate-200",
}: {
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${color}`}>
      {children}
    </span>
  );
}

export function EmptyState({ title = "داده‌ای ثبت نشده است", hint, action }: { title?: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Inbox size={26} />
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-700">{title}</p>
        {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function Spinner({ label = "در حال بارگذاری" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
      <Loader2 size={20} className="animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
  className = "",
  required,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
  required?: boolean;
}) {
  return (
    <div className={className}>
      <label className="label">
        {label}
        {required && <span className="mr-1 text-rose-500">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            value === t.id ? "bg-white text-navy-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          {t.label}
          {typeof t.count === "number" && (
            <span className="num mr-1.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Pager({
  page,
  pages,
  onChange,
  total,
  pageSize,
}: {
  page: number;
  pages: number;
  onChange: (p: number) => void;
  total: number;
  pageSize: number;
}) {
  if (pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-1 pt-3 text-xs text-slate-500">
      <span className="num">
        {from} تا {to} از {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          aria-label="صفحه قبل"
        >
          <ChevronRight size={14} />
        </button>
        <span className="num px-2 font-semibold text-slate-600">
          {page} / {pages}
        </span>
        <button
          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          aria-label="صفحه بعد"
        >
          <ChevronLeft size={14} />
        </button>
      </div>
    </div>
  );
}

export function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 text-sm last:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="num font-semibold text-ink">{value}</span>
    </div>
  );
}
