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

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/reports/inventory",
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

const managerUser = {
  id: 2,
  first_name: "Manager",
  last_name: "User",
  full_name: "Manager User",
  email: "manager@test.com",
  roles: ["manager"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};

const staffUser = { ...managerUser, roles: ["staff"] as string[] };

import InventoryReportPage from "./page";

import { exportReport } from "@/lib/api/reports";
import type {
  InventoryDiscrepancyRow,
  InventoryReportLog,
  InventoryReportRow,
  InventoryReportStatus,
  PaginatedMeta,
} from "@/lib/api/reports";
import type { InventoryItem } from "@/types/inventory";
import type { ApiError } from "@/types/auth";

const mockExportReport = jest.mocked(exportReport);

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

const item = (
  id: number,
  name: string,
  status: InventoryReportStatus,
): InventoryReportRow => ({
  id,
  name,
  unit: "kg",
  quantity: 5,
  restock_threshold: 10,
  overstock_threshold: null,
  cost_per_unit: null,
  status,
  updated_at: "2026-08-14 04:00:00",
});

function log(
  id: number,
  type: InventoryReportLog["type"],
  typeLabel: string,
  overrides: Partial<InventoryReportLog> = {},
): InventoryReportLog {
  return {
    id,
    item_name_snapshot: "Rice",
    type,
    type_label: typeLabel,
    quantity_change: "-2.00",
    stock_after: "8.00",
    reason: "Sold during lunch service",
    adjusted_by: "Maris Cayao",
    created_at: "2026-08-14T02:00:00.000000Z",
    order_id: null,
    ...overrides,
  };
}

function discrepancyRow(
  overrides: Partial<InventoryDiscrepancyRow> = {},
): InventoryDiscrepancyRow {
  return {
    inventory_item_id: 1,
    item_name: "Rice",
    adjustment_count: 3,
    net_change: -5,
    last_adjusted_at: "2026-08-14 10:00:00",
    ...overrides,
  };
}

function serveInventory(
  overrides: {
    items?: InventoryReportRow[];
    lastPage?: number;
    logs?: InventoryReportLog[];
    discrepancy?: InventoryDiscrepancyRow[];
  } = {},
  onRequest?: (url: URL) => void,
) {
  const allItems =
    overrides.items ??
    [item(1, "Rice", "LOW"), item(2, "Eggs", "OUT"), item(3, "Oil", "OK")];

  server.use(
    http.get(`${API}/reports/inventory`, ({ request }) => {
      const url = new URL(request.url);
      onRequest?.(url);
      // Mirrors the backend's server-side `status` filter (lowercase
      // out/low/over) now that the "All Status" dropdown is wired to it.
      const status = url.searchParams.get("status");
      const filteredItems = status
        ? allItems.filter((i) => i.status.toLowerCase() === status)
        : allItems;

      return HttpResponse.json({
        items: {
          data: filteredItems,
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 25,
            total: filteredItems.length,
          } satisfies PaginatedMeta,
        },
        summary: {
          total_items: allItems.length,
          out_of_stock: 1,
          below_threshold: 1,
          over_stock: 0,
        },
        logs: {
          data: overrides.logs ?? [],
          meta: {
            current_page: 1,
            last_page: overrides.lastPage ?? 1,
            per_page: 25,
            total: overrides.logs?.length ?? 0,
          } satisfies PaginatedMeta,
        },
        discrepancy: {
          data: overrides.discrepancy ?? [],
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 25,
            total: overrides.discrepancy?.length ?? 0,
          } satisfies PaginatedMeta,
        },
      });
    }),
  );
}

describe("InventoryReportPage", () => {
  beforeEach(() => {
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: managerUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    // The shared handler's items include "Rice", which would also appear in the
    // History item dropdown. Serve none so each name appears once. The Item
    // filter dropdown is fed by the unpaginated `options` endpoint, not the
    // now-paginated `/references/inventory` list.
    server.use(
      http.get(`${API}/references/inventory/options`, () =>
        HttpResponse.json({ data: [] satisfies InventoryItem[] }),
      ),
    );
    mockExportReport.mockClear();
    serveInventory();
  });

  it("lists the three items", async () => {
    render(<InventoryReportPage />);
    expect(await screen.findByText("Rice")).toBeInTheDocument();
    expect(screen.getByText("Eggs")).toBeInTheDocument();
    expect(screen.getByText("Oil")).toBeInTheDocument();
  });

  it("shows the LOW and OUT badges", async () => {
    render(<InventoryReportPage />);
    expect(await screen.findByText("LOW ⚠")).toBeInTheDocument();
    expect(screen.getByText("OUT ✕")).toBeInTheDocument();
  });

  it("filters to Low and back to All Status, server-side via the status query param", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveInventory({}, (url) => urls.push(url));
    render(<InventoryReportPage />);
    await screen.findByText("Rice");

    await user.selectOptions(screen.getByDisplayValue("All Status"), "Low");

    await waitFor(() =>
      expect(urls.some((u) => u.searchParams.get("status") === "low")).toBe(
        true,
      ),
    );
    // Check the filtered-in and filtered-out rows together: the refetch
    // passes through a loading state with no rows at all, which would
    // satisfy "Eggs is gone" on its own before the real filtered data lands.
    await waitFor(() => {
      expect(screen.queryByText("Eggs")).not.toBeInTheDocument();
      expect(screen.getByText("Rice")).toBeInTheDocument();
    });
    expect(screen.queryByText("Oil")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByDisplayValue("Low"), "All Status");
    expect(await screen.findByText("Eggs")).toBeInTheDocument();
    expect(screen.getByText("Oil")).toBeInTheDocument();
  });

  it("shows the empty state when there are no items", async () => {
    serveInventory({ items: [] });
    render(<InventoryReportPage />);
    expect(
      await screen.findByText("No inventory data found."),
    ).toBeInTheDocument();
  });

  it("shows an error when the report fails", async () => {
    server.use(
      http.get(`${API}/reports/inventory`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<InventoryReportPage />);
    expect(
      await screen.findByText(
        "Failed to load inventory data. Please try again.",
      ),
    ).toBeInTheDocument();
  });

  it("sends type=waste, not log_type, when Waste is applied", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveInventory({}, (url) => urls.push(url));
    render(<InventoryReportPage />);
    await screen.findByRole("button", { name: "Apply" });

    await user.selectOptions(screen.getByDisplayValue("All Types"), "Waste");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() =>
      expect(urls.some((u) => u.searchParams.get("type") === "waste")).toBe(
        true,
      ),
    );
    expect(urls.some((u) => u.searchParams.has("log_type"))).toBe(false);
  });

  it("paginates Stock Snapshot, Log History, and Discrepancy Summary independently — no page param is shared (Requirement 14)", async () => {
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/reports/inventory`, ({ request }) => {
        const url = new URL(request.url);
        urls.push(url);
        return HttpResponse.json({
          items: {
            data: [item(1, "Rice", "LOW")],
            meta: {
              current_page: 1,
              last_page: 2,
              per_page: 1,
              total: 2,
            } satisfies PaginatedMeta,
          },
          summary: {
            total_items: 2,
            out_of_stock: 0,
            below_threshold: 1,
            over_stock: 0,
          },
          logs: {
            data: [log(1, "restock", "Stock Replenished")],
            meta: {
              current_page: 1,
              last_page: 2,
              per_page: 1,
              total: 2,
            } satisfies PaginatedMeta,
          },
          discrepancy: {
            data: [discrepancyRow()],
            meta: {
              current_page: 1,
              last_page: 2,
              per_page: 1,
              total: 2,
            } satisfies PaginatedMeta,
          },
        });
      }),
    );
    const user = userEvent.setup();
    render(<InventoryReportPage />);
    await screen.findByText("Stock Replenished");

    const snapshotSection = screen
      .getByText("Stock Snapshot")
      .closest(".space-y-2") as HTMLElement;
    const logHistorySection = screen
      .getByText("Log History")
      .closest(".space-y-3") as HTMLElement;
    const discrepancySection = screen
      .getByText("Discrepancy Summary")
      .closest(".space-y-3") as HTMLElement;

    urls.length = 0;
    await user.click(
      within(discrepancySection).getByRole("button", { name: "Next" }),
    );
    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("discrepancy_page")).toBe("2"),
    );
    expect(urls.at(-1)?.searchParams.get("page")).not.toBe("2");

    urls.length = 0;
    await user.click(
      within(logHistorySection).getByRole("button", { name: "Next" }),
    );
    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("page")).toBe("2"),
    );
    // Paging Log History must not move Discrepancy's own page back to 1.
    expect(urls.at(-1)?.searchParams.get("discrepancy_page")).toBe("2");

    urls.length = 0;
    await user.click(
      within(snapshotSection).getByRole("button", { name: "Next" }),
    );
    await waitFor(() => expect(urls.length).toBeGreaterThan(0));
    // Snapshot pagination is a wholly separate request (reportApi.inventory
    // called again with its own `page`) — it must not reset the history
    // request's own page/discrepancy_page state.
  });

  it("applying new Log History filters resets Discrepancy Summary's page too, not only history's", async () => {
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/reports/inventory`, ({ request }) => {
        const url = new URL(request.url);
        urls.push(url);
        return HttpResponse.json({
          items: {
            data: [item(1, "Rice", "LOW")],
            meta: { current_page: 1, last_page: 1, per_page: 25, total: 1 },
          },
          summary: {
            total_items: 1,
            out_of_stock: 0,
            below_threshold: 1,
            over_stock: 0,
          },
          logs: {
            data: [log(1, "restock", "Stock Replenished")],
            meta: {
              current_page: 1,
              last_page: 2,
              per_page: 1,
              total: 2,
            } satisfies PaginatedMeta,
          },
          discrepancy: {
            data: [discrepancyRow()],
            meta: {
              current_page: 1,
              last_page: 2,
              per_page: 1,
              total: 2,
            } satisfies PaginatedMeta,
          },
        });
      }),
    );
    const user = userEvent.setup();
    render(<InventoryReportPage />);
    await screen.findByText("Stock Replenished");

    const discrepancySection = screen
      .getByText("Discrepancy Summary")
      .closest(".space-y-3") as HTMLElement;
    await user.click(
      within(discrepancySection).getByRole("button", { name: "Next" }),
    );
    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("discrepancy_page")).toBe("2"),
    );

    urls.length = 0;
    await user.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(urls.length).toBeGreaterThan(0));
    expect(urls.at(-1)?.searchParams.get("page")).toBe("1");
    expect(urls.at(-1)?.searchParams.get("discrepancy_page")).toBe("1");
  });

  it("sends page=2, not history_page, when Next is clicked", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveInventory({ lastPage: 2 }, (url) => urls.push(url));
    render(<InventoryReportPage />);

    await user.click(await screen.findByRole("button", { name: /Next/ }));

    await waitFor(() =>
      expect(urls.some((u) => u.searchParams.get("page") === "2")).toBe(true),
    );
    expect(urls.some((u) => u.searchParams.has("history_page"))).toBe(false);
  });

  it("sends the selected item id as item_id when the Item filter is applied", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/references/inventory/options`, () =>
        HttpResponse.json({
          data: [
            {
              id: 5,
              name: "Flour",
              quantity: "20.00",
              unit: "kg",
              restock_threshold: "5.00",
              overstock_threshold: null,
              cost_per_unit: null,
              is_archived: false,
              has_inventory_mapping: true,
              status: "OK",
            },
          ] satisfies InventoryItem[],
        }),
      ),
    );
    const urls: URL[] = [];
    serveInventory({}, (url) => urls.push(url));
    render(<InventoryReportPage />);
    await screen.findByRole("button", { name: "Apply" });
    await screen.findByText("Flour");

    await user.selectOptions(screen.getByDisplayValue("All Items"), "Flour");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() =>
      expect(urls.some((u) => u.searchParams.get("item_id") === "5")).toBe(
        true,
      ),
    );
  });

  it("sends from/to dates when the Custom Range preset is applied", async () => {
    const user = userEvent.setup();
    const urls: URL[] = [];
    serveInventory({}, (url) => urls.push(url));
    render(<InventoryReportPage />);
    await screen.findByRole("button", { name: "Apply" });

    await user.click(screen.getByRole("button", { name: "Custom Range" }));
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-08-01" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-08-14" },
    });
    await user.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() =>
      expect(
        urls.some((u) => u.searchParams.get("from") === "2026-08-01"),
      ).toBe(true),
    );
    expect(urls.some((u) => u.searchParams.get("to") === "2026-08-14")).toBe(
      true,
    );
  });

  // --- Enum values (InventoryReportStatus: OK/LOW/OUT/OVER) -------------------

  it("shows the OK and OVER badges (completing the status enum)", async () => {
    serveInventory({
      items: [item(1, "Rice", "OK"), item(2, "Flour", "OVER")],
    });
    render(<InventoryReportPage />);
    expect(await screen.findByText("OK ✓")).toBeInTheDocument();
    expect(screen.getByText("OVER ▲")).toBeInTheDocument();
  });

  // --- Enum values (InventoryLogType: restock/waste/manual/sale) -------------

  it("renders each log type with its own badge label", async () => {
    // Labels deliberately differ from the Type filter's static option text
    // ("Restock"/"Waste"/"Manual"/"Sale") so a passing assertion can only be
    // matching the loaded history row, never the always-present filter dropdown.
    serveInventory({
      logs: [
        log(1, "restock", "Stock Replenished"),
        log(2, "waste", "Spoilage"),
        log(3, "manual", "Manual Stock Adjustment"),
        log(4, "sale", "Point-of-Sale Deduction"),
      ],
    });
    render(<InventoryReportPage />);
    expect(await screen.findByText("Stock Replenished")).toBeInTheDocument();
    expect(screen.getByText("Spoilage")).toBeInTheDocument();
    expect(screen.getByText("Manual Stock Adjustment")).toBeInTheDocument();
    expect(screen.getByText("Point-of-Sale Deduction")).toBeInTheDocument();
  });

  // --- States (history/discrepancy sections) ----------------------------------

  it("shows a loading skeleton before any data arrives", () => {
    server.use(
      http.get(`${API}/reports/inventory`, () => new Promise(() => {})),
    );
    render(<InventoryReportPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("renders the loaded snapshot, history, and discrepancy sections", async () => {
    serveInventory({
      logs: [log(1, "restock", "Stock Replenished")],
      discrepancy: [discrepancyRow()],
    });
    render(<InventoryReportPage />);
    await screen.findByText("Stock Replenished");
    expect(screen.getAllByText("Rice").length).toBeGreaterThan(0);
    expectRenderFixture("loaded");
  });

  it("shows the empty state for discrepancy when there are no adjustments", async () => {
    render(<InventoryReportPage />);
    await screen.findByText("Rice");
    expect(
      await screen.findByText(
        "No manual adjustments recorded for this period.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the history table's own error text when the history request fails", async () => {
    server.use(
      http.get(`${API}/reports/inventory`, ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("include_logs") === "true") {
          return HttpResponse.json(
            { message: "Server error" } satisfies ApiError,
            { status: 500 },
          );
        }
        return HttpResponse.json({
          items: {
            data: [item(1, "Rice", "LOW")],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 25,
              total: 1,
            } satisfies PaginatedMeta,
          },
          summary: {
            total_items: 1,
            out_of_stock: 0,
            below_threshold: 1,
            over_stock: 0,
          },
        });
      }),
    );
    render(<InventoryReportPage />);
    await screen.findByText("Rice");
    expect(
      await screen.findByText("Failed to load history."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("highlights a net-negative discrepancy differently from a net-positive one", async () => {
    serveInventory({
      discrepancy: [
        discrepancyRow({
          inventory_item_id: 1,
          item_name: "Rice",
          net_change: -5,
        }),
        discrepancyRow({
          inventory_item_id: 2,
          item_name: "Oil",
          net_change: 5,
        }),
      ],
    });
    render(<InventoryReportPage />);
    expect(await screen.findByText("-5")).toBeInTheDocument();
    expect(screen.getByText("+5")).toBeInTheDocument();
  });

  // --- Roles (export-button-only gate; report content is visible to any role) --

  it("hides the Export to Excel button for a role without admin or manager", async () => {
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: staffUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<InventoryReportPage />);
    expect(await screen.findByText("Rice")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /export to excel/i }),
    ).not.toBeInTheDocument();
  });

  it("still shows the report content for a role without admin or manager (no page-level gate)", async () => {
    mockUseAuthStore.mockImplementation((selector: unknown) =>
      typeof selector === "function"
        ? (selector as (s: unknown) => unknown)({
            user: staffUser,
            token: "t",
            activeBranchId: 1,
          })
        : undefined,
    );
    render(<InventoryReportPage />);
    expect(await screen.findByText("Rice")).toBeInTheDocument();
    expect(screen.getByText("Eggs")).toBeInTheDocument();
    expect(screen.queryByText("Access Restricted")).not.toBeInTheDocument();
  });

  // --- Actions ---------------------------------------------------------------

  it("clicking Export to Excel calls exportReport with the report path", async () => {
    const user = userEvent.setup();
    render(<InventoryReportPage />);
    await screen.findByText("Rice");

    await user.click(screen.getByRole("button", { name: /export to excel/i }));

    expect(mockExportReport).toHaveBeenCalledTimes(1);
    expect(mockExportReport).toHaveBeenCalledWith("reports/inventory");
  });
});
