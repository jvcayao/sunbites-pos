import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor, fireEvent } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";
import type { DailySummaryData } from "@/lib/api/reports";

const mockRouterBack = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), back: mockRouterBack }),
  usePathname: () => "/reports/daily-summary",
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

const staffUser = { ...adminUser, roles: ["staff"] as string[] };
const managerUser = { ...adminUser, roles: ["manager"] as string[] };

import DailySummaryPage from "./page";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

/** Mirrors the page's own `todayString()` so the expectation tracks whatever
 *  clock is active (real wall clock in a plain run, the pinned clock under
 *  RENDER_FIXTURES/TEST_CLOCK) instead of baking in one or the other. */
function todayString(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const summary: DailySummaryData = {
  date: "2026-08-15",
  total_orders: 42,
  total_discounts: 120.5,
  total_revenue: 5430.75,
  payment_breakdown: [
    { method: "cash", count: 20, amount: 2000 },
    { method: "gcash", count: 10, amount: 1500 },
    { method: "wallet", count: 8, amount: 800 },
    { method: "subscription", count: 4, amount: 1130.75 },
  ],
  cashier_breakdown: [
    { cashier_name: "Maris Cayao", orders: 25, amount: 3000 },
    { cashier_name: "Gang Cayao", orders: 17, amount: 2430.75 },
  ],
  items_sold: {
    data: [
      { name: "Rice Meal", quantity_sold: 30 },
      { name: "Juice", quantity_sold: 15 },
    ],
    meta: { current_page: 1, last_page: 1, per_page: 25, total: 2 },
  },
  credit_collections: {
    total: 300,
    count: 3,
    cash: 150,
    gcash: 100,
    bank_transfer: 50,
    from_wallet: 0,
    expected_in_drawer: 300,
  },
};

function serveDailySummary(
  overrides: Partial<DailySummaryData> = {},
  onRequest?: (url: URL) => void,
) {
  server.use(
    http.get(`${API}/reports/daily-summary`, ({ request }) => {
      onRequest?.(new URL(request.url));
      return HttpResponse.json({ ...summary, ...overrides });
    }),
  );
}

describe("DailySummaryPage", () => {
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
    window.print = jest.fn();
    serveDailySummary();
  });

  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before the summary arrives", () => {
    server.use(
      http.get(`${API}/reports/daily-summary`, () => new Promise(() => {})),
    );
    render(<DailySummaryPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the screen's own error text when the request fails", async () => {
    server.use(
      http.get(`${API}/reports/daily-summary`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<DailySummaryPage />);
    expect(
      await screen.findByText(
        "Failed to load daily summary. Please try again.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded summary with all sections", async () => {
    render(<DailySummaryPage />);
    await screen.findByText("Maris Cayao");
    expect(screen.getByText("Rice Meal")).toBeInTheDocument();
    expect(screen.getByText("₱5,430.75")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("shows each section's own empty-state text when there is no data", async () => {
    serveDailySummary({
      payment_breakdown: [],
      cashier_breakdown: [],
      items_sold: {
        data: [],
        meta: { current_page: 1, last_page: 1, per_page: 25, total: 0 },
      },
    });
    render(<DailySummaryPage />);
    expect(
      await screen.findByText("No transactions recorded."),
    ).toBeInTheDocument();
    expect(screen.getByText("No cashier data.")).toBeInTheDocument();
    expect(screen.getByText("No items sold.")).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  // --- Enum values (payment methods, PaymentMethod: cash/gcash/wallet/subscription) ---

  it("renders all four payment methods in the breakdown table", async () => {
    render(<DailySummaryPage />);
    await screen.findByText("Maris Cayao");
    expect(screen.getByText("cash")).toBeInTheDocument();
    expect(screen.getByText("gcash")).toBeInTheDocument();
    expect(screen.getByText("wallet")).toBeInTheDocument();
    expect(screen.getByText("subscription")).toBeInTheDocument();
  });

  // --- Requests ---------------------------------------------------------------

  it("sends today's date as the initial query param", async () => {
    const urls: URL[] = [];
    serveDailySummary({}, (url) => urls.push(url));
    render(<DailySummaryPage />);
    await waitFor(() => expect(urls.length).toBeGreaterThan(0));
    expect(urls[0]?.searchParams.get("date")).toBe(todayString());
  });

  it("re-fires the request with the newly selected date", async () => {
    const urls: URL[] = [];
    serveDailySummary({}, (url) => urls.push(url));
    render(<DailySummaryPage />);
    await screen.findByText("Maris Cayao");

    const countBefore = urls.length;
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2026-08-10" },
    });

    await waitFor(() => expect(urls.length).toBeGreaterThan(countBefore));
    expect(urls.at(-1)?.searchParams.get("date")).toBe("2026-08-10");
  });

  // --- Pagination (Items Sold) -------------------------------------------

  it("shows Items Sold pagination controls only when there is more than one page, and pages forward", async () => {
    const urls: URL[] = [];
    serveDailySummary(
      {
        items_sold: {
          data: [{ name: "Rice Meal", quantity_sold: 30 }],
          meta: { current_page: 1, last_page: 2, per_page: 1, total: 2 },
        },
      },
      (url) => urls.push(url),
    );
    const user = userEvent.setup();
    render(<DailySummaryPage />);
    await screen.findByText("Maris Cayao");

    expect(screen.getByText("Page 1 of 2 (2 items)")).toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Next page" });
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();

    await user.click(next);

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("page")).toBe("2"),
    );
  });

  it("does not show Items Sold pagination controls when there is only one page", async () => {
    render(<DailySummaryPage />);
    await screen.findByText("Maris Cayao");
    expect(screen.queryByRole("button", { name: "Next page" })).not.toBeInTheDocument();
  });

  it("resets the Items Sold page to 1 when the date changes", async () => {
    const urls: URL[] = [];
    serveDailySummary(
      {
        items_sold: {
          data: [{ name: "Rice Meal", quantity_sold: 30 }],
          meta: { current_page: 1, last_page: 2, per_page: 1, total: 2 },
        },
      },
      (url) => urls.push(url),
    );
    const user = userEvent.setup();
    render(<DailySummaryPage />);
    await screen.findByText("Maris Cayao");

    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(urls.at(-1)?.searchParams.get("page")).toBe("2"));

    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2026-08-10" },
    });

    await waitFor(() => expect(urls.at(-1)?.searchParams.get("page")).toBe("1"));
  });

  // --- Actions ---------------------------------------------------------------

  it("clicking Print Summary calls window.print", async () => {
    const user = userEvent.setup();
    const printSpy = jest.fn();
    window.print = printSpy;
    render(<DailySummaryPage />);
    await screen.findByText("Maris Cayao");

    await user.click(screen.getByRole("button", { name: /print summary/i }));

    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  // --- Roles ---------------------------------------------------------------

  it("shows Access Restricted instead of the report for a role without admin or manager", () => {
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: staffUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<DailySummaryPage />);

    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
    expect(
      screen.getByText("You don't have permission to view this report."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Maris Cayao")).not.toBeInTheDocument();
    expectRenderFixture("access-restricted");
  });

  it("does not fetch the daily summary for a role without admin or manager", () => {
    const urls: URL[] = [];
    serveDailySummary({}, (url) => urls.push(url));
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: staffUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<DailySummaryPage />);

    expect(urls).toHaveLength(0);
  });

  it("clicking Go Back on the Access Restricted screen navigates back", async () => {
    const user = userEvent.setup();
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: staffUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<DailySummaryPage />);

    await user.click(screen.getByRole("button", { name: "Go Back" }));
    expect(mockRouterBack).toHaveBeenCalledTimes(1);
  });

  it("shows the report, not Access Restricted, for a manager", async () => {
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: managerUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<DailySummaryPage />);

    expect(await screen.findByText("Maris Cayao")).toBeInTheDocument();
    expect(screen.queryByText("Access Restricted")).not.toBeInTheDocument();
  });
});
