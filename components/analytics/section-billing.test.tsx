import React from "react";

import { render, screen, within } from "@/__tests__/test-utils";

import { SectionBilling } from "./section-billing";

import type { BillingSection } from "@/types/analytics";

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

/** Resolves a KpiCard's value via its own `border-l-4` wrapper, to avoid colliding with other on-screen text. */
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

const baseData: BillingSection = {
  kpis: {
    total_collected: 20000,
    total_outstanding: 5000,
    total_void: 200,
    total_subscribers: 40,
    collection_rate: 85,
    discrepancy_count: 0,
    fully_paid_count: 30,
  },
  monthly_trend: [
    {
      label: "Jun",
      paid_count: 30,
      unpaid_count: 5,
      void_count: 1,
      paid_amount: 15000,
      unpaid_amount: 2000,
      void_amount: 100,
      collection_rate: 85,
    },
  ],
  by_grade: [{ grade_level: "Grade 1", paid: 10, unpaid: 2, void: 0 }],
};

describe("SectionBilling", () => {
  it("renders the KPI values with peso formatting where applicable", () => {
    const { container } = render(<SectionBilling data={baseData} />);

    expect(kpiValue(container, "Collected")).toBe("₱20,000.00");
    expect(kpiValue(container, "Outstanding")).toBe("₱5,000.00");
    expect(kpiValue(container, "Void")).toBe("₱200.00");
    expect(kpiValue(container, "Subscribers")).toBe("40");
    expect(kpiValue(container, "Collection Rate")).toBe("85%");
    expect(kpiValue(container, "Discrepancies")).toBe("0");
    expect(kpiValue(container, "Fully Paid")).toBe("30");
  });

  it.each([
    [95, "success"],
    [80, "success"],
    [79, "warning"],
    [50, "warning"],
    [49, "danger"],
    [0, "danger"],
  ] as const)(
    "accents the Collection Rate KPI as %s%% -> %s",
    (rate, accent) => {
      const { container } = render(
        <SectionBilling
          data={{
            ...baseData,
            kpis: { ...baseData.kpis, collection_rate: rate },
          }}
        />,
      );
      const expectedClass =
        accent === "success"
          ? "border-green-500"
          : accent === "warning"
            ? "border-amber-500"
            : "border-red-500";
      expect(kpiAccentClass(container, "Collection Rate")).toContain(
        expectedClass,
      );
    },
  );

  it("accents Discrepancies as warning only when there is at least one", () => {
    const { container: zero } = render(
      <SectionBilling
        data={{ ...baseData, kpis: { ...baseData.kpis, discrepancy_count: 0 } }}
      />,
    );
    expect(kpiAccentClass(zero, "Discrepancies")).toContain("border-border");

    const { container: some } = render(
      <SectionBilling
        data={{ ...baseData, kpis: { ...baseData.kpis, discrepancy_count: 2 } }}
      />,
    );
    expect(kpiAccentClass(some, "Discrepancies")).toContain("border-amber-500");
  });

  it("passes the monthly trend into the stacked bar and the collection-rate area chart", () => {
    const { container } = render(<SectionBilling data={baseData} />);

    const barChart = container.querySelector('[data-chart="BarChart"]');
    const areaChart = container.querySelector('[data-chart="AreaChart"]');
    expect(JSON.parse(barChart!.getAttribute("data-points") as string)).toEqual(
      baseData.monthly_trend,
    );
    expect(
      JSON.parse(areaChart!.getAttribute("data-points") as string),
    ).toEqual(baseData.monthly_trend);
  });

  it("shows 'No data' instead of the by-grade table when by_grade is empty", () => {
    render(<SectionBilling data={{ ...baseData, by_grade: [] }} />);

    const card = screen.getByText("Payments by Grade").closest("div")!;
    expect(card.textContent).toContain("No data");
  });

  it("renders the by-grade table rows when by_grade is non-empty", () => {
    render(<SectionBilling data={baseData} />);

    const card = screen.getByText("Payments by Grade").closest("div")!;
    expect(within(card).getByText("Grade 1")).toBeInTheDocument();
    const row = screen.getByText("Grade 1").closest("tr")!;
    expect(within(row).getByText("10")).toBeInTheDocument();
    expect(within(row).getByText("2")).toBeInTheDocument();
    expect(within(row).getByText("0")).toBeInTheDocument();
  });
});
