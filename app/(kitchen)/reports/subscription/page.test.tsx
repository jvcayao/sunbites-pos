import { http, HttpResponse } from "msw";
import React from "react";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor, fireEvent } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { DO_NOT_FAKE } from "@/__tests__/clock";

import type { ApiError } from "@/types/auth";
import type {
  SubscriptionReportRow,
  HistoricalSubscriberRow,
  PaginatedMeta,
} from "@/lib/api/reports";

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

import SubscriptionReportPage from "./page";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

/** Mirrors the page's own default-month helper for the months it actually
 *  covers (no map entry for April=3 or May=4 — see the dedicated F-21 tests
 *  above for that case), so the expectation tracks whatever clock is active. */
function getDefaultSchoolMonth(): string {
  const month = new Date().getMonth();
  const map: Record<number, string> = {
    0: "January",
    1: "February",
    2: "March",
    5: "June",
    6: "July",
    7: "August",
    8: "September",
    9: "October",
    10: "November",
    11: "December",
  };
  return map[month];
}

function getDefaultSchoolYear(): number {
  const now = new Date();
  return now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
}

const row: SubscriptionReportRow = {
  id: 1,
  full_name: "Lily Cielo",
  student_number: "SB-0001",
  grade_level: "Grade 4",
  section: "A",
  payment_status: "paid",
  subscription_monthly_status: {
    month: "august",
    year: 2026,
    categories: {
      meal: { allocated: 20, used: 20, remaining: 0 },
      snack: { allocated: 20, used: 17, remaining: 3 },
      drink: { allocated: 20, used: 5, remaining: 15 },
      extra: { allocated: 10, used: 10, remaining: 0 },
    },
  },
};

const historicalRow: HistoricalSubscriberRow = {
  id: 5,
  full_name: "Jomar Dela Cruz",
  student_number: "SB-0005",
  grade_level: "Grade 5",
  section: null,
  payment_amount: 1500.125,
};

function serveSubscription(
  overrides: Partial<{
    data: SubscriptionReportRow[];
    meta: PaginatedMeta;
    historical_data: HistoricalSubscriberRow[];
  }> = {},
  onRequest?: (url: URL) => void,
) {
  server.use(
    http.get(`${API}/reports/subscription`, ({ request }) => {
      onRequest?.(new URL(request.url));
      return HttpResponse.json({
        data: [row],
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 25,
          total: 1,
        } satisfies PaginatedMeta,
        historical_data: [],
        ...overrides,
      });
    }),
  );
}

describe("SubscriptionReportPage", () => {
  // Pinned to a month outside April/May (F-21's placeholder window) so these
  // tests' assumption that the report auto-fires on load holds regardless of
  // which date the faked-clock sweep (design §22) runs under (F-59).
  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date("2026-08-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    serveSubscription();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before subscription data arrives", () => {
    server.use(
      http.get(`${API}/reports/subscription`, () => new Promise(() => {})),
    );
    render(<SubscriptionReportPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the empty state when no subscription students match", async () => {
    serveSubscription({
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 25, total: 0 },
    });
    render(<SubscriptionReportPage />);
    expect(
      await screen.findByText(
        "No subscription students found for the selected filters.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the screen's own error text when the subscription request fails", async () => {
    server.use(
      http.get(`${API}/reports/subscription`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<SubscriptionReportPage />);
    expect(
      await screen.findByText(
        "Failed to load subscription data. Please try again.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded table", async () => {
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");
    expectRenderFixture("loaded");
  });

  // --- Usage cell coloring (remaining ===0 red, <=5 amber, >5 default) ------

  it("colors a category at 0 remaining red, one at <=5 remaining amber, and one with more left as plain text", async () => {
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    const mealCell = screen.getByText("20/20"); // meal: remaining 0
    expect(mealCell.className).toContain("text-red-600");

    const snackCell = screen.getByText("17/20"); // snack: remaining 3
    expect(snackCell.className).toContain("text-amber-600");

    const drinkCell = screen.getByText("5/20"); // drink: remaining 15
    expect(drinkCell.className).not.toContain("text-red-600");
    expect(drinkCell.className).not.toContain("text-amber-600");
  });

  it("sums the four categories' remaining counts into Total Remaining", async () => {
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");
    // 0 (meal) + 3 (snack) + 15 (drink) + 0 (extra) = 18
    expect(screen.getByText("18")).toBeInTheDocument();
  });

  it("shows zeroed usage instead of crashing when a category is missing from the backend response (F-56)", async () => {
    const { extra, ...categoriesWithoutExtra } =
      row.subscription_monthly_status.categories;
    void extra;
    serveSubscription({
      data: [
        {
          ...row,
          subscription_monthly_status: {
            ...row.subscription_monthly_status,
            categories:
              categoriesWithoutExtra as unknown as SubscriptionReportRow["subscription_monthly_status"]["categories"],
          },
        },
      ],
    });
    render(<SubscriptionReportPage />);

    expect(await screen.findByText("Lily Cielo")).toBeInTheDocument();
    expect(screen.getByText("0/0")).toBeInTheDocument();
  });

  // --- Enum values (payment_status: paid | unpaid | not_recorded) -----------

  it.each([
    ["paid", "Paid"],
    ["unpaid", "Unpaid"],
    ["not_recorded", "Not Recorded"],
  ] as const)(
    "renders the %s payment_status as the %s badge",
    async (status, label) => {
      serveSubscription({ data: [{ ...row, payment_status: status }] });
      render(<SubscriptionReportPage />);
      expect(await screen.findByText(label)).toBeInTheDocument();
    },
  );

  // --- Former Subscribers (historical_data) ----------------------------------

  it("hides the Former Subscribers section when historical_data is empty", async () => {
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");
    expect(screen.queryByText(/former subscriber/)).not.toBeInTheDocument();
  });

  it("shows a singular toggle for exactly one former subscriber, and reveals the table on click", async () => {
    const user = userEvent.setup();
    serveSubscription({ historical_data: [historicalRow] });
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    const toggle = screen.getByText(
      "Show 1 former subscriber with paid records for this month",
    );
    expect(screen.queryByText("Jomar Dela Cruz")).not.toBeInTheDocument();

    await user.click(toggle);

    expect(screen.getByText("Jomar Dela Cruz")).toBeInTheDocument();
    // F-24: pinned to exactly 2 decimals, same as every other money value on this page.
    expect(screen.getByText("₱1,500.13")).toBeInTheDocument();

    await user.click(
      screen.getByText(
        "Hide 1 former subscriber with paid records for this month",
      ),
    );
    expect(screen.queryByText("Jomar Dela Cruz")).not.toBeInTheDocument();
  });

  it("pluralizes the toggle text for more than one former subscriber", async () => {
    serveSubscription({
      historical_data: [historicalRow, { ...historicalRow, id: 6 }],
    });
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    expect(
      screen.getByText(
        "Show 2 former subscribers with paid records for this month",
      ),
    ).toBeInTheDocument();
  });

  // --- Requests ---------------------------------------------------------------

  it("sends the default school month and year from getDefaultSchoolMonth/Year", async () => {
    const urls: URL[] = [];
    serveSubscription({}, (url) => urls.push(url));
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    expect(urls.at(-1)?.searchParams.get("month")).toBe(
      getDefaultSchoolMonth().toLowerCase(),
    );
    expect(urls.at(-1)?.searchParams.get("year")).toBe(
      String(getDefaultSchoolYear()),
    );
  });

  it("sends the lowercased month when a different month pill is clicked", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveSubscription({}, (url) => urls.push(url));
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    await user.click(screen.getByRole("button", { name: "September" }));

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("month")).toBe("september"),
    );
  });

  it("sends the selected year as a number-shaped query param", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveSubscription({}, (url) => urls.push(url));
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    await user.selectOptions(
      screen.getByDisplayValue(String(getDefaultSchoolYear())),
      "2024",
    );

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("year")).toBe("2024"),
    );
  });

  it("sends status and omits it for All Statuses", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveSubscription({}, (url) => urls.push(url));
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    expect(urls.at(-1)?.searchParams.has("status")).toBe(false);

    await user.selectOptions(screen.getByDisplayValue("All Statuses"), "Paid");

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("status")).toBe("paid"),
    );
  });

  it("sends the grade level exactly as labeled, not lowercased", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveSubscription({}, (url) => urls.push(url));
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    await user.selectOptions(screen.getByDisplayValue("All Grades"), "Grade 4");

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("grade_level")).toBe("Grade 4"),
    );
  });

  it("sends the search term trimmed", async () => {
    const urls: URL[] = [];
    serveSubscription({}, (url) => urls.push(url));
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    fireEvent.change(
      screen.getByLabelText("Search student by name or number"),
      { target: { value: "  Lily  " } },
    );

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("search")).toBe("Lily"),
    );
  });

  it("sends the page number as a query param and re-fires the request on pagination", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/reports/subscription`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({
          data: [row],
          meta: {
            current_page: 1,
            last_page: 2,
            per_page: 1,
            total: 2,
          } satisfies PaginatedMeta,
          historical_data: [],
        });
      }),
    );
    render(<SubscriptionReportPage />);
    await screen.findByText("Lily Cielo");

    const countBefore = urls.length;
    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => expect(urls.length).toBeGreaterThan(countBefore));
    expect(urls.at(-1)?.searchParams.get("page")).toBe("2");
  });

  // --- Roles: no client-side gate at all (misclassified in task 5.4's grouping) ---

  it("renders the full report shell and still fires the request for a role with no report access (no client gate exists)", async () => {
    const urls: URL[] = [];
    serveSubscription({}, (url) => urls.push(url));
    render(<SubscriptionReportPage />);

    // Unlike activity/wallet/daily-summary/credits, this page never reads
    // useAuthStore and never checks isAdmin/isManager — it always fetches.
    await screen.findByText("Lily Cielo");
    expect(urls.length).toBeGreaterThan(0);
    expect(screen.queryByText("Access Restricted")).not.toBeInTheDocument();
  });

  it("shows the generic failure text (not Access Restricted) when the backend 403s a non-privileged role", async () => {
    server.use(
      http.get(`${API}/reports/subscription`, () =>
        HttpResponse.json(
          { message: "This action is unauthorized." } satisfies ApiError,
          { status: 403 },
        ),
      ),
    );
    render(<SubscriptionReportPage />);

    expect(
      await screen.findByText(
        "Failed to load subscription data. Please try again.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Access Restricted")).not.toBeInTheDocument();
  });

  // --- Faked clock (H10/F-21): April/May has no valid default month ---------

  it.each([
    ["April", "2026-04-15T04:00:00Z"],
    ["May", "2026-05-15T04:00:00Z"],
  ] as const)(
    "shows a 'select a month' placeholder and fires no request when the pinned clock is in %s (F-21/F-59)",
    async (monthName, iso) => {
      jest.useFakeTimers({ now: new Date(iso), doNotFake: DO_NOT_FAKE });

      const urls: URL[] = [];
      serveSubscription({}, (url) => urls.push(url));
      render(<SubscriptionReportPage />);

      expect(
        await screen.findByText("Select a school month to view this report."),
      ).toBeInTheDocument();
      expect(screen.queryByText("Lily Cielo")).not.toBeInTheDocument();
      expect(urls).toHaveLength(0);

      // No pill is active — there's no valid month to highlight.
      for (const month of [
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
        "January",
        "February",
        "March",
      ]) {
        expect(
          screen.getByRole("button", { name: month }).className,
        ).not.toContain("bg-primary");
      }
      // April/May aren't even pills: SCHOOL_MONTHS has no entries for either.
      expect(
        screen.queryByRole("button", { name: monthName }),
      ).not.toBeInTheDocument();
    },
  );

  it.each([
    ["April", "2026-04-15T04:00:00Z"],
    ["May", "2026-05-15T04:00:00Z"],
  ] as const)(
    "fires the request once a real month is picked from the %s placeholder state (F-21/F-59)",
    async (_monthName, iso) => {
      jest.useFakeTimers({ now: new Date(iso), doNotFake: DO_NOT_FAKE });
      const user = userEvent.setup({
        advanceTimers: jest.advanceTimersByTime,
      });

      const urls: URL[] = [];
      serveSubscription({}, (url) => urls.push(url));
      render(<SubscriptionReportPage />);
      await screen.findByText("Select a school month to view this report.");

      await user.click(screen.getByRole("button", { name: "June" }));

      await screen.findByText("Lily Cielo");
      expect(urls.at(-1)?.searchParams.get("month")).toBe("june");
    },
  );
});
