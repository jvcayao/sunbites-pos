import React from "react";

import { render, screen, within } from "@/__tests__/test-utils";

import { SectionProfitability } from "./section-profitability";

import type { ProfitabilitySection } from "@/types/analytics";

jest.mock("recharts", () => {
  interface MockContainerProps {
    children?: React.ReactNode;
    data?: unknown;
  }
  interface MockLeafProps {
    dataKey?: string;
    name?: string;
    fill?: string;
    stroke?: string;
    children?: React.ReactNode;
  }

  const mockChart = (chartName: string) => {
    function MockChart({ children, data }: MockContainerProps) {
      return (
        <div data-chart={chartName} data-points={JSON.stringify(data ?? null)}>
          {children}
        </div>
      );
    }
    return MockChart;
  };

  const mockLeaf = (leafName: string) => {
    function MockLeaf({
      dataKey,
      name,
      fill,
      stroke,
      children,
    }: MockLeafProps) {
      return (
        <div
          data-leaf={leafName}
          data-datakey={dataKey ?? ""}
          data-name={name ?? ""}
          data-fill={fill ?? ""}
          data-stroke={stroke ?? ""}
        >
          {children}
        </div>
      );
    }
    return MockLeaf;
  };

  return {
    ResponsiveContainer: ({ children }: MockContainerProps) => <>{children}</>,
    ComposedChart: mockChart("ComposedChart"),
    BarChart: mockChart("BarChart"),
    AreaChart: mockChart("AreaChart"),
    PieChart: mockChart("PieChart"),
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    ReferenceLine: () => null,
    Bar: mockLeaf("Bar"),
    Line: mockLeaf("Line"),
    Area: mockLeaf("Area"),
    Cell: mockLeaf("Cell"),
    Pie: mockLeaf("Pie"),
  };
});

function kpiValue(container: HTMLElement, label: string): string | null {
  const card = within(container)
    .getAllByText(label)
    .map((el) => el.closest(".border-l-4"))
    .find((el): el is HTMLElement => el !== null);
  return card?.querySelector("p.text-2xl")?.textContent ?? null;
}

function kpiAccentClass(container: HTMLElement, label: string): string {
  const card = within(container)
    .getAllByText(label)
    .map((el) => el.closest(".border-l-4"))
    .find((el): el is HTMLElement => el !== null);
  return card?.className ?? "";
}

const baseData: ProfitabilitySection = {
  kpis: {
    total_revenue: 1062925,
    total_cogs: 1047615,
    gross_profit: 15310,
    gross_margin_pct: 1.4,
    total_waste_cost: 55855,
    total_restock_cost: 943630,
    shrinkage_total: 192100,
    items_missing_cost_count: 0,
  },
  shrinkage_breakdown: { waste: 55855, corrections: 136245 },
  items_missing_cost: [],
  monthly_trend: [
    {
      label: "June 2026",
      revenue: 120000,
      cogs: 118000,
      gross_profit: 2000,
      margin_pct: 1.7,
      waste_cost: 5500,
      restock_cost: 95000,
    },
  ],
  top_margin_items: [
    { name: "Spaghetti", revenue: 12000, cogs: 4000, margin_pct: 66.7 },
  ],
  lowest_margin_items: [
    { name: "Pancit", revenue: 8000, cogs: 7900, margin_pct: 1.3 },
  ],
};

describe("SectionProfitability", () => {
  it("renders the plain KPI values", () => {
    const { container } = render(<SectionProfitability data={baseData} />);

    expect(kpiValue(container, "Total Revenue")).toBe("₱1,062,925.00");
    expect(kpiValue(container, "Total COGS")).toBe("₱1,047,615.00");
    expect(kpiValue(container, "Gross Profit")).toBe("₱15,310.00");
    expect(kpiValue(container, "Gross Margin")).toBe("1.4%");
    expect(kpiValue(container, "Total Waste Cost")).toBe("₱55,855.00");
    expect(kpiValue(container, "Total Restock Cost")).toBe("₱943,630.00");
    expect(kpiValue(container, "Shrinkage Total")).toBe("₱192,100.00");
    expect(kpiValue(container, "Items Missing Cost")).toBe("0");
  });

  it("accents Gross Profit as success when positive and danger when negative", () => {
    const { container: positive } = render(
      <SectionProfitability data={baseData} />,
    );
    expect(kpiAccentClass(positive, "Gross Profit")).toContain(
      "border-green-500",
    );

    const { container: negative } = render(
      <SectionProfitability
        data={{
          ...baseData,
          kpis: { ...baseData.kpis, gross_profit: -500 },
        }}
      />,
    );
    expect(kpiAccentClass(negative, "Gross Profit")).toContain(
      "border-red-500",
    );
  });

  it("shows the warning accent and lists item names when items_missing_cost_count > 0", () => {
    const { container } = render(
      <SectionProfitability
        data={{
          ...baseData,
          kpis: { ...baseData.kpis, items_missing_cost_count: 2 },
          items_missing_cost: [
            { id: 1, name: "Empanada" },
            { id: 2, name: "Siopao" },
          ],
        }}
      />,
    );

    expect(kpiAccentClass(container, "Items Missing Cost")).toContain(
      "border-amber-500",
    );
    expect(screen.getByText("Empanada")).toBeInTheDocument();
    expect(screen.getByText("Siopao")).toBeInTheDocument();
  });

  it("shows no warning state and no item list when items_missing_cost_count is 0", () => {
    const { container } = render(<SectionProfitability data={baseData} />);

    expect(kpiAccentClass(container, "Items Missing Cost")).toContain(
      "border-border",
    );
    expect(
      screen.queryByText("Items Missing Cost Data"),
    ).not.toBeInTheDocument();
  });

  it("shows 'No data' instead of the monthly trend chart when it is empty", () => {
    render(<SectionProfitability data={{ ...baseData, monthly_trend: [] }} />);

    const card = screen
      .getByText("Revenue, COGS & Margin Trend")
      .closest("div")!;
    expect(card.textContent).toContain("No data");
  });

  it("passes monthly_trend data into the chart when non-empty", () => {
    const { container } = render(<SectionProfitability data={baseData} />);

    const chart = container.querySelector('[data-chart="ComposedChart"]');
    expect(chart).not.toBeNull();
    expect(
      JSON.parse(chart!.getAttribute("data-points") as string),
    ).toEqual(baseData.monthly_trend);
  });

  it("shows 'No data' instead of the top-margin chart when it is empty", () => {
    render(
      <SectionProfitability data={{ ...baseData, top_margin_items: [] }} />,
    );

    const card = screen.getByText("Top Margin Items").closest("div")!;
    expect(card.textContent).toContain("No data");
  });

  it("shows 'No data' instead of the lowest-margin chart when it is empty", () => {
    render(
      <SectionProfitability
        data={{ ...baseData, lowest_margin_items: [] }}
      />,
    );

    const card = screen.getByText("Lowest Margin Items").closest("div")!;
    expect(card.textContent).toContain("No data");
  });

  it("passes top_margin_items and lowest_margin_items data into their charts", () => {
    const { container } = render(<SectionProfitability data={baseData} />);

    const charts = container.querySelectorAll('[data-chart="BarChart"]');
    const topChart = Array.from(charts).find((c) =>
      (c.getAttribute("data-points") ?? "").includes("Spaghetti"),
    );
    const lowestChart = Array.from(charts).find((c) =>
      (c.getAttribute("data-points") ?? "").includes("Pancit"),
    );
    expect(topChart).toBeDefined();
    expect(lowestChart).toBeDefined();
    expect(
      JSON.parse(topChart!.getAttribute("data-points") as string),
    ).toEqual(baseData.top_margin_items);
    expect(
      JSON.parse(lowestChart!.getAttribute("data-points") as string),
    ).toEqual(baseData.lowest_margin_items);
  });
});
