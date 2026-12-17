import React from "react";

import { render, screen, within } from "@/__tests__/test-utils";

import { SectionStudents } from "./section-students";

import type { StudentsSection } from "@/types/analytics";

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

const baseData: StudentsSection = {
  kpis: {
    total_students: 50,
    enrolled: 45,
    subscription_count: 30,
    non_subscription_count: 15,
    new_enrollments: 5,
    subscription_upgrades: 3,
    subscription_downgrades: 1,
  },
  by_grade: [{ grade_level: "Grade 1", enrolled: 10 }],
  switch_trend: [
    { label: "Jun", upgrades: 2, downgrades: 0 },
    { label: "Jul", upgrades: 1, downgrades: 1 },
  ],
};

/**
 * A KpiCard's label text can collide with other on-screen text (e.g. this
 * section's "Subscription" KPI label vs. its type-distribution legend
 * entry), so resolve the value via the KpiCard's own `border-l-4` wrapper
 * rather than a plain `closest("div")`.
 */
function kpiValue(container: HTMLElement, label: string): string | null {
  const card = within(container)
    .getAllByText(label)
    .map((el) => el.closest(".border-l-4"))
    .find((el): el is HTMLElement => el !== null);
  return card?.querySelector("p.text-2xl")?.textContent ?? null;
}

describe("SectionStudents", () => {
  it("renders every KPI value", () => {
    const { container } = render(<SectionStudents data={baseData} />);

    expect(kpiValue(container, "Total")).toBe("50");
    expect(kpiValue(container, "Enrolled")).toBe("45");
    expect(kpiValue(container, "Subscription")).toBe("30");
    expect(kpiValue(container, "Non-Sub")).toBe("15");
    expect(kpiValue(container, "New (period)")).toBe("5");
    expect(kpiValue(container, "Upgrades")).toBe("3");
    expect(kpiValue(container, "Downgrades")).toBe("1");
  });

  it("derives the type-distribution legend from the subscription/non-subscription KPIs", () => {
    render(<SectionStudents data={baseData} />);

    const card = screen.getByText("Student Type Distribution").closest("div")!;
    expect(within(card).getByText("Subscription")).toBeInTheDocument();
    expect(within(card).getByText("Non-Subscription")).toBeInTheDocument();
    expect(within(card).getByText("30")).toBeInTheDocument();
    expect(within(card).getByText("15")).toBeInTheDocument();
  });

  it("shows 'No data' instead of the by-grade chart when by_grade is empty", () => {
    render(<SectionStudents data={{ ...baseData, by_grade: [] }} />);

    const card = screen.getByText("Enrolled by Grade").closest("div")!;
    expect(card.textContent).toContain("No data");
  });

  it("passes by_grade data into the chart when non-empty", () => {
    const { container } = render(<SectionStudents data={baseData} />);

    const chart = container.querySelector('[data-chart="BarChart"]');
    expect(chart).not.toBeNull();
    const points = JSON.parse(chart!.getAttribute("data-points") as string);
    expect(points).toEqual(baseData.by_grade);
  });

  it("shows the no-switches message when every switch_trend point is zero", () => {
    render(
      <SectionStudents
        data={{
          ...baseData,
          switch_trend: [{ label: "Jun", upgrades: 0, downgrades: 0 }],
        }}
      />,
    );

    expect(screen.getByText("No switches in this period")).toBeInTheDocument();
  });

  it("shows the no-switches message when switch_trend is empty (vacuous .every)", () => {
    render(<SectionStudents data={{ ...baseData, switch_trend: [] }} />);

    expect(screen.getByText("No switches in this period")).toBeInTheDocument();
  });

  it("renders the switch-trend chart with upgrades/downgrades data when any point is non-zero", () => {
    const { container } = render(<SectionStudents data={baseData} />);

    const charts = container.querySelectorAll('[data-chart="BarChart"]');
    const switchChart = Array.from(charts).find((c) =>
      (c.getAttribute("data-points") ?? "").includes("upgrades"),
    );
    expect(switchChart).toBeDefined();
    expect(
      JSON.parse(switchChart!.getAttribute("data-points") as string),
    ).toEqual(baseData.switch_trend);

    const upgradeBar = container.querySelector(
      '[data-leaf="Bar"][data-datakey="upgrades"]',
    );
    const downgradeBar = container.querySelector(
      '[data-leaf="Bar"][data-datakey="downgrades"]',
    );
    expect(upgradeBar?.getAttribute("data-name")).toBe("Upgrades");
    expect(downgradeBar?.getAttribute("data-name")).toBe("Downgrades");
  });
});
