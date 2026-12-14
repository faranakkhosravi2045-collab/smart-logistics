"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  Cell,
} from "recharts";
import { fmtMoney, fmtNum } from "@/lib/format";

const C = {
  navy: "#1b5fbf",
  green: "#0f9d76",
  slate: "#94a3b8",
  amber: "#f59e0b",
  red: "#ef4444",
};

function Tip({ active, payload, label, money }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-bold text-slate-700">{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} className="flex items-center gap-2 text-slate-600">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />
          <span>{p.name}:</span>
          <span className="num font-semibold text-ink">{money ? fmtMoney(p.value) : fmtNum(p.value, 1)}</span>
        </p>
      ))}
    </div>
  );
}

const axisStyle = { fontSize: 11, fill: "#64748b" };

export function CompareCostChart({ data }: { data: { name: string; baseline: number; optimized: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={270}>
      <BarChart data={data} margin={{ top: 8, left: 8, right: 8 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={70} tickFormatter={(v) => fmtNum(v / 1000, 0)} />
        <Tooltip content={<Tip money />} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="baseline" name="هزینه واقعی" fill={C.slate} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
        <Bar dataKey="optimized" name="هزینه بهینه" fill={C.green} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CostTrendChart({ data }: { data: { label: string; cost: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={270}>
      <AreaChart data={data} margin={{ top: 8, left: 8, right: 8 }}>
        <defs>
          <linearGradient id="costFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={C.navy} stopOpacity={0.25} />
            <stop offset="95%" stopColor={C.navy} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={70} tickFormatter={(v) => fmtNum(v / 1000, 0)} />
        <Tooltip content={<Tip money />} />
        <Area type="monotone" dataKey="cost" name="هزینه ارسال" stroke={C.navy} strokeWidth={2.5} fill="url(#costFill)"  isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function OrdersTrendChart({ data }: { data: { label: string; orders: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={270}>
      <BarChart data={data} margin={{ top: 8, left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
        <Tooltip content={<Tip />} />
        <Bar dataKey="orders" name="تعداد سفارش" fill={C.navy} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FleetDistanceChart({ data }: { data: { name: string; distance: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, left: 8, right: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" horizontal={false} />
        <XAxis type="number" tick={axisStyle} axisLine={false} tickLine={false} />
        <YAxis dataKey="name" type="category" tick={axisStyle} axisLine={false} tickLine={false} width={110} />
        <Tooltip content={<Tip />} />
        <Bar dataKey="distance" name="مسافت (کیلومتر)" fill={C.navy} radius={[0, 6, 6, 0]}  isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FleetTripsChart({ data }: { data: { name: string; trips: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} allowDecimals={false} width={40} />
        <Tooltip content={<Tip />} />
        <Bar dataKey="trips" name="تعداد سفر" fill={C.green} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FlowChart({ data }: { data: { label: string; inbound: number; outbound: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={270}>
      <BarChart data={data} margin={{ top: 8, left: 8, right: 8 }} barGap={2}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="label" tick={axisStyle} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={40} />
        <Tooltip content={<Tip />} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="inbound" name="ورود کالا" fill={C.green} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
        <Bar dataKey="outbound" name="خروج کالا" fill={C.amber} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CapacityChart({ data }: { data: { name: string; weightPct: number; volumePct: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, left: 8, right: 8 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} unit="%" width={40} />
        <Tooltip content={<Tip />} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="weightPct" name="ظرفیت وزنی" fill={C.navy} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
        <Bar dataKey="volumePct" name="ظرفیت حجمی" fill={C.amber} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ScenarioChart({
  data,
}: {
  data: { name: string; cost: number; duration: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} />
        <YAxis
          yAxisId="cost"
          tick={axisStyle}
          axisLine={false}
          tickLine={false}
          width={70}
          tickFormatter={(v) => fmtNum(v / 1000, 0)}
        />
        <YAxis yAxisId="time" orientation="right" tick={axisStyle} axisLine={false} tickLine={false} width={40} />
        <Tooltip content={<Tip money />} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar yAxisId="cost" dataKey="cost" name="هزینه (تومان)" fill={C.navy} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
        <Bar yAxisId="time" dataKey="duration" name="زمان (دقیقه)" fill={C.green} radius={[6, 6, 0, 0]}  isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StatusDonut({ data }: { data: { name: string; value: number }[] }) {
  const colors = [C.navy, C.green, C.amber, C.slate, C.red, "#8b5cf6", "#06b6d4"];
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, left: 8, right: 20 }}>
        <XAxis type="number" hide />
        <YAxis dataKey="name" type="category" tick={axisStyle} axisLine={false} tickLine={false} width={100} />
        <Tooltip content={<Tip />} />
        <Bar dataKey="value" radius={[0, 6, 6, 0]} isAnimationActive={false}>
          {data.map((_, i) => (
            <Cell key={i} fill={colors[i % colors.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CostKindsChart({ data }: { data: { name: string; value: number; color: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 12, left: 8, right: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
        <XAxis dataKey="name" tick={axisStyle} axisLine={false} tickLine={false} />
        <YAxis tick={axisStyle} axisLine={false} tickLine={false} width={70} tickFormatter={(v) => fmtNum(v / 1000, 0)} />
        <Tooltip content={<Tip money />} />
        <Bar dataKey="value" name="هزینه" radius={[8, 8, 0, 0]} isAnimationActive={false}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
