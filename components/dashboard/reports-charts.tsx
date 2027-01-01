"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { formatAxis, formatCurrency } from "@/lib/utils";

interface Props {
  daily: { day: string; amount: number }[];
  month: string;
}

export function ReportsCharts({ daily, month }: Props) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={daily} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis
          dataKey="day"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11, fill: "#4b5563" }}
          interval="preserveStartEnd"
          minTickGap={12}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11, fill: "#4b5563" }}
          tickFormatter={formatAxis}
          width={48}
        />
        <Tooltip
          labelFormatter={(day) => `${day} ${month}`}
          formatter={(v) => [formatCurrency(Number(v)), "Spent"]}
          contentStyle={{
            border: "none", borderRadius: "10px",
            boxShadow: "0 4px 24px rgba(0,0,0,0.10)", fontSize: "13px",
          }}
          cursor={{ fill: "#f1f5f9" }}
        />
        <Bar dataKey="amount" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={24} />
      </BarChart>
    </ResponsiveContainer>
  );
}
