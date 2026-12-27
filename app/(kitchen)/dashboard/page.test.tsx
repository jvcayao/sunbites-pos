import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import DashboardPage from "./page";

import type { DashboardData } from "@/lib/api/reports";
import type { ApiError } from "@/types/auth";

const API = "http://localhost:8000";

// ---------------------------------------------------------------------------
// Fixtures
//
// Money fields here (revenue_today, recent_orders[].total, credit_alerts[].
// credit_balance) are plain JS numbers at runtime, not decimal strings (H25
// doesn't apply to this endpoint): DashboardController casts each with
// `(float)` and returns a raw `response()->json([...])`, confirmed by the
// contract fixture `get__api_v1_dashboard@ok.json` ("revenue_today": "number",
// "total": "number", "credit_balance": "number") and by calling the live
// endpoint directly as a supervisor (200, "revenue_today":0, a bare JSON
// number). Staff status values are the backend's full `StaffStatus` enum
// (app/Enums/StaffStatus.php): Working, Off, OnLeave, Emergency, OnBreak.
// ---------------------------------------------------------------------------

const fullDashboard: DashboardData = {
  total_students: 150,
  enrolled_count: 142,
  meals_today: 38,
  revenue_today: 4250.5,
  walk_in_orders: 12,
  wallet_payment_orders: 20,
  recent_orders: [
    {
      id: 1,
      receipt_number: "SB-000501",
      created_at: "2026-08-15 10:15:00",
      student: "Maria Santos",
      items: [
        { name: "Rice Meal", quantity: 1 },
        { name: "Juice", quantity: 2 },
      ],
      payment_method: "cash",
      total: 85,
    },
    {
      id: 2,
      receipt_number: "SB-000502",
      created_at: "2026-08-15 10:20:00",
      student: null,
      items: [{ name: "Burger", quantity: 1 }],
      payment_method: "gcash",
      total: 60,
    },
    {
      id: 3,
      receipt_number: "SB-000503",
      created_at: "2026-08-15 10:25:00",
      student: "Jomar Reyes",
      items: [{ name: "Spaghetti", quantity: 1 }],
      payment_method: "wallet",
      total: 55,
    },
    {
      id: 4,
      receipt_number: "SB-000504",
      created_at: "2026-08-15 10:30:00",
      student: "Ana Dela Cruz",
      items: [{ name: "Combo Meal", quantity: 1 }],
      payment_method: "subscription",
      total: 0,
    },
    {
      id: 5,
      receipt_number: "SB-000505",
      created_at: "2026-08-15 10:35:00",
      student: null,
      items: [{ name: "Water", quantity: 1 }],
      payment_method: null,
      total: 15,
    },
  ],
  low_stock: [
    {
      id: 1,
      name: "Rice",
      unit: "kg",
      quantity: 0,
      restock_threshold: 10,
      status: "out",
    },
    {
      id: 2,
      name: "Chicken",
      unit: "kg",
      quantity: 5,
      restock_threshold: 10,
      status: "low",
    },
  ],
  // Equal to the returned list length, so "View all" does not render here —
  // the over-the-cap case is covered by its own test/fixture below.
  low_stock_total_count: 2,
  credit_alerts: [
    {
      id: 10,
      full_name: "Pedro Garcia",
      grade_level: "Grade 5",
      credit_balance: 250,
    },
  ],
  credit_alerts_total_count: 1,
  top_items: [
    { id: 1, name: "Rice Meal", quantity_sold: 42 },
    { id: 2, name: "Juice", quantity_sold: 30 },
  ],
  staff_roster: [
    { id: 1, full_name: "Juan Dela Cruz", roles: ["admin"], status: "Working" },
    { id: 2, full_name: "Maria Lopez", roles: ["manager"], status: "Off" },
    {
      id: 3,
      full_name: "Carlos Reyes",
      roles: ["supervisor"],
      status: "OnLeave",
    },
    { id: 4, full_name: "Liza Tan", roles: ["cashier"], status: "Emergency" },
    { id: 5, full_name: "Noli Santos", roles: ["cashier"], status: "OnBreak" },
  ],
};

const emptyDashboard: DashboardData = {
  total_students: 0,
  enrolled_count: 0,
  meals_today: 0,
  revenue_today: 0,
  walk_in_orders: 0,
  wallet_payment_orders: 0,
  recent_orders: [],
  low_stock: [],
  low_stock_total_count: 0,
  credit_alerts: [],
  credit_alerts_total_count: 0,
  top_items: [],
  staff_roster: [],
};

function useDefaultHandlers(data: DashboardData = fullDashboard) {
  server.use(http.get(`${API}/dashboard`, () => HttpResponse.json(data)));
}

beforeEach(() => {
  useDefaultHandlers();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("DashboardPage", () => {
  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before dashboard data arrives", () => {
    server.use(http.get(`${API}/dashboard`, () => new Promise(() => {})));
    render(<DashboardPage />);

    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the screen's own error text when the dashboard request fails", async () => {
    server.use(
      http.get(`${API}/dashboard`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<DashboardPage />);

    expect(
      await screen.findByText("Failed to load dashboard. Please refresh."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded dashboard: stats, recent orders, top items, low stock and credit alerts", async () => {
    render(<DashboardPage />);

    await screen.findByText("Dashboard");

    // Stat cards
    expect(screen.getByText("150")).toBeInTheDocument();
    expect(screen.getByText("142")).toBeInTheDocument();
    expect(screen.getByText("38")).toBeInTheDocument();
    expect(screen.getByText("₱4,250.50")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("20")).toBeInTheDocument();

    // Recent orders: receipt numbers, named student, two Walk-In rows,
    // joined item list, and every payment-badge variant (including the
    // "—" shown for a null payment method)
    expect(screen.getByText("SB-000501")).toBeInTheDocument();
    expect(screen.getByText("Maria Santos")).toBeInTheDocument();
    expect(screen.getAllByText("Walk-In")).toHaveLength(2);
    expect(screen.getByText("Rice Meal ×1, Juice ×2")).toBeInTheDocument();
    expect(screen.getByText("cash")).toBeInTheDocument();
    expect(screen.getByText("gcash")).toBeInTheDocument();
    expect(screen.getByText("wallet")).toBeInTheDocument();
    expect(screen.getByText("subscription")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("₱85.00")).toBeInTheDocument();
    expect(screen.getByText("₱0.00")).toBeInTheDocument();

    // Top items (own node, distinct from the recent-orders item string)
    expect(screen.getByText("Rice Meal")).toBeInTheDocument();
    expect(screen.getByText("42 sold")).toBeInTheDocument();

    // Low stock
    expect(screen.getByText("Low Stock Alerts")).toBeInTheDocument();
    expect(screen.getByText("Rice")).toBeInTheDocument();
    expect(screen.getByText("0 kg remaining")).toBeInTheDocument();
    expect(screen.getByText("OUT")).toBeInTheDocument();
    expect(screen.getByText("Chicken")).toBeInTheDocument();
    expect(screen.getByText("5 kg remaining")).toBeInTheDocument();
    expect(screen.getByText("LOW")).toBeInTheDocument();

    // Credit alerts
    expect(screen.getByText("Outstanding Credit Alerts")).toBeInTheDocument();
    expect(screen.getByText("Pedro Garcia")).toBeInTheDocument();
    expect(screen.getByText("Grade 5")).toBeInTheDocument();
    expect(screen.getByText("₱250.00")).toBeInTheDocument();

    expectRenderFixture("loaded");
  });

  it("shows 'View all (N)' linking to Inventory/Credits only when *_total_count exceeds the capped list", async () => {
    server.use(
      http.get(`${API}/dashboard`, () =>
        HttpResponse.json({
          ...fullDashboard,
          low_stock_total_count: 15,
          credit_alerts_total_count: 42,
        } satisfies DashboardData),
      ),
    );
    render(<DashboardPage />);

    await screen.findByText("Low Stock Alerts");

    const viewAllInventory = screen.getByRole("link", {
      name: "View all (15)",
    });
    expect(viewAllInventory).toHaveAttribute("href", "/references/inventory");

    const viewAllCredits = screen.getByRole("link", {
      name: "View all (42)",
    });
    expect(viewAllCredits).toHaveAttribute(
      "href",
      "/reports/credits/outstanding",
    );
  });

  it("does not show 'View all' when total_count equals the returned list length", async () => {
    render(<DashboardPage />);

    await screen.findByText("Low Stock Alerts");

    expect(
      screen.queryByRole("link", { name: /View all/ }),
    ).not.toBeInTheDocument();
  });

  it("shows each list's own empty-state copy and hides the low-stock and credit-alert widgets entirely", async () => {
    server.use(
      http.get(`${API}/dashboard`, () => HttpResponse.json(emptyDashboard)),
    );
    render(<DashboardPage />);

    expect(await screen.findByText("No orders today yet.")).toBeInTheDocument();
    expect(screen.getByText("No sales data yet.")).toBeInTheDocument();
    expect(screen.getByText("No staff on roster.")).toBeInTheDocument();
    expect(screen.queryByText("Low Stock Alerts")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Outstanding Credit Alerts"),
    ).not.toBeInTheDocument();

    expectRenderFixture("empty");
  });

  // --- Enum values (StaffStatus, app/Enums/StaffStatus.php) ------------------

  it("shows every backend StaffStatus value's badge with its literal (un-humanised) text", async () => {
    render(<DashboardPage />);

    await screen.findByText("Juan Dela Cruz");

    // Each status text appears twice: once in the StatusBadge span and once
    // as the row's Select current-value (SelectContent's closed items are
    // not in the DOM, so there's no third, hidden match).
    expect(screen.getAllByText("Working")).toHaveLength(2);
    expect(screen.getAllByText("Off")).toHaveLength(2);
    expect(screen.getAllByText("OnLeave")).toHaveLength(2);
    expect(screen.getAllByText("Emergency")).toHaveLength(2);
    expect(screen.getAllByText("OnBreak")).toHaveLength(2);
  });

  // --- Roles: no client-side gate, the backend decides alone ----------------
  //
  // GET /dashboard sits behind `role:admin|manager|supervisor` on the backend
  // (routes/kitchen-api.php:220) and this page has no `roles.includes(...)` or
  // redirect of its own (confirmed by reading the whole file). Verified
  // directly against the running backend: a supervisor gets 200, a cashier
  // gets 403 "User does not have the right roles." Either way the frontend
  // only ever shows the generic failed state below — it does not read
  // `error.message` or distinguish 403 from any other failure.

  it("shows the same generic error text on a 403 as on any other failure (no role-specific UI)", async () => {
    server.use(
      http.get(`${API}/dashboard`, () =>
        HttpResponse.json(
          { message: "User does not have the right roles." } satisfies ApiError,
          { status: 403 },
        ),
      ),
    );
    render(<DashboardPage />);

    expect(
      await screen.findByText("Failed to load dashboard. Please refresh."),
    ).toBeInTheDocument();
  });

  // --- Actions ----------------------------------------------------------

  it("changing a staff member's status sends user_id and the new status, then refetches the dashboard", async () => {
    let capturedBody: { user_id: number; status: string } | null = null;
    let getCount = 0;
    server.use(
      http.get(`${API}/dashboard`, () => {
        getCount += 1;
        return HttpResponse.json(fullDashboard);
      }),
      http.post(`${API}/dashboard/staff-status`, async ({ request }) => {
        capturedBody = (await request.json()) as {
          user_id: number;
          status: string;
        };
        return HttpResponse.json({ id: 1, user_id: 1, status: "OnBreak" });
      }),
    );

    const user = userEvent.setup();
    render(<DashboardPage />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(
      screen.getByRole("combobox", { name: "Status for Juan Dela Cruz" }),
    );
    await user.click(await screen.findByRole("option", { name: "OnBreak" }));

    await waitFor(() =>
      expect(capturedBody).toEqual({ user_id: 1, status: "OnBreak" }),
    );
    await waitFor(() => expect(getCount).toBe(2));
  });

  it("shows an error toast when the staff-status update fails (F-31)", async () => {
    let postCount = 0;
    let getCount = 0;
    server.use(
      http.get(`${API}/dashboard`, () => {
        getCount += 1;
        return HttpResponse.json(fullDashboard);
      }),
      http.post(`${API}/dashboard/staff-status`, () => {
        postCount += 1;
        return HttpResponse.json(
          { message: "Server error" } satisfies ApiError,
          {
            status: 500,
          },
        );
      }),
    );

    const user = userEvent.setup();
    render(<DashboardPage />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(
      screen.getByRole("combobox", { name: "Status for Juan Dela Cruz" }),
    );
    await user.click(await screen.findByRole("option", { name: "Off" }));

    await waitFor(() => expect(postCount).toBe(1));

    expect(await screen.findByText("Server error")).toBeInTheDocument();

    // No onSuccess fires on failure, so the dashboard is never invalidated.
    // Scoped to Juan's row: once opened, Base UI keeps the portal's
    // SelectItem options mounted (a third, off-screen "Working" match), but
    // the portal renders outside this row, so scoping to the row still sees
    // only the badge and the trigger's current value.
    expect(getCount).toBe(1);
    const row = screen.getByText("Juan Dela Cruz").closest(".px-4.py-3");
    expect(within(row as HTMLElement).getAllByText("Working")).toHaveLength(2);
  });
});
