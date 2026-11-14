import { http, HttpResponse } from "msw";
import React from "react";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/reports/sales",
}));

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

jest.mock("@/lib/store/auth", () => {
  const actual = jest.requireActual(
    "@/lib/store/auth",
  ) as typeof import("@/lib/store/auth");

  return {
    ...actual,
    useAuthStore: Object.assign(jest.fn(), {
      getState: actual.useAuthStore.getState,
      setState: actual.useAuthStore.setState,
    }),
  };
});

const mockUseAuthStore = jest.mocked(useAuthStore);

const adminUser = {
  id: 1,
  first_name: "Admin",
  last_name: "User",
  full_name: "Admin User",
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};

import SalesReportPage from "./page";

import type {
  PaginatedMeta,
  SalesOrder,
  SalesSummary,
} from "@/lib/api/reports";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

// Money is a decimal string, as GET reports/sales sends it. The summary numbers are
// small on purpose: no summary card may show the amounts the rows are checked for.
const order: SalesOrder = {
  id: 1,
  receipt_number: "SB-000123",
  created_at: "2026-08-14T04:00:00.000000Z",
  student: null,
  cashier: { id: 3, first_name: "Maris", last_name: "Cayao" },
  items: [{ name: "Chicken Adobo", quantity: 1, price: "4000.50" }],
  payment_method: "cash",
  discount_amount: "1250.00",
  total: "2750.50",
};

function serveSales(onRequest?: (url: URL) => void) {
  server.use(
    http.get(`${API}/reports/sales`, ({ request }) => {
      onRequest?.(new URL(request.url));
      return HttpResponse.json({
        data: [order],
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 25,
          total: 1,
        } satisfies PaginatedMeta,
        summary: {
          total_revenue: 12,
          total_orders: 1,
          avg_order_value: 12,
          total_discounts: 3,
          net_revenue: 9,
        } satisfies SalesSummary,
      });
    }),
  );
}

describe("SalesReportPage", () => {
  beforeEach(() => {
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: adminUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    serveSales();
  });

  it("shows order money with thousands separators (F-5)", async () => {
    render(<SalesReportPage />);
    expect(await screen.findByText("-₱1,250.00")).toBeInTheDocument();
    expect(screen.getByText("₱2,750.50")).toBeInTheDocument();
  });

  it.each([
    ["Walk-In", "1"],
    ["Registered", "0"],
  ])(
    "sends is_walk_in for %s, never customer_type (F-4)",
    async (label, value) => {
      const user = userEvent.setup();
      const urls: URL[] = [];
      serveSales((url) => urls.push(url));
      render(<SalesReportPage />);
      await screen.findByText("SB-000123");

      await user.selectOptions(
        screen.getByDisplayValue("All Customers"),
        label,
      );

      await waitFor(() =>
        expect(urls.at(-1)?.searchParams.get("is_walk_in")).toBe(value),
      );
      expect(urls.some((u) => u.searchParams.has("customer_type"))).toBe(false);
    },
  );

  it("sends neither key for All Customers (F-4)", async () => {
    const urls: URL[] = [];
    serveSales((url) => urls.push(url));
    render(<SalesReportPage />);
    await screen.findByText("SB-000123");

    expect(urls[0].searchParams.has("is_walk_in")).toBe(false);
    expect(urls[0].searchParams.has("customer_type")).toBe(false);
  });
});
