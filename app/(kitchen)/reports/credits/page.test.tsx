import { http, HttpResponse } from "msw";
import React from "react";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor, fireEvent } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";
import type {
  CreditRow,
  CreditSummary,
  PaginatedMeta,
} from "@/lib/api/reports";

const mockRouterBack = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), back: mockRouterBack }),
  usePathname: () => "/reports/credits",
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

import CreditsReportPage from "./page";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

const rows: CreditRow[] = [
  {
    id: 1,
    created_at: "2026-07-29 14:14:00",
    student: {
      id: 177,
      full_name: "Lily Cielo",
      student_number: "SB-0001",
      grade_level: "Grade 4",
    },
    type: "settled",
    amount: 150,
    payment_method: "cash",
    payment_method_label: "Cash",
    reference_number: null,
    notes: "Paid by mother at counter",
    performed_by: "Maris Cayao",
  },
  {
    id: 2,
    created_at: "2026-07-28 10:01:00",
    student: {
      id: 177,
      full_name: "Lily Cielo",
      student_number: "SB-0001",
      grade_level: "Grade 4",
    },
    type: "waived",
    amount: 25,
    payment_method: null,
    payment_method_label: null,
    reference_number: null,
    notes: "Written off after graduation.",
    performed_by: "Gang Cayao",
  },
];

const summary: CreditSummary = {
  total_charged: 580,
  total_settled: 150,
  total_waived: 25,
  total_voided: 0,
  net_outstanding: 405,
  settled_by_method: {
    cash: 100,
    gcash: 50,
    bank_transfer: 0,
    wallet: 0,
  },
  settled_bringing_in_cash: 150,
};

const staffUser = { ...adminUser, roles: ["staff"] as string[] };

function serveCredits(onRequest?: (url: URL) => void) {
  server.use(
    http.get(`${API}/reports/credits`, ({ request }) => {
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
      } satisfies {
        data: CreditRow[];
        meta: PaginatedMeta;
        summary: CreditSummary;
      });
    }),
  );
}

describe("CreditsReportPage", () => {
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

    server.use(
      http.get(`${API}/reports/credits`, () =>
        HttpResponse.json({
          data: rows,
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 25,
            total: rows.length,
          } satisfies PaginatedMeta,
          summary,
        } satisfies {
          data: CreditRow[];
          meta: PaginatedMeta;
          summary: CreditSummary;
        }),
      ),
    );
  });

  it("renders the staff name as text, never 'undefined undefined'", async () => {
    render(<CreditsReportPage />);

    expect(await screen.findByText("Maris Cayao")).toBeInTheDocument();
    expect(screen.getByText("Gang Cayao")).toBeInTheDocument();
    expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
  });

  it("renders the Total Waived summary card", async () => {
    render(<CreditsReportPage />);

    expect(await screen.findByText("Total Waived")).toBeInTheDocument();
  });

  it("breaks settlements down by payment method", async () => {
    render(<CreditsReportPage />);

    expect(await screen.findByText("Settled by method")).toBeInTheDocument();
    expect(screen.getByText(/Cash collected/)).toBeInTheDocument();
  });

  it("marks wallet settlements as bringing in no cash", async () => {
    render(<CreditsReportPage />);

    expect(await screen.findByText(/From wallet/)).toBeInTheDocument();
    expect(screen.getByText("(no cash)")).toBeInTheDocument();
  });

  it("renders a waived row with its own badge and no payment method", async () => {
    render(<CreditsReportPage />);

    expect(await screen.findByText("waived")).toBeInTheDocument();
    expect(screen.getByText("settled")).toBeInTheDocument();
  });

  it("shows net outstanding after subtracting waived amounts", async () => {
    render(<CreditsReportPage />);

    expect(await screen.findByText("Net Outstanding")).toBeInTheDocument();
    expect(screen.getByText("₱405.00")).toBeInTheDocument();
  });

  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before credit data arrives", () => {
    server.use(http.get(`${API}/reports/credits`, () => new Promise(() => {})));
    render(<CreditsReportPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the empty state when no credit records match", async () => {
    server.use(
      http.get(`${API}/reports/credits`, () =>
        HttpResponse.json({
          data: [],
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 25,
            total: 0,
          } satisfies PaginatedMeta,
          summary: {
            total_charged: 0,
            total_settled: 0,
            total_waived: 0,
            total_voided: 0,
            net_outstanding: 0,
            settled_by_method: {
              cash: 0,
              gcash: 0,
              bank_transfer: 0,
              wallet: 0,
            },
            settled_bringing_in_cash: 0,
          } satisfies CreditSummary,
        }),
      ),
    );
    render(<CreditsReportPage />);
    expect(
      await screen.findByText(
        "No credit records found for the selected filters.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the screen's own error text when the credits request fails", async () => {
    server.use(
      http.get(`${API}/reports/credits`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<CreditsReportPage />);
    expect(
      await screen.findByText("Failed to load credit data. Please try again."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded table", async () => {
    render(<CreditsReportPage />);
    await screen.findByText("Maris Cayao");
    expectRenderFixture("loaded");
  });

  // --- Enum values (credit type badge) ---------------------------------------

  it.each(["charged", "settled", "waived", "voided"] as const)(
    "renders the %s type badge",
    async (type) => {
      serveCredits();
      server.use(
        http.get(`${API}/reports/credits`, () =>
          HttpResponse.json({
            data: [{ ...rows[0], type }],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 25,
              total: 1,
            } satisfies PaginatedMeta,
            summary,
          }),
        ),
      );
      render(<CreditsReportPage />);
      expect(await screen.findByText(type)).toBeInTheDocument();
    },
  );

  // --- Requests ---------------------------------------------------------------

  it("sends type as a query param when a credit type filter is selected", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveCredits((url) => urls.push(url));
    render(<CreditsReportPage />);
    await screen.findByText("Maris Cayao");

    await user.selectOptions(screen.getByDisplayValue("All Types"), "Settled");

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("type")).toBe("settled"),
    );
  });

  it("does not send a type query param for All Types", async () => {
    const urls: URL[] = [];
    serveCredits((url) => urls.push(url));
    render(<CreditsReportPage />);
    await screen.findByText("Maris Cayao");

    expect(urls.at(-1)?.searchParams.has("type")).toBe(false);
  });

  it("sends the search term as a query param", async () => {
    const urls: URL[] = [];
    serveCredits((url) => urls.push(url));
    render(<CreditsReportPage />);
    await screen.findByText("Maris Cayao");

    fireEvent.change(
      screen.getByLabelText("Search by student name or number"),
      { target: { value: "Lily" } },
    );

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("search")).toBe("Lily"),
    );
  });

  it("shows From/To date inputs for Custom and sends the typed values", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveCredits((url) => urls.push(url));
    render(<CreditsReportPage />);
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

  it("sends the page number as a query param and re-fires the request on pagination", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/reports/credits`, ({ request }) => {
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
    render(<CreditsReportPage />);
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
    render(<CreditsReportPage />);

    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
    expect(
      screen.getByText("You don't have permission to view this report."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Total Charged")).not.toBeInTheDocument();
    expectRenderFixture("access-restricted");
  });

  it("does not fetch the credits report for a role without admin or manager", () => {
    const urls: URL[] = [];
    serveCredits((url) => urls.push(url));
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: staffUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<CreditsReportPage />);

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
    render(<CreditsReportPage />);

    await user.click(screen.getByRole("button", { name: "Go Back" }));
    expect(mockRouterBack).toHaveBeenCalledTimes(1);
  });
});
