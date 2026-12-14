"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";
interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

const ToastContext = createContext<(message: string, type?: ToastType) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((message: string, type: ToastType = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 left-4 z-[90] flex flex-col gap-2" style={{ width: "min(92vw, 380px)" }}>
        {toasts.map((t) => (
          <div
            key={t.id}
            className="anim-pop pointer-events-auto flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm shadow-xl"
          >
            <span className="mt-0.5 shrink-0">
              {t.type === "success" && <CheckCircle2 size={18} className="text-success-600" />}
              {t.type === "error" && <AlertCircle size={18} className="text-rose-600" />}
              {t.type === "info" && <Info size={18} className="text-brand-600" />}
            </span>
            <span className="flex-1 text-slate-700">{t.message}</span>
            <button
              className="text-slate-300 hover:text-slate-500"
              onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}
              aria-label="بستن"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
