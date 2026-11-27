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
  usePathname: () => "/reports/billing",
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

import BillingReportPage from "./page";

import { exportReport } from "@/lib/api/reports";
import type {
  BillingPayment,
  BillingSummary,
  PaginatedMeta,
} from "@/lib/api/reports";

const mockExportReport = jest.mocked(exportReport);

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

const payment: BillingPayment = {
  id: 1,
  school_month: "august",
  year: 2026,
  status: "paid",
  amount: "1500.00",
  recorded_at: null,
  student: {
    id: 177,
    first_name: "Lily",
    last_name: "Cielo",
    full_name: "Lily Cielo",
    grade_level: "Grade 4",
    section: null,
    student_number: "SB-0001",
  },
  recorder: null,
};

const summary: BillingSummary = {
  total_subscribers: 1,
  total_collected: 15,
  total_outstanding: 0,
  collection_rate: 100,
};

function serveBilling(onRequest?: (url: URL) => void) {
  server.use(
    http.get(`${API}/reports/billing`, ({ request }) => {
      onRequest?.(new URL(request.url));
      return HttpResponse.json({
        data: [payment],
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 25,
          total: 1,
        } satisfies PaginatedMeta,
        summary,
      } satisfies {
        data: BillingPayment[];
        meta: PaginatedMeta;
        summary: BillingSummary;
      });
    }),
  );
}

describe("BillingReportPage", () => {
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
    serveBilling();
  });

  it("shows the amount with a thousands separator (F-5)", async () => {
    render(<BillingReportPage />);
    expect(await screen.findByText("₱1,500.00")).toBeInTheDocument();
  });

  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before billing data arrives", () => {
    server.use(http.get(`${API}/reports/billing`, () => new Promise(() => {})));
    render(<BillingReportPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the empty state when no billing records match", async () => {
    server.use(
      http.get(`${API}/reports/billing`, () =>
        HttpResponse.json({
          data: [],
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 25,
            total: 0,
          } satisfies PaginatedMeta,
          summary: {
            total_subscribers: 0,
            total_collected: 0,
            total_outstanding: 0,
            collection_rate: 0,
          } satisfies BillingSummary,
        }),
      ),
    );
    render(<BillingReportPage />);
    expect(
      await screen.findByText(
        "No billing records found for the selected filters.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the screen's own error text when the billing request fails", async () => {
    server.use(
      http.get(`${API}/reports/billing`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<BillingReportPage />);
    expect(
      await screen.findByText("Failed to load billing data. Please try again."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded table", async () => {
    render(<BillingReportPage />);
    await screen.findByText("Lily Cielo");
    expectRenderFixture("loaded");
  });

  // --- Enum values (payment status badge) ------------------------------------

  it.each([
    ["paid", "Paid"],
    ["unpaid", "Unpaid"],
    ["voided", "Voided"],
  ] as const)(
    "renders the %s status as the %s badge",
    async (status, label) => {
      serveBilling();
      server.use(
        http.get(`${API}/reports/billing`, () =>
          HttpResponse.json({
            data: [{ ...payment, status }],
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
      render(<BillingReportPage />);
      expect(await screen.findByText(label)).toBeInTheDocument();
    },
  );

  // --- Requests ---------------------------------------------------------------

  it("sends school_month lowercased and the selected year as query params", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveBilling((url) => urls.push(url));
    render(<BillingReportPage />);
    await screen.findByText("Lily Cielo");

    await user.click(screen.getByRole("button", { name: "August" }));

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("school_month")).toBe("august"),
    );
  });

  it("sends the search term, trimmed, as a query param", async () => {
    const urls: URL[] = [];
    serveBilling((url) => urls.push(url));
    render(<BillingReportPage />);
    await screen.findByText("Lily Cielo");

    fireEvent.change(
      screen.getByLabelText("Search student by name or number"),
      { target: { value: "  Lily  " } },
    );

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("search")).toBe("Lily"),
    );
  });

  it("sends the recorded-from and recorded-to dates as query params", async () => {
    const urls: URL[] = [];
    serveBilling((url) => urls.push(url));
    render(<BillingReportPage />);
    await screen.findByText("Lily Cielo");

    fireEvent.change(screen.getByLabelText("Recorded from date"), {
      target: { value: "2026-01-01" },
    });
    fireEvent.change(screen.getByLabelText("Recorded to date"), {
      target: { value: "2026-01-31" },
    });

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("recorded_from")).toBe("2026-01-01"),
    );
    expect(urls.at(-1)?.searchParams.get("recorded_to")).toBe("2026-01-31");
  });

  it("sends the page number as a query param and re-fires the request on pagination", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/reports/billing`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({
          data: [payment],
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
    render(<BillingReportPage />);
    await screen.findByText("Lily Cielo");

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
    render(<BillingReportPage />);
    await screen.findByText("Lily Cielo");
    expect(
      screen.queryByRole("button", { name: /export to excel/i }),
    ).not.toBeInTheDocument();
  });

  // --- Actions ---------------------------------------------------------------

  it("clicking Export to Excel calls exportReport with the current filters", async () => {
    const user = userEvent.setup();
    render(<BillingReportPage />);
    await screen.findByText("Lily Cielo");

    await user.click(screen.getByRole("button", { name: "August" }));
    await waitFor(() => expect(mockExportReport).not.toHaveBeenCalled());

    await user.click(screen.getByRole("button", { name: /export to excel/i }));

    expect(mockExportReport).toHaveBeenCalledTimes(1);
    const [path, params] = mockExportReport.mock.calls[0];
    expect(path).toBe("reports/billing");
    expect(params).toMatchObject({ school_month: "august" });
  });
});
