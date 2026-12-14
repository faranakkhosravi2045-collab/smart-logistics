import { NextRequest } from "next/server";

export class HttpError extends Error {
  status: number;
  extra?: Record<string, any>;
  constructor(status: number, message: string, extra?: Record<string, any>) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export function ok<T>(data: T, status = 200): Response {
  return Response.json({ ok: true, data }, { status });
}

export async function readJson(req: NextRequest | Request): Promise<any> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "بدنه درخواست معتبر نیست");
  }
}

export function getQuery(req: NextRequest | Request, key: string): string {
  const url = new URL(req.url);
  return url.searchParams.get(key) ?? "";
}

export async function guard(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e: any) {
    if (e instanceof HttpError) {
      return Response.json({ ok: false, message: e.message, ...(e.extra || {}) }, { status: e.status });
    }
    const msg = String(e?.message || e);
    if (msg.includes("23505")) {
      return Response.json({ ok: false, message: "این مقدار تکراری است؛ کد یا نام یکتا وارد کنید." }, { status: 409 });
    }
    if (msg.includes("23503")) {
      return Response.json({ ok: false, message: "این مورد به اطلاعات دیگری متصل است و قابل حذف نیست." }, { status: 409 });
    }
    console.error("[api]", e);
    return Response.json({ ok: false, message: "خطای داخلی سرور رخ داد." }, { status: 500 });
  }
}

export function num(v: any, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))));
  return Number.isFinite(n) ? n : fallback;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function round2(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}
