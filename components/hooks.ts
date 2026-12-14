"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useApi<T = any>(url: string, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const version = useRef(0);

  const load = useCallback(async (silent = false) => {
    version.current += 1;
    const v = version.current;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      if (v !== version.current) return;
      if (res.status === 401 && typeof window !== "undefined") {
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (!res.ok) {
        setError(json.message || "خطا در دریافت اطلاعات");
        setData(null);
      } else {
        setData(json.data);
        setError("");
      }
    } catch {
      if (v === version.current) setError("ارتباط با سرور برقرار نشد");
    } finally {
      if (v === version.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: () => load() };
}

export async function api<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined") {
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
  }
  if (!res.ok) throw new Error(json.message || "عملیات ناموفق بود");
  return json.data as T;
}
