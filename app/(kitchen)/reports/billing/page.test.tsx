import { http, HttpResponse } from "msw";
import React from "react";

import { render, screen } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/reports/billing",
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

import BillingReportPage from "./page";

import type {
  BillingPayment,
  BillingSummary,
  PaginatedMeta,
} from "@/lib/api/reports";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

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
    server.use(
      http.get(`${API}/reports/billing`, () =>
        HttpResponse.json({
          data: [
            {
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
            },
          ],
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 25,
            total: 1,
          } satisfies PaginatedMeta,
          summary: {
            total_subscribers: 1,
            total_collected: 15,
            total_outstanding: 0,
            collection_rate: 100,
          } satisfies BillingSummary,
        } satisfies {
          data: BillingPayment[];
          meta: PaginatedMeta;
          summary: BillingSummary;
        }),
      ),
    );
  });

  it("shows the amount with a thousands separator (F-5)", async () => {
    render(<BillingReportPage />);
    expect(await screen.findByText("₱1,500.00")).toBeInTheDocument();
  });
});
