"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Analysis } from "@/lib/types";
import { TAG_META } from "@/lib/rules";
import { fmtTime } from "@/lib/utils";

const tooltipStyle = {
  background: "#11141b",
  border: "1px solid #1d212b",
  borderRadius: 12,
  fontSize: 12,
  color: "#e8eaee",
};

export function TimelineChart({ data }: { data: Analysis["timeline"] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="gReq" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8a909c" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#8a909c" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gThr" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff4d6d" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#ff4d6d" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#1d212b" vertical={false} />
        <XAxis dataKey="t" tickFormatter={(t) => fmtTime(t).slice(0, 5)} stroke="#555b66" fontSize={11} tickLine={false} axisLine={false} minTickGap={40} />
        <YAxis stroke="#555b66" fontSize={11} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(t) => `${fmtTime(Number(t))} UTC`} />
        <Area type="monotone" dataKey="requests" name="Requests" stroke="#8a909c" fill="url(#gReq)" strokeWidth={1.5} />
        <Area type="monotone" dataKey="threats" name="Threats" stroke="#ff4d6d" fill="url(#gThr)" strokeWidth={2} />
        <Area type="monotone" dataKey="anomalies" name="Anomalies" stroke="#c8ff2e" fill="transparent" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ThreatDonut({ data }: { data: Analysis["byTag"] }) {
  const total = data.reduce((a, b) => a + b.count, 0);
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={data} dataKey="count" nameKey="tag" innerRadius={62} outerRadius={90} paddingAngle={2} stroke="none">
            {data.map((d) => (
              <Cell key={d.tag} fill={TAG_META[d.tag].color} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [v, TAG_META[n as keyof typeof TAG_META]?.label ?? n]} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-semibold tabular-nums">{total}</span>
        <span className="label text-muted">threat hits</span>
      </div>
    </div>
  );
}

export function StatusBars({ data }: { data: Analysis["statuses"] }) {
  const color = (s: string) => (s.startsWith("5") ? "#ff4d6d" : s.startsWith("4") ? "#ff9f1c" : s.startsWith("3") ? "#38bdf8" : "#c8ff2e");
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data.slice(0, 8)} margin={{ top: 6, right: 0, left: -22, bottom: 0 }}>
        <CartesianGrid stroke="#1d212b" vertical={false} />
        <XAxis dataKey="status" stroke="#555b66" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis stroke="#555b66" fontSize={11} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#ffffff08" }} />
        <Bar dataKey="count" name="Requests" radius={[6, 6, 0, 0]}>
          {data.slice(0, 8).map((d) => (
            <Cell key={d.status} fill={color(d.status)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
