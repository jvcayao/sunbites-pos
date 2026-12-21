import { render, screen } from "@/__tests__/test-utils";

import { LowStockWidget } from "./low-stock-widget";

import type { DashboardData } from "@/lib/api/reports";

function items(count: number): DashboardData["low_stock"] {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `Item ${i + 1}`,
    unit: "kg",
    quantity: 1,
    restock_threshold: 10,
    status: "low" as const,
  }));
}

describe("LowStockWidget", () => {
  it("renders nothing when there are no items", () => {
    render(<LowStockWidget items={[]} totalCount={0} />);
    expect(screen.queryByText("Low Stock Alerts")).not.toBeInTheDocument();
  });

  it("caps the list container to a fixed max-height with its own overflow-y scroll, regardless of how many items are returned (2 vs 10)", () => {
    const { rerender } = render(
      <LowStockWidget items={items(2)} totalCount={2} />,
    );
    const shortList = screen.getByText("Item 1").closest(".max-h-80");
    expect(shortList).toHaveClass("max-h-80", "overflow-y-auto");

    rerender(<LowStockWidget items={items(10)} totalCount={10} />);
    const longList = screen.getByText("Item 1").closest(".max-h-80");
    expect(longList).toHaveClass("max-h-80", "overflow-y-auto");
    // Same fixed-height class regardless of row count — the box never grows.
    expect(longList?.className).toBe(shortList?.className);
  });

  it("does not render 'View all' when total_count equals the returned list length", () => {
    render(<LowStockWidget items={items(2)} totalCount={2} />);
    expect(
      screen.queryByRole("link", { name: /View all/ }),
    ).not.toBeInTheDocument();
  });

  it("renders 'View all (N)' linking to the Inventory page when total_count exceeds the returned list", () => {
    render(<LowStockWidget items={items(10)} totalCount={195} />);
    const link = screen.getByRole("link", { name: "View all (195)" });
    expect(link).toHaveAttribute("href", "/references/inventory");
  });
});
