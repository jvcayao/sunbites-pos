import React from "react";

import { render, within } from "@/__tests__/test-utils";

import { SectionWallet } from "./section-wallet";

import type { WalletSection } from "@/types/analytics";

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

const baseData: WalletSection = {
  kpis: {
    total_credits: 10000,
    total_debits: 4000,
    net_flow: 6000,
    low_balance_count: 3,
  },
  monthly_trend: [
    { label: "Jun", credits: 5000, debits: 2000, net: 3000 },
    { label: "Jul", credits: 5000, debits: 2000, net: 3000 },
  ],
};

describe("SectionWallet", () => {
  it("renders the KPI values with peso formatting", () => {
    const { container } = render(<SectionWallet data={baseData} />);

    expect(kpiValue(container, "Total Credits")).toBe("₱10,000.00");
    expect(kpiValue(container, "Total Debits")).toBe("₱4,000.00");
    expect(kpiValue(container, "Net Flow")).toBe("₱6,000.00");
    expect(kpiValue(container, "Low Balance (<₱100)")).toBe("3");
  });

  it("accents Net Flow as success when non-negative, danger when negative", () => {
    const { container: positive } = render(
      <SectionWallet
        data={{ ...baseData, kpis: { ...baseData.kpis, net_flow: 0 } }}
      />,
    );
    expect(kpiAccentClass(positive, "Net Flow")).toContain("border-green-500");

    const { container: negative } = render(
      <SectionWallet
        data={{ ...baseData, kpis: { ...baseData.kpis, net_flow: -500 } }}
      />,
    );
    expect(kpiAccentClass(negative, "Net Flow")).toContain("border-red-500");
  });

  it("accents Low Balance as warning only when there is at least one low-balance student", () => {
    const { container: zero } = render(
      <SectionWallet
        data={{ ...baseData, kpis: { ...baseData.kpis, low_balance_count: 0 } }}
      />,
    );
    expect(kpiAccentClass(zero, "Low Balance (<₱100)")).toContain(
      "border-border",
    );

    const { container: some } = render(<SectionWallet data={baseData} />);
    expect(kpiAccentClass(some, "Low Balance (<₱100)")).toContain(
      "border-amber-500",
    );
  });

  it("passes the monthly trend data into the credits/debits area chart", () => {
    const { container } = render(<SectionWallet data={baseData} />);

    const chart = container.querySelector('[data-chart="AreaChart"]');
    expect(chart).not.toBeNull();
    expect(JSON.parse(chart!.getAttribute("data-points") as string)).toEqual(
      baseData.monthly_trend,
    );

    const credits = container.querySelector(
      '[data-leaf="Area"][data-datakey="credits"]',
    );
    const debits = container.querySelector(
      '[data-leaf="Area"][data-datakey="debits"]',
    );
    expect(credits).not.toBeNull();
    expect(debits).not.toBeNull();
  });
});
