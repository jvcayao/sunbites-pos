import { http, HttpResponse } from "msw";
import React from "react";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor, fireEvent } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";
import type {
  WalletReportRow,
  WalletSummary,
  PaginatedMeta,
} from "@/lib/api/reports";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  usePathname: () => "/reports/wallet",
}));

jest.mock("@/lib/api/reports", () => {
  const actual = jest.requireActual("@/lib/api/reports");
  return { ...actual, exportReport: jest.fn() };
});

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

import WalletReportPage from "./page";

import { exportReport } from "@/lib/api/reports";

const mockExportReport = jest.mocked(exportReport);

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

const rows: WalletReportRow[] = [
  {
    id: 1,
    student_name: "Lily Cielo",
    grade_level: "Grade 4",
    current_balance: 250,
    outstanding_credit: 0,
    total_credited: 500,
    total_debited: 250,
    last_transaction: "2026-07-20 10:00:00",
  },
  {
    id: 2,
    student_name: "Jomar Dela Cruz",
    grade_level: "Grade 5",
    current_balance: 50,
    outstanding_credit: 120,
    total_credited: 300,
    total_debited: 250,
    last_transaction: null,
  },
];

const summary: WalletSummary = {
  total_credits: 800,
  total_debits: 500,
  net_movement: 300,
  students_below_100: 1,
  total_outstanding_credit: 120,
  students_with_credit: 1,
};

function serveWallet(
  overrides: Partial<{
    data: WalletReportRow[];
    meta: PaginatedMeta;
    summary: WalletSummary;
  }> = {},
  onRequest?: (url: URL) => void,
) {
  server.use(
    http.get(`${API}/reports/wallet`, ({ request }) => {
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

function serveWalletHistory() {
  server.use(
    http.get(`${API}/reports/wallet/:studentId/history`, ({ request }) => {
      const type = new URL(request.url).searchParams.get("type");
      const row =
        type === "topups"
          ? {
              id: 1,
              date: "2026-07-20T00:00:00+08:00",
              description: "",
              amount: 300,
              added_by: "Maris Cayao",
            }
          : {
              id: 1,
              date: "2026-07-22T00:00:00+08:00",
              description: "Rice Meal",
              amount: 85,
            };
      return HttpResponse.json({
        data: [row],
        meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
      });
    }),
  );
}

describe("WalletReportPage", () => {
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
    serveWallet();
    serveWalletHistory();
  });

  it("deliberately labels total_credits as Total Deposits, not Total Credits", async () => {
    render(<WalletReportPage />);
    expect(await screen.findByText("Total Deposits")).toBeInTheDocument();
    expect(screen.queryByText("Total Credits")).not.toBeInTheDocument();
  });

  it("shows the low-balance warning banner with correct singular grammar (F-23)", async () => {
    render(<WalletReportPage />);
    const paragraph = await screen.findByText(
      /has a wallet balance below ₱100\.00/,
    );
    expect(paragraph.textContent).toBe(
      "1 student has a wallet balance below ₱100.00. Consider sending a top-up reminder.",
    );
  });

  it("pluralizes both the noun and the verb in the low-balance banner for more than one student (F-23)", async () => {
    serveWallet({ summary: { ...summary, students_below_100: 2 } });
    render(<WalletReportPage />);
    const paragraph = await screen.findByText(
      /have a wallet balance below ₱100\.00/,
    );
    expect(paragraph.textContent).toBe(
      "2 students have a wallet balance below ₱100.00. Consider sending a top-up reminder.",
    );
  });

  it("hides the low-balance banner when students_below_100 is 0", async () => {
    serveWallet({ summary: { ...summary, students_below_100: 0 } });
    render(<WalletReportPage />);
    await screen.findByText("Lily Cielo");
    expect(
      screen.queryByText(/wallet balance below ₱100\.00/),
    ).not.toBeInTheDocument();
  });

  it("labels the Credit Owed card with the student count, singular and plural", async () => {
    render(<WalletReportPage />);
    expect(
      await screen.findByText("Credit Owed · 1 student"),
    ).toBeInTheDocument();

    serveWallet({ summary: { ...summary, students_with_credit: 2 } });
    render(<WalletReportPage />);
    expect(
      await screen.findByText("Credit Owed · 2 students"),
    ).toBeInTheDocument();
  });

  it("formats a null last_transaction as —", async () => {
    render(<WalletReportPage />);
    await screen.findByText("Jomar Dela Cruz");
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  // --- States ---------------------------------------------------------------

  it("shows a loading skeleton before wallet data arrives", () => {
    server.use(http.get(`${API}/reports/wallet`, () => new Promise(() => {})));
    render(<WalletReportPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the empty state when no wallet records match", async () => {
    serveWallet({
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 25, total: 0 },
      summary: {
        total_credits: 0,
        total_debits: 0,
        net_movement: 0,
        students_below_100: 0,
        total_outstanding_credit: 0,
        students_with_credit: 0,
      },
    });
    render(<WalletReportPage />);
    expect(
      await screen.findByText("No wallet data found."),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the screen's own error text when the wallet request fails", async () => {
    server.use(
      http.get(`${API}/reports/wallet`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<WalletReportPage />);
    expect(
      await screen.findByText("Failed to load wallet data. Please try again."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded table", async () => {
    render(<WalletReportPage />);
    await screen.findByText("Lily Cielo");
    expectRenderFixture("loaded");
  });

  // --- Requests ---------------------------------------------------------------

  it("sends the from/to date filters as query params and resets the page", async () => {
    const urls: URL[] = [];
    serveWallet({}, (url) => urls.push(url));
    render(<WalletReportPage />);
    await screen.findByText("Lily Cielo");

    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-01-01" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-01-31" },
    });

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("date_from")).toBe("2026-01-01"),
    );
    expect(urls.at(-1)?.searchParams.get("date_to")).toBe("2026-01-31");
    expect(urls.at(-1)?.searchParams.get("page")).toBe("1");
  });

  it("sends the page number as a string query param and re-fires the request on pagination", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/reports/wallet`, ({ request }) => {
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
    render(<WalletReportPage />);
    await screen.findByText("Lily Cielo");

    const countBefore = urls.length;
    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => expect(urls.length).toBeGreaterThan(countBefore));
    expect(urls.at(-1)?.searchParams.get("page")).toBe("2");
  });

  // --- Actions ---------------------------------------------------------------

  it("expanding a row renders its WalletHistoryPanel; collapsing removes it", async () => {
    const user = userEvent.setup();
    render(<WalletReportPage />);
    await screen.findByText("Lily Cielo");

    expect(
      screen.queryByRole("table", { name: "Purchase history" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByText("Lily Cielo"));
    expect(
      await screen.findByRole("table", { name: "Purchase history" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: "Top-up history" }),
    ).toBeInTheDocument();

    await user.click(screen.getByText("Lily Cielo"));
    await waitFor(() =>
      expect(
        screen.queryByRole("table", { name: "Purchase history" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("expanding a different row collapses the previously expanded one", async () => {
    const user = userEvent.setup();
    render(<WalletReportPage />);
    await screen.findByText("Lily Cielo");

    await user.click(screen.getByText("Lily Cielo"));
    await screen.findByRole("table", { name: "Purchase history" });

    await user.click(screen.getByText("Jomar Dela Cruz"));

    await waitFor(() =>
      expect(
        screen.getAllByRole("table", { name: "Purchase history" }),
      ).toHaveLength(1),
    );
  });

  it("changing the date filter collapses an expanded row", async () => {
    const user = userEvent.setup();
    render(<WalletReportPage />);
    await screen.findByText("Lily Cielo");

    await user.click(screen.getByText("Lily Cielo"));
    await screen.findByRole("table", { name: "Purchase history" });

    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-01-01" },
    });

    await waitFor(() =>
      expect(
        screen.queryByRole("table", { name: "Purchase history" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("clicking Export to Excel calls exportReport with the current date filters", async () => {
    const user = userEvent.setup();
    render(<WalletReportPage />);
    await screen.findByText("Lily Cielo");

    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-01-01" },
    });
    await waitFor(() => expect(mockExportReport).not.toHaveBeenCalled());

    await user.click(screen.getByRole("button", { name: /export to excel/i }));

    expect(mockExportReport).toHaveBeenCalledTimes(1);
    const [path, params] = mockExportReport.mock.calls[0];
    expect(path).toBe("reports/wallet");
    expect(params).toMatchObject({ date_from: "2026-01-01" });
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
    render(<WalletReportPage />);

    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /export to excel/i }),
    ).not.toBeInTheDocument();
    expectRenderFixture("access-restricted");
  });

  it("does not fetch the wallet report for a role without admin or manager", () => {
    const urls: URL[] = [];
    serveWallet({}, (url) => urls.push(url));
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: staffUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<WalletReportPage />);

    expect(urls).toHaveLength(0);
  });
});
