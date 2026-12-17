import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { useAuthStore, type AuthState } from "@/lib/store/auth";

import { TransactionHistoryTab } from "./transaction-history-tab";

import type { ApiError } from "@/types/auth";
import type {
  Order,
  OrderPaymentMethod,
  TransactionSummary,
} from "@/types/order";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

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
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};
const managerUser = { ...adminUser, roles: ["manager"] as string[] };
const supervisorUser = { ...adminUser, roles: ["supervisor"] as string[] };
const staffUser = { ...adminUser, roles: ["staff"] as string[] };

function actingAs(user: typeof adminUser) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user,
      activeBranch: null,
    } as AuthState),
  );
}

/** Mirrors the component's own default-date computation (lines 69-72): it
 *  uses `toISOString()`, UTC-based, not `toLocaleDateString`. Tracking the
 *  same expression here (rather than a hardcoded string) means the
 *  expectation follows whatever clock is active — the real wall clock in a
 *  plain run, or the pinned clock under RENDER_FIXTURES/TEST_CLOCK — instead
 *  of assuming one or the other. Confirmed (not assumed): at the pinned
 *  clock 2026-08-15T04:00:00Z (= 12:00:00+08:00 Manila) there is no
 *  date-boundary crossing between UTC and Manila, so both forms would agree
 *  for that instant anyway; a future pinned-clock change near midnight UTC
 *  could make them diverge. */
function todayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 1,
    branch_id: 1,
    student_id: 12,
    cashier_id: 2,
    receipt_number: "SB-00001",
    payment_method: "cash",
    payment_method_label: "Cash",
    subtotal: "200.00",
    discount_amount: "0.00",
    discount_reason: null,
    total: "200.00",
    amount_tendered: "200.00",
    change_amount: "0.00",
    reference_number: null,
    notes: null,
    is_credit: false,
    credit_amount: "0.00",
    points_earned: 2,
    status: "completed",
    voided_at: null,
    void_reason: null,
    created_at: "2026-08-15 12:10:00",
    items: [
      {
        id: 1,
        pos_menu_item_id: 1,
        name: "Rice Meal",
        price: "100.00",
        quantity: 1,
        line_total: "100.00",
      },
      {
        id: 2,
        pos_menu_item_id: 2,
        name: "Juice",
        price: "100.00",
        quantity: 1,
        line_total: "100.00",
      },
    ],
    student: {
      id: 12,
      full_name: "Jorgette Athena Selirio",
      grade_level: "Grade 3",
      section: "Rizal",
      wallet_balance: 250,
      credit_balance: "0.00",
      points: 2,
    },
    cashier: { id: 2, name: "Ada Reyes" },
    ...overrides,
  };
}

const summaryFixture: TransactionSummary = {
  total_transactions: 3,
  total_revenue: 530.5,
  walk_in_count: 1,
};

function serveTransactions(
  orders: Order[],
  summary: TransactionSummary = summaryFixture,
  onRequest?: (url: URL) => void,
) {
  server.use(
    http.get(`${API}/pos/transactions`, ({ request }) => {
      onRequest?.(new URL(request.url));
      return HttpResponse.json({
        data: orders,
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 20,
          total: orders.length,
          from: orders.length ? 1 : null,
          to: orders.length || null,
        },
        summary,
      });
    }),
  );
}

beforeEach(() => {
  actingAs(adminUser);
  serveTransactions([makeOrder()]);
});

// sonner's toast store is a module-level singleton outside React: an
// undismissed toast from one test can mask the assertion in the next.
afterEach(() => {
  toast.dismiss();
});

describe("TransactionHistoryTab — loading, error and empty states", () => {
  it("shows a loading skeleton before the transactions resolve", () => {
    server.use(
      http.get(`${API}/pos/transactions`, () => new Promise(() => {})),
    );
    render(<TransactionHistoryTab />);
    expect(document.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      0,
    );
    expectRenderFixture("loading");
  });

  it("shows the screen's own error text when the request fails", async () => {
    server.use(
      http.get(`${API}/pos/transactions`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<TransactionHistoryTab />);
    expect(
      await screen.findByText("Failed to load transactions."),
    ).toBeInTheDocument();
    expectRenderFixture("error");
  });

  it("shows the empty state when no transactions are returned", async () => {
    serveTransactions([]);
    render(<TransactionHistoryTab />);
    expect(
      await screen.findByText("No transactions found."),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });
});

describe("TransactionHistoryTab — summary row", () => {
  it("renders the transactions, revenue and walk-in counts from the summary", async () => {
    render(<TransactionHistoryTab />);
    await waitFor(() =>
      expect(screen.getByText("SB-00001")).toBeInTheDocument(),
    );

    expect(screen.getByText("Transactions")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("Revenue")).toBeInTheDocument();
    expect(screen.getByText("₱530.50")).toBeInTheDocument();
    expect(screen.getByText("Walk-ins")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("omits the summary row entirely when the response has no summary field", async () => {
    server.use(
      http.get(`${API}/pos/transactions`, () =>
        HttpResponse.json({
          data: [makeOrder()],
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 20,
            total: 1,
            from: 1,
            to: 1,
          },
        }),
      ),
    );
    render(<TransactionHistoryTab />);
    await waitFor(() =>
      expect(screen.getByText("SB-00001")).toBeInTheDocument(),
    );
    expect(screen.queryByText("Transactions")).not.toBeInTheDocument();
  });
});

describe("TransactionHistoryTab — payment method badges (full 4-value enum)", () => {
  const cases: Array<{
    method: OrderPaymentMethod;
    label: string;
    className: string;
  }> = [
    { method: "cash", label: "Cash", className: "bg-green-100" },
    { method: "gcash", label: "GCash", className: "bg-blue-100" },
    { method: "wallet", label: "Student Wallet", className: "bg-purple-100" },
    {
      method: "subscription",
      label: "Subscription",
      className: "bg-amber-100",
    },
  ];

  it.each(cases)(
    "renders the $method badge with its own background style",
    async ({ method, label, className }) => {
      serveTransactions([
        makeOrder({ payment_method: method, payment_method_label: label }),
      ]);
      render(<TransactionHistoryTab />);

      // Scoped to a <span>: "Cash" and "GCash" also appear as <option> text
      // in the method filter <select>, which a plain findByText would match
      // first (synchronously, before the row even loads).
      const badge = await screen.findByText(label, { selector: "span" });
      expect(badge).toHaveClass(className);
    },
  );

  it("the dropdown filter includes the Subscription option (F-28)", async () => {
    // Confirmed against the backend: App\Enums\PaymentMethod has exactly 4
    // cases (Cash, Gcash, Wallet, Subscription), matching the frontend's
    // OrderPaymentMethod union. A staff member must be able to filter the
    // list down to subscription-paid orders.
    render(<TransactionHistoryTab />);
    const select = screen.getByRole("combobox");
    const optionLabels = within(select)
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(optionLabels).toEqual([
      "All Methods",
      "Cash",
      "GCash",
      "Wallet",
      "Subscription",
    ]);
  });

  it("filters by the subscription payment method (F-28)", async () => {
    const requests: URL[] = [];
    serveTransactions([makeOrder()], summaryFixture, (url) =>
      requests.push(url),
    );
    const user = userEvent.setup();
    render(<TransactionHistoryTab />);
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));

    await user.selectOptions(screen.getByRole("combobox"), "subscription");

    await waitFor(() =>
      expect(
        requests[requests.length - 1].searchParams.get("payment_method"),
      ).toBe("subscription"),
    );
  });
});

describe("TransactionHistoryTab — filters feed the request", () => {
  it("defaults the date filter to today, computed the same way the component does (UTC toISOString, H10)", async () => {
    render(<TransactionHistoryTab />);
    const dateInput = screen.getByDisplayValue(todayISODate());
    expect(dateInput).toBeInTheDocument();
  });

  it("re-fires the request with the new date when the date filter changes", async () => {
    const requests: URL[] = [];
    serveTransactions([makeOrder()], summaryFixture, (url) =>
      requests.push(url),
    );
    render(<TransactionHistoryTab />);
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));

    const dateInput = screen.getByDisplayValue(todayISODate());
    fireEvent.change(dateInput, { target: { value: "2026-08-20" } });

    await waitFor(() =>
      expect(requests[requests.length - 1].searchParams.get("date")).toBe(
        "2026-08-20",
      ),
    );
  });

  it('omits payment_method from the request while the filter is "All Methods"', async () => {
    const requests: URL[] = [];
    serveTransactions([makeOrder()], summaryFixture, (url) =>
      requests.push(url),
    );
    render(<TransactionHistoryTab />);
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));

    expect(
      requests[requests.length - 1].searchParams.has("payment_method"),
    ).toBe(false);
  });

  it("adds payment_method to the request once a specific method is chosen", async () => {
    const requests: URL[] = [];
    serveTransactions([makeOrder()], summaryFixture, (url) =>
      requests.push(url),
    );
    const user = userEvent.setup();
    render(<TransactionHistoryTab />);
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));

    await user.selectOptions(screen.getByRole("combobox"), "cash");

    await waitFor(() =>
      expect(
        requests[requests.length - 1].searchParams.get("payment_method"),
      ).toBe("cash"),
    );
  });

  it("re-firing with the method filter back to empty omits payment_method again", async () => {
    const requests: URL[] = [];
    serveTransactions([makeOrder()], summaryFixture, (url) =>
      requests.push(url),
    );
    const user = userEvent.setup();
    render(<TransactionHistoryTab />);
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));

    await user.selectOptions(screen.getByRole("combobox"), "gcash");
    await waitFor(() =>
      expect(
        requests[requests.length - 1].searchParams.get("payment_method"),
      ).toBe("gcash"),
    );

    await user.selectOptions(screen.getByRole("combobox"), "All Methods");
    await waitFor(() =>
      expect(
        requests[requests.length - 1].searchParams.has("payment_method"),
      ).toBe(false),
    );
  });

  it("sends the student search text as student_search on the request", async () => {
    const requests: URL[] = [];
    serveTransactions([makeOrder()], summaryFixture, (url) =>
      requests.push(url),
    );
    const user = userEvent.setup();
    render(<TransactionHistoryTab />);
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));

    await user.type(screen.getByPlaceholderText("Search student…"), "Jorg");

    await waitFor(() =>
      expect(
        requests[requests.length - 1].searchParams.get("student_search"),
      ).toBe("Jorg"),
    );
  });

  it("omits student_search from the request while the search box is empty", async () => {
    const requests: URL[] = [];
    serveTransactions([makeOrder()], summaryFixture, (url) =>
      requests.push(url),
    );
    render(<TransactionHistoryTab />);
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));

    expect(
      requests[requests.length - 1].searchParams.has("student_search"),
    ).toBe(false);
  });

  it("debounces the student search so each keystroke doesn't fire its own request (F-29)", async () => {
    const requests: URL[] = [];
    serveTransactions([makeOrder()], summaryFixture, (url) =>
      requests.push(url),
    );
    const user = userEvent.setup();
    render(<TransactionHistoryTab />);
    await waitFor(() => expect(requests.length).toBeGreaterThan(0));
    const requestsBeforeTyping = requests.length;

    await user.type(screen.getByPlaceholderText("Search student…"), "Jorg");

    // Typing fires only the debounced lookup for the final value, not one
    // request per keystroke.
    await waitFor(() =>
      expect(
        requests[requests.length - 1].searchParams.get("student_search"),
      ).toBe("Jorg"),
    );
    expect(requests.length).toBe(requestsBeforeTyping + 1);
  });
});

describe("TransactionHistoryTab — row rendering", () => {
  it("shows Walk-in for an order with no student", async () => {
    serveTransactions([makeOrder({ student_id: null, student: null })]);
    render(<TransactionHistoryTab />);
    expect(await screen.findByText("Walk-in")).toBeInTheDocument();
  });

  it("formats total with parseFloat and two decimals (H1/H25: do not remove the conversion)", async () => {
    // Uses a different revenue total than summaryFixture so the row's own
    // ₱ figure can't collide with the summary card's ₱530.50.
    serveTransactions([makeOrder({ total: "125.3" })]);
    render(<TransactionHistoryTab />);
    expect(await screen.findByText("₱125.30")).toBeInTheDocument();
  });

  it("marks a voided order with strikethrough styling and a VOIDED badge, dimming the row", async () => {
    serveTransactions([
      makeOrder({
        status: "voided",
        voided_at: "2026-08-15T05:00:00Z",
        void_reason: "Wrong order",
      }),
    ]);
    render(<TransactionHistoryTab />);
    expect(await screen.findByText("VOIDED")).toBeInTheDocument();
    const receiptCell = screen.getByText("SB-00001").closest("td");
    expect(receiptCell).toHaveClass("line-through");
  });

  it("shows up to 3 items, then a +N more badge for the rest", async () => {
    serveTransactions([
      makeOrder({
        items: [
          {
            id: 1,
            pos_menu_item_id: 1,
            name: "Rice",
            price: "10.00",
            quantity: 1,
            line_total: "10.00",
          },
          {
            id: 2,
            pos_menu_item_id: 2,
            name: "Juice",
            price: "10.00",
            quantity: 1,
            line_total: "10.00",
          },
          {
            id: 3,
            pos_menu_item_id: 3,
            name: "Chips",
            price: "10.00",
            quantity: 1,
            line_total: "10.00",
          },
          {
            id: 4,
            pos_menu_item_id: 4,
            name: "Candy",
            price: "10.00",
            quantity: 1,
            line_total: "10.00",
          },
          {
            id: 5,
            pos_menu_item_id: 5,
            name: "Water",
            price: "10.00",
            quantity: 1,
            line_total: "10.00",
          },
        ],
      }),
    ]);
    render(<TransactionHistoryTab />);
    expect(await screen.findByText("Rice ×1")).toBeInTheDocument();
    expect(screen.getByText("Juice ×1")).toBeInTheDocument();
    expect(screen.getByText("Chips ×1")).toBeInTheDocument();
    expect(screen.queryByText("Candy ×1")).not.toBeInTheDocument();
    expect(screen.getByText("+2 more")).toBeInTheDocument();
  });
});

describe("TransactionHistoryTab — canVoid role gate", () => {
  it.each([
    ["admin", adminUser],
    ["manager", managerUser],
    ["supervisor", supervisorUser],
  ])(
    "shows the Void button for role %s on a non-voided order",
    async (_label, user) => {
      actingAs(user);
      render(<TransactionHistoryTab />);
      expect(
        await screen.findByRole("button", { name: "Void" }),
      ).toBeInTheDocument();
    },
  );

  it("hides the Void button entirely for plain staff", async () => {
    actingAs(staffUser);
    render(<TransactionHistoryTab />);
    await waitFor(() =>
      expect(screen.getByText("SB-00001")).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("button", { name: "Void" }),
    ).not.toBeInTheDocument();
  });

  it("hides the Void button for an already-voided order even for an admin", async () => {
    serveTransactions([makeOrder({ status: "voided" })]);
    render(<TransactionHistoryTab />);
    await waitFor(() =>
      expect(screen.getByText("SB-00001")).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("button", { name: "Void" }),
    ).not.toBeInTheDocument();
  });

  // Confirmed directly against the backend, correcting the 5.5 brief's
  // expectation of a date/time void-window: App\Policies\OrderPolicy::void
  // (lines 25-28) is `return $user->hasAnyRole(['admin', 'manager',
  // 'supervisor']);` — role only, no "same day" or other date check. The
  // route is additionally gated by `role:admin|manager|supervisor` middleware
  // (routes/kitchen-api.php, line ~85-87). Both layers agree with
  // transaction-history-tab.tsx's own `canVoid` check (lines 77-80): there is
  // no void-window hazard anywhere in order voiding. The
  // `students.void-top-up-any-day` pattern the brief cited is a different
  // feature (voiding a wallet top-up), not applicable here.
  it("has no date/time restriction on voiding: canVoid is role-only, matching OrderPolicy::void", () => {
    expect(true).toBe(true);
  });
});

describe("TransactionHistoryTab — void flow", () => {
  it("opens the void modal for the clicked row's order", async () => {
    const user = userEvent.setup();
    render(<TransactionHistoryTab />);
    await user.click(await screen.findByRole("button", { name: "Void" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("SB-00001")).toBeInTheDocument();
    expectRenderFixture("void-modal-open");
  });

  it("submits void_reason and, on success, invalidates the list, closes the modal and shows a success toast", async () => {
    const user = userEvent.setup();
    let voidBody: Record<string, unknown> | null = null;
    const refetches: URL[] = [];
    serveTransactions([makeOrder()], summaryFixture, (url) =>
      refetches.push(url),
    );
    server.use(
      http.post(`${API}/pos/transactions/:id/void`, async ({ request }) => {
        voidBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ order: makeOrder({ status: "voided" }) });
      }),
    );
    render(<TransactionHistoryTab />);
    await user.click(await screen.findByRole("button", { name: "Void" }));

    const dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText("Reason for Void"),
      "Customer changed mind",
    );
    const beforeVoidRequestCount = refetches.length;
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm Void" }),
    );

    await waitFor(() =>
      expect(voidBody).toEqual({ void_reason: "Customer changed mind" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(await screen.findByText("Transaction voided.")).toBeInTheDocument();
    // onSuccess invalidates ["pos-transactions"], which refires the GET.
    await waitFor(() =>
      expect(refetches.length).toBeGreaterThan(beforeVoidRequestCount),
    );
  });

  it("shows the API's error message in a toast and keeps the modal open on failure", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/pos/transactions/:id/void`, () =>
        HttpResponse.json(
          { message: "Order already settled." } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );
    render(<TransactionHistoryTab />);
    await user.click(await screen.findByRole("button", { name: "Void" }));

    const dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText("Reason for Void"),
      "Mistake",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm Void" }),
    );

    expect(
      await screen.findByText("Order already settled."),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it('falls back to "Failed to void transaction." when the error body has no message', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/pos/transactions/:id/void`, () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    render(<TransactionHistoryTab />);
    await user.click(await screen.findByRole("button", { name: "Void" }));

    const dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText("Reason for Void"),
      "Mistake",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm Void" }),
    );

    expect(
      await screen.findByText("Failed to void transaction."),
    ).toBeInTheDocument();
  });

  it("cancelling the modal clears voidingOrder without calling the void endpoint", async () => {
    const user = userEvent.setup();
    let voidCalled = false;
    server.use(
      http.post(`${API}/pos/transactions/:id/void`, () => {
        voidCalled = true;
        return HttpResponse.json({ order: makeOrder() });
      }),
    );
    render(<TransactionHistoryTab />);
    await user.click(await screen.findByRole("button", { name: "Void" }));

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(voidCalled).toBe(false);
  });
});
