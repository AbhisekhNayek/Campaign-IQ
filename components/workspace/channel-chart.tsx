"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ChannelChart({
  data,
  count,
}: {
  data: { name: string; campaigns: number }[];
  count: number;
}) {
  return (
    <div className="chart count-chart">
      <ResponsiveContainer width="100%" height={222}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ left: 4, right: 20, top: 13, bottom: 2 }}
          accessibilityLayer
        >
          <CartesianGrid
            horizontal={false}
            stroke="var(--line)"
            strokeDasharray="3 4"
          />
          <XAxis
            type="number"
            allowDecimals={false}
            domain={[0, Math.max(...data.map((row) => row.campaigns))]}
            tickCount={Math.min(6, count + 1)}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={82}
            tick={{ fill: "var(--ink)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--hover)" }}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--line)",
              color: "var(--ink)",
            }}
            itemStyle={{ color: "var(--ink)" }}
          />
          <Bar
            name="Campaigns"
            dataKey="campaigns"
            fill="var(--chart-0)"
            barSize={15}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
