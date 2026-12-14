import { toJalaali, toGregorian, isValidJalaaliDate } from "jalaali-js";

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function faNum(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

export function enNum(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export interface TehranParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function tehranParts(input: Date | string | number): TehranParts {
  const d = input instanceof Date ? input : new Date(input);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

export function toJalaliDate(input: Date | string | number) {
  const p = tehranParts(input);
  return toJalaali(p.year, p.month, p.day);
}

export function formatJalaliDate(input: Date | string | number): string {
  const j = toJalaliDate(input);
  return faNum(
    `${String(j.jy).padStart(4, "0")}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`
  );
}

export function formatJalaliDateTime(input: Date | string | number): string {
  const p = tehranParts(input);
  const j = toJalaali(p.year, p.month, p.day);
  return faNum(
    `${String(j.jy).padStart(4, "0")}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")} - ساعت ${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`
  );
}

export function formatJalaliTime(input: Date | string | number): string {
  const p = tehranParts(input);
  return faNum(`${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`);
}

export function formatJalaliLong(input: Date | string | number): string {
  const j = toJalaliDate(input);
  return faNum(`${j.jd} ${JALALI_MONTHS[j.jm - 1]} ${j.jy}`);
}

/** "1404/09/19" (Persian or Latin digits) -> "2025-12-10" */
export function jalaliToIsoDate(value: string): string | null {
  const clean = enNum(value.trim()).replace(/-/g, "/");
  const [jy, jm, jd] = clean.split("/").map((x) => Number(x));
  if (!jy || !jm || !jd) return null;
  if (!isValidJalaaliDate(jy, jm, jd)) return null;
  const g = toGregorian(jy, jm, jd);
  return `${g.gy}-${String(g.gm).padStart(2, "0")}-${String(g.gd).padStart(2, "0")}`;
}

export function todayJalali(): string {
  const j = toJalaliDate(new Date());
  return faNum(`${j.jy}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`);
}

export function jalaliMonthKey(input: Date | string): string {
  const j = toJalaliDate(input);
  return `${j.jy}/${String(j.jm).padStart(2, "0")}`;
}

export function formatIsoDateJalali(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  const j = toJalaali(y, m, d);
  return faNum(`${String(j.jy).padStart(4, "0")}/${String(j.jm).padStart(2, "0")}/${String(j.jd).padStart(2, "0")}`);
}
