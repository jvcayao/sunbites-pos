import React from "react";

import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import AnalyticsPage from "./page";

import type { AnalyticsData } from "@/types/analytics";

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

jest.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select value={value} onChange={(e) => onValueChange(e.target.value)}>
      {children}
    </select>
  ),
  SelectTrigger: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  SelectItem: ({
    value,
    children,
  }: {
    value: string;
    children: React.ReactNode;
  }) => <option value={value}>{children}</option>,
}));

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Mirrors analytics-filter-bar.tsx's own currentSchoolYear() so the
 *  expectation tracks whatever clock is active (real wall clock in a plain
 *  run, the pinned clock under RENDER_FIXTURES/TEST_CLOCK) instead of baking
 *  in one or the other. */
function currentSchoolYear(): number {
  const now = new Date();
  return now.getMonth() + 1 >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}

const analyticsData: AnalyticsData = {
  period: {
    from_month: "june",
    from_year: 2026,
    to_month: "october",
    to_year: 2026,
    months: ["Jun 2026", "Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026"],
  },
  sales: {
    kpis: {
      total_revenue: 15000,
      total_orders: 120,
      avg_order_value: 125.5,
      total_discounts: 300,
      net_revenue: 14700,
    },
    revenue_trend: [{ label: "Jun", revenue: 5000, orders: 40 }],
    payment_methods: [{ method: "cash", count: 70, amount: 9000 }],
    top_items: [{ name: "Rice Meal", quantity: 200 }],
    peak_hours: [{ hour: "11am", avg_orders: 20 }],
  },
  students: {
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
    switch_trend: [{ label: "Jun", upgrades: 2, downgrades: 0 }],
  },
  billing: {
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
  },
  wallet: {
    kpis: {
      total_credits: 10000,
      total_debits: 4000,
      net_flow: 6000,
      low_balance_count: 3,
    },
    monthly_trend: [{ label: "Jun", credits: 5000, debits: 2000, net: 3000 }],
  },
  credits: {
    kpis: {
      total_credit_balance: 5000,
      students_on_credit: 10,
      avg_credit_per_student: 500,
      near_limit_count: 2,
    },
    distribution: [{ range: "₱1–₱100", count: 5 }],
  },
  inventory: {
    kpis: {
      total_items: 80,
      low_stock_count: 2,
      out_of_stock_count: 0,
      most_restocked_item: "Rice",
      most_restocked_count: 12,
    },
    top_consumed: [{ name: "Rice", quantity: 50, unit: "kg" }],
    stock_events: [{ label: "Jun", low_events: 2, out_events: 0 }],
  },
  profitability: {
    kpis: {
      total_revenue: 15000,
      total_cogs: 9000,
      gross_profit: 6000,
      gross_margin_pct: 40,
      total_waste_cost: 500,
      total_restock_cost: 8000,
      shrinkage_total: 700,
      items_missing_cost_count: 1,
    },
    shrinkage_breakdown: { waste: 500, corrections: 200 },
    items_missing_cost: [{ id: 1, name: "Empanada" }],
    monthly_trend: [
      {
        label: "Jun",
        revenue: 5000,
        cogs: 3000,
        gross_profit: 2000,
        margin_pct: 40,
        waste_cost: 100,
        restock_cost: 2000,
      },
    ],
    top_margin_items: [
      { name: "Spaghetti", revenue: 4000, cogs: 1200, margin_pct: 70 },
    ],
    lowest_margin_items: [
      { name: "Pancit", revenue: 2000, cogs: 1900, margin_pct: 5 },
    ],
  },
};

function serveAnalytics(
  data: AnalyticsData = analyticsData,
  onRequest?: (url: URL) => void,
) {
  server.use(
    http.get(`${API}/reports/analytics`, ({ request }) => {
      onRequest?.(new URL(request.url));
      return HttpResponse.json(data);
    }),
  );
}

describe("AnalyticsPage", () => {
  beforeEach(() => {
    serveAnalytics();
  });

  // --- States -----------------------------------------------------------

  it("shows a loading skeleton before analytics data arrives", () => {
    server.use(
      http.get(`${API}/reports/analytics`, () => new Promise(() => {})),
    );
    render(<AnalyticsPage />);

    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the backend's own error message when the request fails (F-25), regardless of role (no client-side role gate)", async () => {
    server.use(
      http.get(`${API}/reports/analytics`, () =>
        HttpResponse.json(
          { message: "This action is unauthorized." },
          { status: 403 },
        ),
      ),
    );
    render(<AnalyticsPage />);

    expect(
      await screen.findByText(
        "Failed to load analytics. This action is unauthorized.",
      ),
    ).toBeInTheDocument();
    // No "Access Restricted" gate exists on this page: the filter bar and
    // header render exactly as they do in any other state.
    expect(
      screen.getByRole("button", { name: "This School Year" }),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("falls back to 'Please try again.' when the backend sends no message (F-25)", async () => {
    server.use(
      http.get(`${API}/reports/analytics`, () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    render(<AnalyticsPage />);

    expect(
      await screen.findByText("Failed to load analytics. Please try again."),
    ).toBeInTheDocument();
  });

  it("renders the filter bar and header even before any request settles", () => {
    server.use(
      http.get(`${API}/reports/analytics`, () => new Promise(() => {})),
    );
    render(<AnalyticsPage />);

    expect(screen.getByText("Analytics")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "This School Year" }),
    ).toBeInTheDocument();
  });

  it("renders all 7 sections once data loads", async () => {
    render(<AnalyticsPage />);

    await screen.findByText("Sales");
    expect(screen.getByText("Profitability")).toBeInTheDocument();
    expect(screen.getByText("Students")).toBeInTheDocument();
    expect(screen.getByText("Billing")).toBeInTheDocument();
    expect(screen.getByText("Wallet")).toBeInTheDocument();
    expect(screen.getByText("Credits")).toBeInTheDocument();
    expect(screen.getByText("Inventory")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  // --- Period label -------------------------------------------------------

  it("shows the period range and a pluralized month count for more than one month", async () => {
    render(<AnalyticsPage />);

    expect(
      await screen.findByText("Jun 2026 — Oct 2026 · 5 months"),
    ).toBeInTheDocument();
  });

  it("shows a singular 'month' for a one-month period", async () => {
    serveAnalytics({
      ...analyticsData,
      period: { ...analyticsData.period, months: ["Jun 2026"] },
    });
    render(<AnalyticsPage />);

    expect(
      await screen.findByText("Jun 2026 — Jun 2026 · 1 month"),
    ).toBeInTheDocument();
  });

  it("shows no period label when months is empty", async () => {
    serveAnalytics({
      ...analyticsData,
      period: { ...analyticsData.period, months: [] },
    });
    render(<AnalyticsPage />);

    await screen.findByText("Sales");
    expect(screen.queryByText(/·.*month/)).not.toBeInTheDocument();
  });

  // --- Default params / requests ------------------------------------------

  it("requests the current school year by default", async () => {
    const sy = currentSchoolYear();
    const urls: URL[] = [];
    serveAnalytics(analyticsData, (url) => urls.push(url));
    render(<AnalyticsPage />);

    await waitFor(() => expect(urls.length).toBeGreaterThan(0));
    expect(urls[0].searchParams.get("from_month")).toBe("june");
    expect(urls[0].searchParams.get("from_year")).toBe(String(sy));
    expect(urls[0].searchParams.get("to_month")).toBe("march");
    expect(urls[0].searchParams.get("to_year")).toBe(String(sy + 1));
  });

  it("re-fires the request with new params when a filter-bar preset is clicked", async () => {
    const sy = currentSchoolYear();
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveAnalytics(analyticsData, (url) => urls.push(url));
    render(<AnalyticsPage />);
    await screen.findByText("Sales");

    const countBefore = urls.length;
    await user.click(screen.getByRole("button", { name: "Last School Year" }));

    await waitFor(() => expect(urls.length).toBeGreaterThan(countBefore));
    expect(urls.at(-1)?.searchParams.get("from_year")).toBe(String(sy - 1));
    expect(urls.at(-1)?.searchParams.get("to_year")).toBe(String(sy));
  });
});
