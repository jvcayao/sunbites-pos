import React from "react";

import { render, screen, within } from "@/__tests__/test-utils";

import { SectionInventory } from "./section-inventory";

import type { InventorySection } from "@/types/analytics";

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

const baseData: InventorySection = {
  kpis: {
    total_items: 80,
    low_stock_count: 2,
    out_of_stock_count: 0,
    most_restocked_item: "Rice",
    most_restocked_count: 12,
  },
  top_consumed: [{ name: "Rice", quantity: 50, unit: "kg" }],
  stock_events: [{ label: "Jun", low_events: 2, out_events: 0 }],
};

describe("SectionInventory", () => {
  it("renders the plain KPI values", () => {
    const { container } = render(<SectionInventory data={baseData} />);

    expect(kpiValue(container, "Total Items")).toBe("80");
    expect(kpiValue(container, "Low Stock")).toBe("2");
    expect(kpiValue(container, "Out of Stock")).toBe("0");
    expect(kpiValue(container, "Most Restocked")).toBe("Rice");
  });

  it("shows the restocked count as the Most Restocked sub-line when there is a most-restocked item", () => {
    render(<SectionInventory data={baseData} />);

    expect(screen.getByText("12× restocked")).toBeInTheDocument();
  });

  it("shows an em-dash and no sub-line when there is no most-restocked item", () => {
    const { container } = render(
      <SectionInventory
        data={{
          ...baseData,
          kpis: {
            ...baseData.kpis,
            most_restocked_item: null,
            most_restocked_count: 0,
          },
        }}
      />,
    );

    expect(kpiValue(container, "Most Restocked")).toBe("—");
    expect(screen.queryByText(/restocked$/)).not.toBeInTheDocument();
  });

  it("accents Low Stock and Out of Stock only when their counts are greater than zero", () => {
    const { container } = render(<SectionInventory data={baseData} />);

    expect(kpiAccentClass(container, "Low Stock")).toContain(
      "border-amber-500",
    );
    expect(kpiAccentClass(container, "Out of Stock")).toContain(
      "border-border",
    );

    const { container: outOfStock } = render(
      <SectionInventory
        data={{
          ...baseData,
          kpis: { ...baseData.kpis, out_of_stock_count: 3 },
        }}
      />,
    );
    expect(kpiAccentClass(outOfStock, "Out of Stock")).toContain(
      "border-red-500",
    );
  });

  it("shows 'No data' instead of the top-consumed chart when it is empty", () => {
    render(<SectionInventory data={{ ...baseData, top_consumed: [] }} />);

    const card = screen.getByText("Top Consumed Items").closest("div")!;
    expect(card.textContent).toContain("No data");
  });

  it("passes top_consumed data into the chart when non-empty", () => {
    const { container } = render(<SectionInventory data={baseData} />);

    const charts = container.querySelectorAll('[data-chart="BarChart"]');
    const topConsumedChart = Array.from(charts).find((c) =>
      (c.getAttribute("data-points") ?? "").includes("Rice"),
    );
    expect(topConsumedChart).toBeDefined();
    expect(
      JSON.parse(topConsumedChart!.getAttribute("data-points") as string),
    ).toEqual(baseData.top_consumed);
  });

  it("shows 'No data' instead of the stock-events chart when it is empty", () => {
    render(<SectionInventory data={{ ...baseData, stock_events: [] }} />);

    const card = screen.getByText("Stock Events (Low / Out)").closest("div")!;
    expect(card.textContent).toContain("No data");
  });

  it("passes stock_events data into the chart when non-empty", () => {
    const { container } = render(<SectionInventory data={baseData} />);

    const charts = container.querySelectorAll('[data-chart="BarChart"]');
    const stockEventsChart = Array.from(charts).find((c) =>
      (c.getAttribute("data-points") ?? "").includes("low_events"),
    );
    expect(stockEventsChart).toBeDefined();
    expect(
      JSON.parse(stockEventsChart!.getAttribute("data-points") as string),
    ).toEqual(baseData.stock_events);
  });
});
