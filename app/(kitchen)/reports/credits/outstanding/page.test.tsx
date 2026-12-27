import { http, HttpResponse } from "msw";
import React from "react";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor, fireEvent } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";

import type { ApiError } from "@/types/auth";
import type {
  OutstandingCreditRow,
  OutstandingCreditSummary,
  PaginatedMeta,
} from "@/lib/api/reports";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  usePathname: () => "/reports/credits/outstanding",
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

import OutstandingCreditReportPage from "./page";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

const rows: OutstandingCreditRow[] = [
  {
    id: 1,
    student_name: "Athalia Adia",
    student_number: "S-0001",
    grade_level: "Nursery",
    current_balance: 155,
    outstanding_credit: 500,
  },
  {
    id: 2,
    student_name: "Jomar Dela Cruz",
    student_number: "S-0002",
    grade_level: "Grade 5",
    current_balance: 50,
    outstanding_credit: 120,
  },
];

const summary: OutstandingCreditSummary = {
  students_with_credit: 2,
  total_outstanding_credit: 620,
};

function serveOutstanding(
  overrides: Partial<{
    data: OutstandingCreditRow[];
    meta: PaginatedMeta;
    summary: OutstandingCreditSummary;
  }> = {},
  onRequest?: (url: URL) => void,
) {
  server.use(
    http.get(`${API}/reports/credits/outstanding`, ({ request }) => {
      onRequest?.(new URL(request.url));
      return HttpResponse.json({
        data: rows,
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 25,
          total: rows.length,
        } satisfies PaginatedMeta,
        summary,
        ...overrides,
      });
    }),
  );
}

function serveOutstandingHistory() {
  server.use(
    http.get(
      `${API}/reports/credits/outstanding/:studentId/history`,
      ({ request }) => {
        const type = new URL(request.url).searchParams.get("type");
        const row =
          type === "paid"
            ? {
                id: 1,
                date: "2026-07-20T00:00:00+08:00",
                type: "settled",
                type_label: "Settled",
                amount: 150,
                payment_method: "cash",
                payment_method_label: "Cash",
                description: null,
                performed_by: "Maris Cayao",
              }
            : {
                id: 2,
                date: "2026-07-18T00:00:00+08:00",
                type: "charged",
                type_label: "Charged",
                amount: 120,
                payment_method: null,
                payment_method_label: null,
                description: "Pancit gisado",
                performed_by: null,
              };
        return HttpResponse.json({
          data: [row],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
        });
      },
    ),
  );
}

describe("OutstandingCreditReportPage", () => {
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
    serveOutstanding();
    serveOutstandingHistory();
  });

  it("renders rows from the mocked response", async () => {
    render(<OutstandingCreditReportPage />);
    expect(await screen.findByText("Athalia Adia")).toBeInTheDocument();
    expect(screen.getByText("S-0001")).toBeInTheDocument();
    expect(screen.getByText("Jomar Dela Cruz")).toBeInTheDocument();
  });

  it("renders the summary cards from the mocked summary", async () => {
    render(<OutstandingCreditReportPage />);
    expect(await screen.findByText("Students With Credit")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Total Outstanding")).toBeInTheDocument();
    expect(screen.getByText("₱620.00")).toBeInTheDocument();
  });

  it("shows the empty state when no students have outstanding credit", async () => {
    serveOutstanding({
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 25, total: 0 },
      summary: { students_with_credit: 0, total_outstanding_credit: 0 },
    });
    render(<OutstandingCreditReportPage />);
    expect(
      await screen.findByText("No students with outstanding credit found."),
    ).toBeInTheDocument();
  });

  it("shows the screen's own error text when the request fails", async () => {
    server.use(
      http.get(`${API}/reports/credits/outstanding`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<OutstandingCreditReportPage />);
    expect(
      await screen.findByText(
        "Failed to load outstanding credit data. Please try again.",
      ),
    ).toBeInTheDocument();
  });

  // --- Requests ---------------------------------------------------------------

  it("sends the search term as a query param", async () => {
    const urls: URL[] = [];
    serveOutstanding({}, (url) => urls.push(url));
    render(<OutstandingCreditReportPage />);
    await screen.findByText("Athalia Adia");

    fireEvent.change(
      screen.getByLabelText("Search by student name or number"),
      { target: { value: "Athalia" } },
    );

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("search")).toBe("Athalia"),
    );
  });

  it("sends grade as a query param when a grade is selected, and omits it for All Grades", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveOutstanding({}, (url) => urls.push(url));
    render(<OutstandingCreditReportPage />);
    await screen.findByText("Athalia Adia");

    expect(urls.at(-1)?.searchParams.has("grade")).toBe(false);

    await user.selectOptions(
      screen.getByDisplayValue("All Grades"),
      "Grade 5",
    );

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("grade")).toBe("Grade 5"),
    );
  });

  it("sends sort=name when Name (A–Z) is selected, and omits sort for the default", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveOutstanding({}, (url) => urls.push(url));
    render(<OutstandingCreditReportPage />);
    await screen.findByText("Athalia Adia");

    expect(urls.at(-1)?.searchParams.has("sort")).toBe(false);

    await user.selectOptions(
      screen.getByDisplayValue("Highest credit owed"),
      "name",
    );

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("sort")).toBe("name"),
    );
  });

  it("sends the page number as a query param and re-fires the request on pagination", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/reports/credits/outstanding`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({
          data: rows,
          meta: {
            current_page: 1,
            last_page: 2,
            per_page: 1,
            total: 2,
          } satisfies PaginatedMeta,
          summary,
        });
      }),
    );
    render(<OutstandingCreditReportPage />);
    await screen.findByText("Athalia Adia");

    const countBefore = urls.length;
    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => expect(urls.length).toBeGreaterThan(countBefore));
    expect(urls.at(-1)?.searchParams.get("page")).toBe("2");
  });

  // --- Actions ---------------------------------------------------------------

  it("clicking a row renders the expand panel with both history sections", async () => {
    const user = userEvent.setup();
    render(<OutstandingCreditReportPage />);
    await screen.findByText("Athalia Adia");

    expect(
      screen.queryByRole("table", { name: "Credit history" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByText("Athalia Adia"));

    expect(
      await screen.findByRole("table", { name: "Credit history" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: "Paid history" }),
    ).toBeInTheDocument();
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
    render(<OutstandingCreditReportPage />);

    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
    expect(
      screen.getByText("You don't have permission to view this report."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Students With Credit")).not.toBeInTheDocument();
  });

  it("does not fetch the outstanding credit report for a role without admin or manager", () => {
    const urls: URL[] = [];
    serveOutstanding({}, (url) => urls.push(url));
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: staffUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<OutstandingCreditReportPage />);

    expect(urls).toHaveLength(0);
  });
});
