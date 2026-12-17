import React from "react";

import { render, screen } from "@/__tests__/test-utils";

import { SectionSales } from "./section-sales";

import type { SalesSection } from "@/types/analytics";

/**
 * recharts' ResponsiveContainer needs ResizeObserver, which jsdom doesn't
 * implement. Replace the chart primitives with inspectable stand-ins:
 * wrappers render their children (and, where the real component takes a
 * `data` prop, expose it as a `data-points` JSON attribute); leaves render
 * their `dataKey`/`name`/`fill`/`stroke` props as data-* attributes.
 */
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
  interface MockPieProps extends MockContainerProps {
    dataKey?: string;
    nameKey?: string;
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
    Pie: ({ data, dataKey, nameKey, children }: MockPieProps) => (
      <div
        data-leaf="Pie"
        data-datakey={dataKey ?? ""}
        data-namekey={nameKey ?? ""}
        data-points={JSON.stringify(data ?? null)}
      >
        {children}
      </div>
    ),
  };
});

const baseData: SalesSection = {
  kpis: {
    total_revenue: 15000,
    total_orders: 120,
    avg_order_value: 125.5,
    total_discounts: 300,
    net_revenue: 14700,
  },
  revenue_trend: [
    { label: "Jun", revenue: 5000, orders: 40 },
    { label: "Jul", revenue: 10000, orders: 80 },
  ],
  payment_methods: [
    { method: "cash", count: 70, amount: 9000 },
    { method: "gcash", count: 50, amount: 6000 },
  ],
  top_items: [{ name: "Rice Meal", quantity: 200 }],
  peak_hours: [
    { hour: "11am", avg_orders: 20 },
    { hour: "12pm", avg_orders: 35 },
  ],
};

describe("SectionSales", () => {
  it("renders the KPI values with peso formatting", () => {
    render(<SectionSales data={baseData} />);

    expect(screen.getByText("₱15,000.00")).toBeInTheDocument(); // Total Revenue
    expect(screen.getByText("₱14,700.00")).toBeInTheDocument(); // Net Revenue
    expect(screen.getByText("120")).toBeInTheDocument(); // Total Orders
    expect(screen.getByText("₱125.50")).toBeInTheDocument(); // Avg Order Value
    expect(screen.getByText("₱300.00")).toBeInTheDocument(); // Total Discounts
  });

  it("passes the revenue trend data into the revenue/orders chart", () => {
    const { container } = render(<SectionSales data={baseData} />);

    const chart = container.querySelector('[data-chart="ComposedChart"]');
    expect(chart).not.toBeNull();
    expect(JSON.parse(chart!.getAttribute("data-points") as string)).toEqual(
      baseData.revenue_trend,
    );
  });

  it("renders the payment methods legend with raw (lowercase) method names and counts", () => {
    render(<SectionSales data={baseData} />);

    expect(screen.getByText("cash")).toBeInTheDocument();
    expect(screen.getByText("gcash")).toBeInTheDocument();
    expect(screen.getByText("70")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
  });

  it("shows 'No data' instead of the donut when payment_methods is empty", () => {
    render(<SectionSales data={{ ...baseData, payment_methods: [] }} />);

    const paymentCard = screen.getByText("Payment Methods").closest("div")!;
    expect(paymentCard.textContent).toContain("No data");
  });

  it("shows 'No data' instead of the bar chart when top_items is empty", () => {
    render(<SectionSales data={{ ...baseData, top_items: [] }} />);

    const topItemsCard = screen
      .getByText("Top Items by Quantity")
      .closest("div")!;
    expect(topItemsCard.textContent).toContain("No data");
  });

  it("renders the top items chart with data when top_items is non-empty", () => {
    const { container } = render(<SectionSales data={baseData} />);

    const charts = container.querySelectorAll('[data-chart="BarChart"]');
    const topItemsChart = Array.from(charts).find((c) =>
      (c.getAttribute("data-points") ?? "").includes("Rice Meal"),
    );
    expect(topItemsChart).toBeDefined();
    expect(
      JSON.parse(topItemsChart!.getAttribute("data-points") as string),
    ).toEqual(baseData.top_items);
  });

  it("highlights the peak hour with the highest average orders in amber, others in blue", () => {
    render(<SectionSales data={baseData} />);

    const peakCard = screen
      .getByText("Peak Hours (avg orders/day)")
      .closest("div")!;
    const cells = Array.from(peakCard.querySelectorAll('[data-leaf="Cell"]'));
    expect(cells).toHaveLength(2);
    // Data order is [20 (11am), 35 (12pm)]; 35 is the max, so the second
    // Cell gets the amber highlight and the first stays the default blue.
    expect(cells[0].getAttribute("data-fill")).toBe("#3b82f6");
    expect(cells[1].getAttribute("data-fill")).toBe("#f59e0b");
  });
});
