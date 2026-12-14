"use client";

import { faNum } from "@/lib/jalali";

export default function TimeInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const [hRaw, mRaw] = (value || "08:00").split(":").map((x) => Number(x));
  const h = Number.isFinite(hRaw) ? hRaw : 8;
  const m = Number.isFinite(mRaw) ? mRaw : 0;
  const emit = (hh: number, mm: number) => onChange(`${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
  return (
    <div className="grid grid-cols-2 gap-1.5">
      <select
        className="input num"
        value={h}
        disabled={disabled}
        aria-label="ساعت"
        onChange={(e) => emit(Number(e.target.value), m)}
      >
        {Array.from({ length: 24 }, (_, i) => i).map((i) => (
          <option key={i} value={i}>
            {faNum(String(i).padStart(2, "0"))}
          </option>
        ))}
      </select>
      <select
        className="input num"
        value={m}
        disabled={disabled}
        aria-label="دقیقه"
        onChange={(e) => emit(h, Number(e.target.value))}
      >
        {Array.from({ length: 60 }, (_, i) => i).map((i) => (
          <option key={i} value={i}>
            {faNum(String(i).padStart(2, "0"))}
          </option>
        ))}
      </select>
    </div>
  );
}
