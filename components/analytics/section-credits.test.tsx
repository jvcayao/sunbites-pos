import React from "react";

import { render, screen, within } from "@/__tests__/test-utils";

import { SectionCredits } from "./section-credits";

import type { CreditsSection } from "@/types/analytics";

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

const baseData: CreditsSection = {
  kpis: {
    total_credit_balance: 5000,
    students_on_credit: 10,
    avg_credit_per_student: 500,
    near_limit_count: 2,
  },
  distribution: [
    { range: "₱1–₱100", count: 5 },
    { range: "₱101–₱200", count: 3 },
  ],
};

describe("SectionCredits", () => {
  it("renders the KPI values with peso formatting where applicable", () => {
    const { container } = render(<SectionCredits data={baseData} />);

    expect(kpiValue(container, "Total Credit Balance")).toBe("₱5,000.00");
    expect(kpiValue(container, "Students on Credit")).toBe("10");
    expect(kpiValue(container, "Avg Credit / Student")).toBe("₱500.00");
    // creditLimit (300) * 0.8 = 240
    expect(kpiValue(container, "Near Limit (≥₱240)")).toBe("2");
  });

  it("accents Students on Credit as warning only when greater than zero", () => {
    const { container: zero } = render(
      <SectionCredits
        data={{
          ...baseData,
          kpis: { ...baseData.kpis, students_on_credit: 0 },
        }}
      />,
    );
    expect(kpiAccentClass(zero, "Students on Credit")).toContain(
      "border-border",
    );

    const { container: some } = render(<SectionCredits data={baseData} />);
    expect(kpiAccentClass(some, "Students on Credit")).toContain(
      "border-amber-500",
    );
  });

  it("accents Near Limit as danger only when greater than zero", () => {
    const { container: zero } = render(
      <SectionCredits
        data={{ ...baseData, kpis: { ...baseData.kpis, near_limit_count: 0 } }}
      />,
    );
    expect(kpiAccentClass(zero, "Near Limit (≥₱240)")).toContain(
      "border-border",
    );

    const { container: some } = render(<SectionCredits data={baseData} />);
    expect(kpiAccentClass(some, "Near Limit (≥₱240)")).toContain(
      "border-red-500",
    );
  });

  it("shows the no-students message instead of the chart when distribution is empty", () => {
    render(<SectionCredits data={{ ...baseData, distribution: [] }} />);

    expect(
      screen.getByText("No students currently on credit"),
    ).toBeInTheDocument();
  });

  it("passes the distribution into the bar chart and legend, coloring by known range", () => {
    const { container } = render(<SectionCredits data={baseData} />);

    const chart = container.querySelector('[data-chart="BarChart"]');
    expect(JSON.parse(chart!.getAttribute("data-points") as string)).toEqual(
      baseData.distribution,
    );

    const cells = container.querySelectorAll('[data-leaf="Cell"]');
    expect(cells).toHaveLength(2);
    expect(cells[0].getAttribute("data-fill")).toBe("#10b981"); // ₱1–₱100
    expect(cells[1].getAttribute("data-fill")).toBe("#f59e0b"); // ₱101–₱200

    expect(screen.getByText("₱1–₱100")).toBeInTheDocument();
    expect(screen.getByText("₱101–₱200")).toBeInTheDocument();
  });

  it("falls back to gray for a range not in the known color map", () => {
    const { container } = render(
      <SectionCredits
        data={{ ...baseData, distribution: [{ range: "Unknown", count: 1 }] }}
      />,
    );

    const cell = container.querySelector('[data-leaf="Cell"]');
    expect(cell?.getAttribute("data-fill")).toBe("#6b7280");
  });
});
