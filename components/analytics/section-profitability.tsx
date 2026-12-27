"use client";

import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
} from "recharts";

import { KpiCard } from "./kpi-card";
import { SectionWrapper } from "./section-wrapper";

import { formatPeso } from "@/lib/format";

import type { ProfitabilitySection } from "@/types/analytics";

interface Props {
  data: ProfitabilitySection;
}

export function SectionProfitability({ data }: Props) {
  const {
    kpis,
    items_missing_cost,
    monthly_trend,
    top_margin_items,
    lowest_margin_items,
  } = data;

  return (
    <SectionWrapper title="Profitability">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
        <KpiCard label="Total Revenue" value={formatPeso(kpis.total_revenue)} />
        <KpiCard label="Total COGS" value={formatPeso(kpis.total_cogs)} />
        <KpiCard
          label="Gross Profit"
          value={formatPeso(kpis.gross_profit)}
          accent={kpis.gross_profit >= 0 ? "success" : "danger"}
        />
        <KpiCard label="Gross Margin" value={`${kpis.gross_margin_pct}%`} />
        <KpiCard
          label="Total Waste Cost"
          value={formatPeso(kpis.total_waste_cost)}
        />
        <KpiCard
          label="Total Restock Cost"
          value={formatPeso(kpis.total_restock_cost)}
        />
        <KpiCard
          label="Shrinkage Total"
          value={formatPeso(kpis.shrinkage_total)}
        />
        <KpiCard
          label="Items Missing Cost"
          value={kpis.items_missing_cost_count}
          accent={kpis.items_missing_cost_count > 0 ? "warning" : "default"}
        />
      </div>

      {/* Missing-cost item names */}
      {kpis.items_missing_cost_count > 0 && (
        <div className="rounded-xl border border-amber-500 bg-card p-4">
          <p className="mb-2 text-sm font-semibold">
            Items Missing Cost Data
          </p>
          <ul className="space-y-1">
            {items_missing_cost.map((item) => (
              <li key={item.id} className="text-muted-foreground text-sm">
                {item.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Monthly revenue / COGS / margin trend */}
        <div className="rounded-xl border bg-card p-5 lg:col-span-2">
          <p className="mb-4 text-sm font-semibold">
            Revenue, COGS &amp; Margin Trend
          </p>
          {monthly_trend.length === 0 ? (
            <p className="text-muted-foreground py-16 text-center text-sm">
              No data
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <ComposedChart data={monthly_trend}>
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  yAxisId="amt"
                  orientation="left"
                  tickFormatter={(v) => `₱${(v / 1000).toFixed(0)}k`}
                  tick={{ fontSize: 11 }}
                  width={52}
                />
                <YAxis
                  yAxisId="pct"
                  orientation="right"
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11 }}
                  width={40}
                />
                <Tooltip
                  formatter={(v, name) =>
                    name === "margin_pct"
                      ? [`${v}%`, "Margin %"]
                      : [
                          formatPeso(v as number),
                          name === "revenue" ? "Revenue" : "COGS",
                        ]
                  }
                />
                <Bar
                  yAxisId="amt"
                  dataKey="revenue"
                  fill="#3b82f6"
                  radius={[4, 4, 0, 0]}
                  name="revenue"
                />
                <Bar
                  yAxisId="amt"
                  dataKey="cogs"
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                  name="cogs"
                />
                <Line
                  yAxisId="pct"
                  dataKey="margin_pct"
                  stroke="#10b981"
                  strokeWidth={2}
                  name="margin_pct"
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top margin items */}
        <div className="rounded-xl border bg-card p-5">
          <p className="mb-4 text-sm font-semibold">Top Margin Items</p>
          {top_margin_items.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              No data
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart layout="vertical" data={top_margin_items}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  width={100}
                />
                <Tooltip formatter={(v) => [`${v}%`, "Margin"]} />
                <Bar dataKey="margin_pct" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Lowest margin items */}
        <div className="rounded-xl border bg-card p-5">
          <p className="mb-4 text-sm font-semibold">Lowest Margin Items</p>
          {lowest_margin_items.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              No data
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart layout="vertical" data={lowest_margin_items}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  width={100}
                />
                <Tooltip formatter={(v) => [`${v}%`, "Margin"]} />
                <Bar dataKey="margin_pct" fill="#ef4444" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </SectionWrapper>
  );
}
