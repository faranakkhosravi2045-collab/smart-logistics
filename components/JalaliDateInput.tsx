"use client";

import { useEffect, useState } from "react";
import { toJalaali, toGregorian, jalaaliMonthLength } from "jalaali-js";
import { JALALI_MONTHS, faNum } from "@/lib/jalali";

export default function JalaliDateInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (iso: string) => void;
  disabled?: boolean;
}) {
  const nowJ = toJalaali(...parseIso(new Date().toISOString()));
  const initial = value ? toJalaali(...parseIso(value)) : null;
  const [jy, setJy] = useState(initial?.jy || nowJ.jy);
  const [jm, setJm] = useState(initial?.jm || nowJ.jm);
  const [jd, setJd] = useState(initial?.jd || nowJ.jd);

  useEffect(() => {
    if (value) {
      const p = parseIso(value);
      const j = toJalaali(p[0], p[1], p[2]);
      setJy(j.jy);
      setJm(j.jm);
      setJd(j.jd);
    }
  }, [value]);

  const days = jalaaliMonthLength(jy, jm);
  const years = Array.from({ length: 15 }, (_, i) => 1396 + i);

  const emit = (y: number, m: number, d: number) => {
    const maxD = jalaaliMonthLength(y, m);
    const day = Math.min(d, maxD);
    const g = toGregorian(y, m, day);
    onChange(`${g.gy}-${String(g.gm).padStart(2, "0")}-${String(g.gd).padStart(2, "0")}`);
  };

  if (!value) {
    return (
      <button
        type="button"
        className="input flex items-center justify-between text-slate-400"
        onClick={() => emit(jy, jm, jd)}
      >
        <span>انتخاب تاریخ (شمسی)</span>
        <span className="num text-[10px] text-slate-300">اختیاری</span>
      </button>
    );
  }

  return (
    <div className="relative grid grid-cols-3 gap-1.5">
      <select
        className="input"
        value={jy}
        disabled={disabled}
        onChange={(e) => {
          const y = Number(e.target.value);
          setJy(y);
          emit(y, jm, jd);
        }}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {faNum(y)}
          </option>
        ))}
      </select>
      <select
        className="input"
        value={jm}
        disabled={disabled}
        onChange={(e) => {
          const m = Number(e.target.value);
          setJm(m);
          emit(jy, m, jd);
        }}
      >
        {JALALI_MONTHS.map((m, i) => (
          <option key={i + 1} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select
        className="input"
        value={Math.min(jd, days)}
        disabled={disabled}
        onChange={(e) => {
          const d = Number(e.target.value);
          setJd(d);
          emit(jy, jm, d);
        }}
      >
        {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>
            {faNum(d)}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => onChange("")}
        className="absolute -left-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-300 text-[9px] text-white hover:bg-rose-500"
        aria-label="پاک کردن تاریخ"
      >
        ×
      </button>
    </div>
  );
}

function parseIso(value: string): [number, number, number] {
  const [y, m, d] = value.split("-").map(Number);
  return [y || 2026, m || 1, d || 1];
}
