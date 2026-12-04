import { http, HttpResponse } from "msw";
import React from "react";
import userEvent from "@testing-library/user-event";

import {
  render,
  screen,
  waitFor,
  fireEvent,
  within,
} from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { DO_NOT_FAKE } from "@/__tests__/clock";

import type { ApiError } from "@/types/auth";
import type { ActivityLogRow, PaginatedMeta } from "@/lib/api/reports";

const mockRouterBack = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), back: mockRouterBack }),
  usePathname: () => "/reports/activity",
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

const staffUser = { ...adminUser, roles: ["staff"] as string[] };
const managerUser = { ...adminUser, roles: ["manager"] as string[] };

import ActivityLogPage from "./page";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

/** Mirrors the page's own `fmt(now)` so the expectation tracks whatever clock is
 *  active (real wall clock in a plain run, the pinned clock under RENDER_FIXTURES/
 *  TEST_CLOCK) instead of baking in one or the other. */
function fmt(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function todayString(): string {
  return fmt(new Date());
}

function thisWeekMondayString(): string {
  const now = new Date();
  const day = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((day + 6) % 7));
  return fmt(monday);
}

function thisMonthFirstString(): string {
  const now = new Date();
  return fmt(new Date(now.getFullYear(), now.getMonth(), 1));
}

const rows: ActivityLogRow[] = [
  {
    id: 1,
    created_at: "2026-07-29 22:14:00",
    causer_name: "Maris Cayao",
    description: "Logged in",
    log_name: "auth",
    subject_type: "App\\Models\\User",
    subject_id: 5,
    properties: { void_reason: "Customer requested refund" },
  },
  {
    id: 2,
    created_at: "2026-07-28 18:01:00",
    causer_name: null,
    description: "System cleanup ran",
    log_name: "wallet",
    subject_type: null,
    subject_id: null,
    properties: [],
  },
];

function serveActivity(
  overrides: Partial<{ data: ActivityLogRow[]; meta: PaginatedMeta }> = {},
  onRequest?: (url: URL) => void,
) {
  server.use(
    http.get(`${API}/reports/activity`, ({ request }) => {
      onRequest?.(new URL(request.url));
      return HttpResponse.json({
        data: rows,
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 25,
          total: rows.length,
        } satisfies PaginatedMeta,
        ...overrides,
      });
    }),
  );
}

describe("ActivityLogPage", () => {
  beforeEach(() => {
    mockRouterBack.mockClear();
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: adminUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    serveActivity();
  });

  it("renders the causer name, falling back to System for a null causer", async () => {
    render(<ActivityLogPage />);

    expect(await screen.findByText("Maris Cayao")).toBeInTheDocument();
    expect(screen.getByText("System")).toBeInTheDocument();
  });

  it("renders the subject as ClassName #id, and — when there is no subject", async () => {
    render(<ActivityLogPage />);

    await screen.findByText("Maris Cayao");
    expect(screen.getByText("User #5")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("expanding a row with object properties shows them as pretty JSON", async () => {
    const user = userEvent.setup();
    render(<ActivityLogPage />);

    const causerCell = await screen.findByText("Maris Cayao");
    const row = causerCell.closest("tr") as HTMLElement;
    expect(row).toHaveAttribute("aria-expanded", "false");

    await user.click(row);

    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText(/"void_reason": "Customer requested refund"/),
    ).toBeInTheDocument();
  });

  it("expanding a row whose properties is an empty array shows [] (activitylog empty-Collection shape)", async () => {
    const user = userEvent.setup();
    render(<ActivityLogPage />);

    const cell = await screen.findByText("System cleanup ran");
    const row = cell.closest("tr") as HTMLElement;
    await user.click(row);

    expect(screen.getByText("[]")).toBeInTheDocument();
  });

  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before activity data arrives", () => {
    server.use(
      http.get(`${API}/reports/activity`, () => new Promise(() => {})),
    );
    render(<ActivityLogPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the empty state when no activity records match", async () => {
    serveActivity({
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 25, total: 0 },
    });
    render(<ActivityLogPage />);
    expect(
      await screen.findByText("No activity records found."),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the screen's own error text when the activity request fails", async () => {
    server.use(
      http.get(`${API}/reports/activity`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<ActivityLogPage />);
    expect(
      await screen.findByText("Failed to load activity log. Please try again."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded table", async () => {
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");
    expectRenderFixture("loaded");
  });

  // --- Enum values (category badge colors, cosmetic map) --------------------

  it("colors the auth category badge blue", async () => {
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");
    const badge = within(screen.getByRole("table")).getByText("auth");
    expect(badge.className).toContain("bg-blue-100");
    expect(badge.className).toContain("text-blue-700");
    expect(badge.className).toContain("border-blue-300");
  });

  it("colors the wallet category badge purple", async () => {
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");
    const badge = within(screen.getByRole("table")).getByText("wallet");
    expect(badge.className).toContain("bg-purple-100");
    expect(badge.className).toContain("text-purple-700");
    expect(badge.className).toContain("border-purple-300");
  });

  it("falls back to the muted badge color for a category not in the color map", async () => {
    serveActivity({
      data: [{ ...rows[0], log_name: "unmapped-category" }],
      meta: { current_page: 1, last_page: 1, per_page: 25, total: 1 },
    });
    render(<ActivityLogPage />);
    await screen.findByText("unmapped-category");
    const badge = within(screen.getByRole("table")).getByText(
      "unmapped-category",
    );
    expect(badge.className).toContain("bg-muted");
    expect(badge.className).toContain("text-muted-foreground");
    expect(badge.className).toContain("border-border");
  });

  // --- Requests ---------------------------------------------------------------

  it("sends today's date as both date_from and date_to by default", async () => {
    const urls: URL[] = [];
    serveActivity({}, (url) => urls.push(url));
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");

    const today = todayString();
    expect(urls.at(-1)?.searchParams.get("date_from")).toBe(today);
    expect(urls.at(-1)?.searchParams.get("date_to")).toBe(today);
  });

  it("sends this week's Monday as date_from when This Week is selected", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveActivity({}, (url) => urls.push(url));
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");

    await user.click(screen.getByRole("button", { name: "This Week" }));

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("date_from")).toBe(
        thisWeekMondayString(),
      ),
    );
    expect(urls.at(-1)?.searchParams.get("date_to")).toBe(todayString());
  });

  it("sends the first of the month as date_from when This Month is selected", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveActivity({}, (url) => urls.push(url));
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");

    await user.click(screen.getByRole("button", { name: "This Month" }));

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("date_from")).toBe(
        thisMonthFirstString(),
      ),
    );
  });

  it("shows From/To date inputs for Custom and sends the typed values verbatim", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveActivity({}, (url) => urls.push(url));
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");

    await user.click(screen.getByRole("button", { name: "Custom" }));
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

  it("sends the lowercased category as log_name, and omits it for All Categories", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveActivity({}, (url) => urls.push(url));
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");

    expect(urls.at(-1)?.searchParams.has("log_name")).toBe(false);

    await user.selectOptions(
      screen.getByDisplayValue("All Categories"),
      "wallet",
    );

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("log_name")).toBe("wallet"),
    );
  });

  it("sends the search box's raw value, including surrounding whitespace (no trimming)", async () => {
    const urls: URL[] = [];
    serveActivity({}, (url) => urls.push(url));
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");

    fireEvent.change(screen.getByLabelText("Search activity log"), {
      target: { value: "  Maris  " },
    });

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("search")).toBe("  Maris  "),
    );
  });

  it("always sends per_page=25", async () => {
    const urls: URL[] = [];
    serveActivity({}, (url) => urls.push(url));
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");

    expect(urls.at(-1)?.searchParams.get("per_page")).toBe("25");
  });

  it("sends the page number as a query param and re-fires the request on pagination", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/reports/activity`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({
          data: rows,
          meta: {
            current_page: 1,
            last_page: 2,
            per_page: 1,
            total: 2,
          } satisfies PaginatedMeta,
        });
      }),
    );
    render(<ActivityLogPage />);
    await screen.findByText("Maris Cayao");

    const countBefore = urls.length;
    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => expect(urls.length).toBeGreaterThan(countBefore));
    expect(urls.at(-1)?.searchParams.get("page")).toBe("2");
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
    render(<ActivityLogPage />);

    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
    expect(
      screen.getByText("You don't have permission to view this report."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Maris Cayao")).not.toBeInTheDocument();
    expectRenderFixture("access-restricted");
  });

  it("does not fetch the activity log for a role without admin or manager", () => {
    const urls: URL[] = [];
    serveActivity({}, (url) => urls.push(url));
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: staffUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<ActivityLogPage />);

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
    render(<ActivityLogPage />);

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
    render(<ActivityLogPage />);

    expect(await screen.findByText("Maris Cayao")).toBeInTheDocument();
    expect(screen.queryByText("Access Restricted")).not.toBeInTheDocument();
  });

  // --- Faked clock (H10) -----------------------------------------------------

  it("computes This Week's Monday under a pinned Saturday clock (2026-08-15)", async () => {
    jest.useFakeTimers({
      now: new Date("2026-08-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    try {
      const user = userEvent.setup();
      const urls: URL[] = [];
      serveActivity({}, (url) => urls.push(url));
      render(<ActivityLogPage />);
      await screen.findByText("Maris Cayao");

      expect(urls.at(-1)?.searchParams.get("date_from")).toBe("2026-08-15");

      await user.click(screen.getByRole("button", { name: "This Week" }));
      await waitFor(() =>
        expect(urls.at(-1)?.searchParams.get("date_from")).toBe("2026-08-10"),
      );

      await user.click(screen.getByRole("button", { name: "This Month" }));
      await waitFor(() =>
        expect(urls.at(-1)?.searchParams.get("date_from")).toBe("2026-08-01"),
      );
      expect(urls.at(-1)?.searchParams.get("date_to")).toBe("2026-08-15");
    } finally {
      jest.useRealTimers();
    }
  });
});
