import { http, HttpResponse } from "msw";
import React from "react";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor, fireEvent } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/reports/sales",
}));

jest.mock("@/lib/api/reports", () => {
  const actual = jest.requireActual("@/lib/api/reports");
  return { ...actual, exportReport: jest.fn() };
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

import { exportReport } from "@/lib/api/reports";
import type {
  PaginatedMeta,
  SalesOrder,
  SalesSummary,
} from "@/lib/api/reports";

const mockExportReport = jest.mocked(exportReport);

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
    mockExportReport.mockClear();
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

  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before sales data arrives", () => {
    server.use(http.get(`${API}/reports/sales`, () => new Promise(() => {})));
    render(<SalesReportPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the empty state when no sales records match", async () => {
    server.use(
      http.get(`${API}/reports/sales`, () =>
        HttpResponse.json({
          data: [],
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 25,
            total: 0,
          } satisfies PaginatedMeta,
          summary: {
            total_revenue: 0,
            total_orders: 0,
            avg_order_value: 0,
            total_discounts: 0,
            net_revenue: 0,
          } satisfies SalesSummary,
        }),
      ),
    );
    render(<SalesReportPage />);
    expect(
      await screen.findByText("No sales records for this period."),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the screen's own error text when the sales request fails", async () => {
    server.use(
      http.get(`${API}/reports/sales`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<SalesReportPage />);
    expect(
      await screen.findByText("Failed to load sales data. Please try again."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded table", async () => {
    render(<SalesReportPage />);
    await screen.findByText("SB-000123");
    expectRenderFixture("loaded");
  });

  // --- Requests ---------------------------------------------------------------

  it("sends payment_method as a query param when a method is selected, and omits it for All Methods", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveSales((url) => urls.push(url));
    render(<SalesReportPage />);
    await screen.findByText("SB-000123");

    await user.selectOptions(screen.getByDisplayValue("All Methods"), "Cash");
    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("payment_method")).toBe("cash"),
    );

    await user.selectOptions(screen.getByDisplayValue("Cash"), "All Methods");
    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.has("payment_method")).toBe(false),
    );
  });

  it("shows From/To date inputs for Custom Range and sends the typed values", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveSales((url) => urls.push(url));
    render(<SalesReportPage />);
    await screen.findByText("SB-000123");

    await user.click(screen.getByRole("button", { name: "Custom Range" }));
    expect(screen.getByLabelText("From date")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("From date"), {
      target: { value: "2026-01-01" },
    });
    fireEvent.change(screen.getByLabelText("To date"), {
      target: { value: "2026-01-31" },
    });

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("date_from")).toBe("2026-01-01"),
    );
    expect(urls.at(-1)?.searchParams.get("date_to")).toBe("2026-01-31");
  });

  it("sends the page number as a query param and re-fires the request on pagination", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/reports/sales`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({
          data: [order],
          meta: {
            current_page: 1,
            last_page: 2,
            per_page: 1,
            total: 2,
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
    render(<SalesReportPage />);
    await screen.findByText("SB-000123");

    const countBefore = urls.length;
    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => expect(urls.length).toBeGreaterThan(countBefore));
    expect(urls.at(-1)?.searchParams.get("page")).toBe("2");
  });

  // --- Roles ---------------------------------------------------------------

  it("hides the Export to Excel button for a role without admin or manager", async () => {
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: { ...adminUser, roles: ["staff"] },
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<SalesReportPage />);
    await screen.findByText("SB-000123");
    expect(
      screen.queryByRole("button", { name: /export to excel/i }),
    ).not.toBeInTheDocument();
  });

  // --- Actions ---------------------------------------------------------------

  it("clicking Export to Excel calls exportReport with the current filters", async () => {
    const user = userEvent.setup();
    render(<SalesReportPage />);
    await screen.findByText("SB-000123");

    await user.selectOptions(screen.getByDisplayValue("All Methods"), "Cash");
    await waitFor(() => expect(mockExportReport).not.toHaveBeenCalled());

    await user.click(screen.getByRole("button", { name: /export to excel/i }));

    expect(mockExportReport).toHaveBeenCalledTimes(1);
    const [path, params] = mockExportReport.mock.calls[0];
    expect(path).toBe("reports/sales");
    expect(params).toMatchObject({ payment_method: "cash" });
  });
});
