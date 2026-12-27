import { render, screen } from "@/__tests__/test-utils";

import { CreditAlertsWidget } from "./credit-alerts-widget";

import type { DashboardData } from "@/lib/api/reports";

function alerts(count: number): DashboardData["credit_alerts"] {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    full_name: `Student ${i + 1}`,
    grade_level: "Grade 5",
    credit_balance: 100,
  }));
}

describe("CreditAlertsWidget", () => {
  it("renders nothing when there are no alerts", () => {
    render(<CreditAlertsWidget alerts={[]} totalCount={0} />);
    expect(
      screen.queryByText("Outstanding Credit Alerts"),
    ).not.toBeInTheDocument();
  });

  it("caps the list container to a fixed max-height with its own overflow-y scroll, regardless of how many alerts are returned (1 vs 10)", () => {
    const { rerender } = render(
      <CreditAlertsWidget alerts={alerts(1)} totalCount={1} />,
    );
    const shortList = screen.getByText("Student 1").closest(".max-h-80");
    expect(shortList).toHaveClass("max-h-80", "overflow-y-auto");

    rerender(<CreditAlertsWidget alerts={alerts(10)} totalCount={10} />);
    const longList = screen.getByText("Student 1").closest(".max-h-80");
    expect(longList).toHaveClass("max-h-80", "overflow-y-auto");
    // Same fixed-height class regardless of row count — the box never grows.
    expect(longList?.className).toBe(shortList?.className);
  });

  it("does not render 'View all' when total_count equals the returned list length", () => {
    render(<CreditAlertsWidget alerts={alerts(1)} totalCount={1} />);
    expect(
      screen.queryByRole("link", { name: /View all/ }),
    ).not.toBeInTheDocument();
  });

  it("renders 'View all (N)' linking to the Outstanding Credit Report when total_count exceeds the returned list", () => {
    render(<CreditAlertsWidget alerts={alerts(10)} totalCount={42} />);
    const link = screen.getByRole("link", { name: "View all (42)" });
    expect(link).toHaveAttribute("href", "/reports/credits/outstanding");
  });
});
