import { http, HttpResponse } from "msw";
import { toast } from "sonner";

import { server } from "@/__tests__/mocks/server";
import { inventoryLogsFixture, paginated } from "@/__tests__/mocks/handlers";
import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import userEvent from "@testing-library/user-event";

import { useAuthStore, type AuthState } from "@/lib/store/auth";

import ReferencesInventoryPage from "./page";

import type {
  InventoryHistoryLog,
  InventoryItem,
  PaginatedResponse,
} from "@/types/inventory";
import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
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
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};

const supervisorUser = {
  ...adminUser,
  id: 2,
  first_name: "Super",
  last_name: "Visor",
  email: "supervisor@test.com",
  roles: ["supervisor"] as string[],
};

function setUser(user: typeof adminUser) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user,
      activeBranch: null,
    } as AuthState),
  );
}

beforeEach(() => {
  setUser(adminUser);
});

// Register history handler for tests (returns empty list)
beforeEach(() => {
  server.use(
    http.get(`${API}/references/inventory/history`, () =>
      HttpResponse.json({
        data: [],
        meta: { current_page: 1, last_page: 1, total: 0, per_page: 25 },
      } satisfies PaginatedResponse<InventoryHistoryLog>),
    ),
  );
});

// sonner's toast store is a module-level singleton outside React: an undismissed
// toast from one test can mask the assertion in the next.
afterEach(() => {
  toast.dismiss();
});

describe("ReferencesInventoryPage", () => {
  it("shows the loading skeleton before the list resolves", async () => {
    render(<ReferencesInventoryPage />);

    expect(
      screen.getByRole("table").querySelectorAll(".animate-pulse").length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");

    await screen.findByText("Rice");
    expect(
      screen.getByRole("table").querySelectorAll(".animate-pulse").length,
    ).toBe(0);
  });

  it("shows the empty state when there are no items", async () => {
    server.use(
      http.get(`${API}/references/inventory`, () =>
        HttpResponse.json(paginated([])),
      ),
    );

    render(<ReferencesInventoryPage />);

    expect(await screen.findByText("No inventory items.")).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("renders the Inventory and History tab navigation", () => {
    render(<ReferencesInventoryPage />);

    expect(
      screen.getByRole("button", { name: "Inventory" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "History" })).toBeInTheDocument();
  });

  it("renders inventory table with items", async () => {
    render(<ReferencesInventoryPage />);

    expect(await screen.findByText("Rice")).toBeInTheDocument();
    expect(screen.getByText("Chicken")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("displays correct status badges", async () => {
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");

    // Status badges now show "OK ✓" and "LOW ⚠"
    expect(screen.getByText("OK ✓")).toBeInTheDocument();
    expect(screen.getByText("LOW ⚠")).toBeInTheDocument();
  });

  it("displays OUT and OVER status badges", async () => {
    server.use(
      http.get(`${API}/references/inventory`, () =>
        HttpResponse.json(
          paginated([
            {
              id: 10,
              name: "Eggs",
              quantity: "0.00",
              unit: "pcs",
              restock_threshold: "12.00",
              overstock_threshold: null,
              cost_per_unit: null,
              is_archived: false,
              has_inventory_mapping: false,
              status: "OUT",
            },
            {
              id: 11,
              name: "Oil",
              quantity: "40.00",
              unit: "L",
              restock_threshold: "5.00",
              overstock_threshold: "30.00",
              cost_per_unit: "85.50",
              is_archived: false,
              has_inventory_mapping: false,
              status: "OVER",
            },
          ] satisfies InventoryItem[]),
        ),
      ),
    );

    render(<ReferencesInventoryPage />);

    expect(await screen.findByText("OUT ✕")).toBeInTheDocument();
    expect(screen.getByText("OVER ▲")).toBeInTheDocument();
  });

  it("the backend's OUT priority wins even though the item is also at or under its restock threshold (status is read verbatim, not recomputed client-side)", async () => {
    server.use(
      http.get(`${API}/references/inventory`, () =>
        HttpResponse.json(
          paginated([
            {
              id: 12,
              name: "Butter",
              quantity: "0.00",
              unit: "kg",
              restock_threshold: "5.00",
              overstock_threshold: null,
              cost_per_unit: null,
              is_archived: false,
              has_inventory_mapping: false,
              status: "OUT",
            },
          ] satisfies InventoryItem[]),
        ),
      ),
    );

    render(<ReferencesInventoryPage />);

    expect(await screen.findByText("OUT ✕")).toBeInTheDocument();
    expect(screen.queryByText("LOW ⚠")).not.toBeInTheDocument();
  });

  it("add item form validates missing fields", async () => {
    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");

    await user.click(screen.getByRole("button", { name: /\+ Add/i }));

    expect(await screen.findByText(/Name is required/i)).toBeInTheDocument();
  });

  it("creates a new item and updates the list", async () => {
    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");

    await user.type(screen.getByLabelText("Name *"), "Salt");
    await user.type(screen.getByLabelText("Initial Qty *"), "5");
    await user.type(screen.getByLabelText("Unit *"), "kg");
    await user.type(screen.getByLabelText("Low Alert Qty *"), "2");

    await user.click(screen.getByRole("button", { name: /\+ Add/i }));

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: /Adding…/i }),
      ).not.toBeInTheDocument();
    });
  });

  it("sends the full create payload, shows the success toast, and refetches the list", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    let listHits = 0;
    server.use(
      http.post(`${API}/references/inventory`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            id: 99,
            name: "Salt",
            quantity: "5.00",
            unit: "kg",
            restock_threshold: "2.00",
            overstock_threshold: "10.00",
            cost_per_unit: "3.50",
            is_archived: null,
            has_inventory_mapping: false,
            status: "OK",
          },
          { status: 201 },
        );
      }),
      http.get(`${API}/references/inventory`, () => {
        listHits += 1;
        return HttpResponse.json(paginated([]));
      }),
    );

    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);
    // Active Items and Archived Items are two independent is_archived-scoped
    // requests to the same endpoint, so mount fires it twice.
    await waitFor(() => expect(listHits).toBe(2));

    await user.type(screen.getByLabelText("Name *"), "Salt");
    await user.type(screen.getByLabelText("Unit *"), "kg");
    await user.type(screen.getByLabelText("Initial Qty *"), "5");
    await user.type(screen.getByLabelText("Low Alert Qty *"), "2");
    await user.type(screen.getByLabelText("Overstock Qty"), "10");
    await user.type(screen.getByLabelText("Cost per Unit (₱)"), "3.5");

    await user.click(screen.getByRole("button", { name: /\+ Add/i }));

    expect(await screen.findByText("Item added.")).toBeInTheDocument();
    expect(captured.body).toEqual({
      name: "Salt",
      quantity: "5",
      unit: "kg",
      restock_threshold: "2",
      overstock_threshold: "10",
      cost_per_unit: "3.5",
    });
    // Invalidating inventoryKeys.all refetches both the active and archived
    // queries, so two more hits land on top of the two from mount.
    await waitFor(() => expect(listHits).toBe(4));
  });

  it("opens edit dialog with item data", async () => {
    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");

    await user.click(screen.getAllByRole("button", { name: /Edit/i })[0]);

    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    expect(
      await screen.findByRole("heading", { name: /Edit: Rice/i }),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("Rice")).toBeInTheDocument();
    expectRenderFixture("edit-dialog-open");
  });

  it("edit dialog shows a validation error for a blank required field", async () => {
    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");
    await user.click(screen.getAllByRole("button", { name: /Edit/i })[0]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    await screen.findByRole("heading", { name: /Edit: Rice/i });
    const dialog = screen.getByRole("dialog");

    await user.clear(within(dialog).getByLabelText("Name *"));
    await user.click(
      within(dialog).getByRole("button", { name: "Save Changes" }),
    );

    expect(
      await within(dialog).findByText("Name is required"),
    ).toBeInTheDocument();
  });

  it("sends the full update payload and shows the success toast", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.put(`${API}/references/inventory/:id`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          id: 1,
          name: "Jasmine Rice",
          quantity: "50.00",
          unit: "kg",
          restock_threshold: "25.00",
          overstock_threshold: null,
          cost_per_unit: null,
          is_archived: false,
          has_inventory_mapping: true,
          status: "OK",
        } satisfies InventoryItem);
      }),
    );

    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");
    await user.click(screen.getAllByRole("button", { name: /Edit/i })[0]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    await screen.findByRole("heading", { name: /Edit: Rice/i });
    const dialog = screen.getByRole("dialog");

    await user.clear(within(dialog).getByLabelText("Name *"));
    await user.type(within(dialog).getByLabelText("Name *"), "Jasmine Rice");
    await user.clear(within(dialog).getByLabelText("Low Alert Qty *"));
    await user.type(within(dialog).getByLabelText("Low Alert Qty *"), "25");

    await user.click(
      within(dialog).getByRole("button", { name: "Save Changes" }),
    );

    expect(await screen.findByText("Item updated.")).toBeInTheDocument();
    expect(captured.body).toEqual({
      name: "Jasmine Rice",
      unit: "kg",
      restock_threshold: "25",
      overstock_threshold: null,
      cost_per_unit: null,
    });
  });

  it("shows the backend's error message when update fails", async () => {
    server.use(
      http.put(`${API}/references/inventory/:id`, () =>
        HttpResponse.json(
          { message: "Low alert quantity cannot exceed current stock." },
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");
    await user.click(screen.getAllByRole("button", { name: /Edit/i })[0]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    await screen.findByRole("heading", { name: /Edit: Rice/i });

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByText(
        "Low alert quantity cannot exceed current stock.",
      ),
    ).toBeInTheDocument();
  });

  it("opens history dialog with log history", async () => {
    server.use(
      http.get(`${API}/references/inventory/:id/logs`, () =>
        HttpResponse.json(paginated(inventoryLogsFixture)),
      ),
    );

    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");

    // Index 0 is the "History" tab button; per-item History buttons start at index 1
    await user.click(screen.getAllByRole("button", { name: /History/i })[1]);

    expect(await screen.findByText(/Stock History/i)).toBeInTheDocument();
    expect(await screen.findByText("Initial stock")).toBeInTheDocument();
    expectRenderFixture("logs-dialog-open");
  });

  it("shows an empty-logs message when an item has no adjustment history", async () => {
    server.use(
      http.get(`${API}/references/inventory/:id/logs`, () =>
        HttpResponse.json(paginated([])),
      ),
    );

    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");
    await user.click(screen.getAllByRole("button", { name: /History/i })[1]);

    expect(await screen.findByText("No adjustment logs.")).toBeInTheDocument();
  });

  it.each([
    ["restock", "Restocked"],
    ["waste", "Wasted"],
    ["manual", "Manual Correction"],
    ["sale", "Sale"],
  ])(
    "renders the %s log type badge in the item history dialog",
    async (type, label) => {
      server.use(
        http.get(`${API}/references/inventory/:id/logs`, () =>
          HttpResponse.json(
            paginated([
              {
                id: 1,
                type,
                type_label: label,
                quantity_change: type === "restock" ? "10.00" : "-5.00",
                stock_after: "45.00",
                reason: "Test reason",
                adjusted_by: "Admin",
                created_at: "2026-08-15T04:00:00.000000Z",
              },
            ]),
          ),
        ),
      );

      const user = userEvent.setup();
      render(<ReferencesInventoryPage />);

      await screen.findByText("Rice");
      await user.click(screen.getAllByRole("button", { name: /History/i })[1]);

      expect(await screen.findByText(label)).toBeInTheDocument();
    },
  );

  it("delete shows confirm dialog", async () => {
    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");

    await user.click(screen.getAllByRole("button", { name: /Delete/i })[0]);

    expect(
      await screen.findByText(/Delete Inventory Item/i),
    ).toBeInTheDocument();
  });

  it("shows 422 error message when item has logs and cannot be deleted", async () => {
    server.use(
      http.delete(`${API}/references/inventory/:id`, () =>
        HttpResponse.json(
          {
            message: "This item has adjustment history and cannot be deleted.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");

    await user.click(screen.getAllByRole("button", { name: /Delete/i })[0]);
    await screen.findByText(/Delete Inventory Item/i);

    await user.click(screen.getByRole("button", { name: /^Delete$/i }));

    expect(
      await screen.findByText(
        /This item has adjustment history and cannot be deleted/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "This item has log history. Would you like to archive it instead?",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("delete-blocked-archive-offer");
  });

  it("archives the item from the delete dialog's fallback offer, as an admin", async () => {
    let archiveHits = 0;
    server.use(
      http.delete(`${API}/references/inventory/:id`, () =>
        HttpResponse.json(
          {
            message: "This item has adjustment history and cannot be deleted.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
      http.patch(`${API}/references/inventory/:id/archive`, () => {
        archiveHits += 1;
        return HttpResponse.json({ message: "Item archived." });
      }),
    );

    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");
    await user.click(screen.getAllByRole("button", { name: /Delete/i })[0]);
    await screen.findByText(/Delete Inventory Item/i);
    await user.click(screen.getByRole("button", { name: /^Delete$/i }));
    await screen.findByText("Archive Instead");

    await user.click(screen.getByRole("button", { name: "Archive Instead" }));

    expect(await screen.findByText("Item archived.")).toBeInTheDocument();
    expect(archiveHits).toBe(1);
    await waitFor(() => {
      expect(
        screen.queryByText(/Delete Inventory Item/i),
      ).not.toBeInTheDocument();
    });
  });

  it("hides the Archive Instead offer from a supervisor (F-11: archive/unarchive is admin|manager on the backend)", async () => {
    setUser(supervisorUser);
    server.use(
      http.delete(`${API}/references/inventory/:id`, () =>
        HttpResponse.json(
          {
            message: "This item has adjustment history and cannot be deleted.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");
    await user.click(screen.getAllByRole("button", { name: /Delete/i })[0]);
    await screen.findByText(/Delete Inventory Item/i);
    await user.click(screen.getByRole("button", { name: /^Delete$/i }));

    expect(
      await screen.findByText(
        /This item has adjustment history and cannot be deleted/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Archive Instead" }),
    ).not.toBeInTheDocument();
  });

  it("deletes item successfully when no logs exist", async () => {
    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");

    await user.click(screen.getAllByRole("button", { name: /Delete/i })[0]);
    await screen.findByText(/Delete Inventory Item/i);

    await user.click(screen.getByRole("button", { name: /^Delete$/i }));

    expect(await screen.findByText("Item deleted.")).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.queryByText(/Delete Inventory Item/i),
      ).not.toBeInTheDocument();
    });
  });

  it("shows error when API fails to load inventory", async () => {
    server.use(
      http.get(`${API}/references/inventory`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<ReferencesInventoryPage />);

    expect(
      await screen.findByText(/Failed to load inventory/i),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  describe("archived items", () => {
    const allItemsOneArchived: InventoryItem[] = [
      {
        id: 1,
        name: "Rice",
        quantity: "50.00",
        unit: "kg",
        restock_threshold: "20.00",
        overstock_threshold: null,
        cost_per_unit: null,
        is_archived: false,
        has_inventory_mapping: true,
        status: "OK",
      },
      {
        id: 20,
        name: "Expired Flour",
        quantity: "0.00",
        unit: "kg",
        restock_threshold: "5.00",
        overstock_threshold: null,
        cost_per_unit: null,
        is_archived: true,
        has_inventory_mapping: false,
        status: "OUT",
      },
    ];

    /**
     * Serves `allItemsOneArchived`, filtered by `is_archived` the same way
     * the real API does — the screen now makes two independent requests
     * (is_archived=0 for Active, is_archived=1 for Archived), so an
     * unfiltered mock would leak the archived item into the active list.
     */
    function serveItemsOneArchived() {
      server.use(
        http.get(`${API}/references/inventory`, ({ request }) => {
          const isArchived = new URL(request.url).searchParams.get(
            "is_archived",
          );
          const items =
            isArchived === null
              ? allItemsOneArchived
              : allItemsOneArchived.filter(
                  (i) => i.is_archived === (isArchived === "1"),
                );
          return HttpResponse.json(paginated(items));
        }),
      );
    }

    it("the archived section is collapsed by default, and expands on click", async () => {
      serveItemsOneArchived();

      const user = userEvent.setup();
      render(<ReferencesInventoryPage />);

      await screen.findByText("Rice");
      expect(screen.getByText("Archived Items (1)")).toBeInTheDocument();
      expect(screen.queryByText("Expired Flour")).not.toBeInTheDocument();

      await user.click(screen.getByText("Archived Items (1)"));

      expect(await screen.findByText("Expired Flour")).toBeInTheDocument();
      expectRenderFixture("archived-section-expanded");
    });

    it("an archived row only shows an Unarchive action, never Edit/History/Delete", async () => {
      serveItemsOneArchived();

      const user = userEvent.setup();
      render(<ReferencesInventoryPage />);

      await screen.findByText("Rice");
      await user.click(screen.getByText("Archived Items (1)"));
      await screen.findByText("Expired Flour");

      const row = screen
        .getByText("Expired Flour")
        .closest("tr") as HTMLElement;
      expect(
        within(row).getByRole("button", { name: "Unarchive" }),
      ).toBeInTheDocument();
      expect(
        within(row).queryByRole("button", { name: "Edit" }),
      ).not.toBeInTheDocument();
      expect(
        within(row).queryByRole("button", { name: "Delete" }),
      ).not.toBeInTheDocument();
    });

    it("unarchiving sends the request, shows the toast, and refetches the list, as an admin", async () => {
      let unarchiveHits = 0;
      let listHits = 0;
      server.use(
        http.get(`${API}/references/inventory`, ({ request }) => {
          listHits += 1;
          const isArchived = new URL(request.url).searchParams.get(
            "is_archived",
          );
          const items =
            isArchived === null
              ? allItemsOneArchived
              : allItemsOneArchived.filter(
                  (i) => i.is_archived === (isArchived === "1"),
                );
          return HttpResponse.json(paginated(items));
        }),
        http.patch(`${API}/references/inventory/:id/unarchive`, () => {
          unarchiveHits += 1;
          return HttpResponse.json({ message: "Item unarchived." });
        }),
      );

      const user = userEvent.setup();
      render(<ReferencesInventoryPage />);

      await screen.findByText("Rice");
      // Active Items + Archived Items are two independent requests.
      await waitFor(() => expect(listHits).toBe(2));
      await user.click(screen.getByText("Archived Items (1)"));
      await screen.findByText("Expired Flour");

      await user.click(screen.getByRole("button", { name: "Unarchive" }));

      expect(await screen.findByText("Item unarchived.")).toBeInTheDocument();
      expect(unarchiveHits).toBe(1);
      await waitFor(() => expect(listHits).toBe(4));
    });

    it("hides the Unarchive button from a supervisor (F-11: archive/unarchive is admin|manager on the backend)", async () => {
      setUser(supervisorUser);
      serveItemsOneArchived();

      const user = userEvent.setup();
      render(<ReferencesInventoryPage />);

      await screen.findByText("Rice");
      await user.click(screen.getByText("Archived Items (1)"));
      await screen.findByText("Expired Flour");

      const row = screen
        .getByText("Expired Flour")
        .closest("tr") as HTMLElement;
      expect(
        within(row).queryByRole("button", { name: "Unarchive" }),
      ).not.toBeInTheDocument();
    });
  });

  it("paginates Active Items and Archived Items independently — paging one does not move or refetch the other (Requirement 5.3)", async () => {
    const seenPages: { active: string[]; archived: string[] } = {
      active: [],
      archived: [],
    };
    server.use(
      http.get(`${API}/references/inventory`, ({ request }) => {
        const url = new URL(request.url);
        const isArchived = url.searchParams.get("is_archived");
        const page = url.searchParams.get("page") ?? "1";
        if (isArchived === "1") {
          seenPages.archived.push(page);
          return HttpResponse.json(
            paginated([
              {
                id: 20,
                name: "Expired Flour",
                quantity: "0.00",
                unit: "kg",
                restock_threshold: "5.00",
                overstock_threshold: null,
                cost_per_unit: null,
                is_archived: true,
                has_inventory_mapping: false,
                status: "OUT",
              } satisfies InventoryItem,
            ]),
          );
        }
        seenPages.active.push(page);
        return HttpResponse.json({
          data: [
            {
              id: 1,
              name: "Rice",
              quantity: "50.00",
              unit: "kg",
              restock_threshold: "20.00",
              overstock_threshold: null,
              cost_per_unit: null,
              is_archived: false,
              has_inventory_mapping: true,
              status: "OK",
            },
          ] satisfies InventoryItem[],
          meta: { current_page: Number(page), last_page: 2, total: 2, per_page: 1 },
        });
      }),
    );

    const user = userEvent.setup();
    render(<ReferencesInventoryPage />);

    await screen.findByText("Rice");
    await user.click(screen.getByText("Archived Items (1)"));
    await screen.findByText("Expired Flour");

    await user.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => expect(seenPages.active).toContain("2"));
    expect(seenPages.archived).not.toContain("2");
  });

  describe("history tab", () => {
    it("applying filters sends the right query params", async () => {
      let capturedParams: URLSearchParams | null = null;
      server.use(
        http.get(`${API}/references/inventory/history`, ({ request }) => {
          capturedParams = new URL(request.url).searchParams;
          return HttpResponse.json({
            data: [],
            meta: { current_page: 1, last_page: 1, total: 0, per_page: 25 },
          } satisfies PaginatedResponse<InventoryHistoryLog>);
        }),
      );

      const user = userEvent.setup();
      render(<ReferencesInventoryPage />);

      await screen.findByText("Rice");
      await user.click(screen.getAllByRole("button", { name: "History" })[0]);

      const fromInput = screen.getByLabelText("From");
      const toInput = screen.getByLabelText("To");
      await user.type(fromInput, "2026-08-01");
      await user.type(toInput, "2026-08-31");
      await user.click(screen.getByLabelText("Type"));
      await user.click(await screen.findByRole("option", { name: "Restock" }));
      await user.click(screen.getByLabelText("Item"));
      await user.click(await screen.findByRole("option", { name: "Rice" }));

      await user.click(screen.getByRole("button", { name: "Apply Filters" }));

      await waitFor(() => expect(capturedParams).not.toBeNull());
      expect(capturedParams!.get("from")).toBe("2026-08-01");
      expect(capturedParams!.get("to")).toBe("2026-08-31");
      expect(capturedParams!.get("type")).toBe("restock");
      expect(capturedParams!.get("item_id")).toBe("1");
      expect(capturedParams!.get("page")).toBe("1");
    });

    it("shows a failed state for the history table", async () => {
      server.use(
        http.get(`${API}/references/inventory/history`, () =>
          HttpResponse.json({ message: "Server error" }, { status: 500 }),
        ),
      );

      const user = userEvent.setup();
      render(<ReferencesInventoryPage />);

      await screen.findByText("Rice");
      await user.click(screen.getAllByRole("button", { name: "History" })[0]);

      expect(
        await screen.findByText("Failed to load history."),
      ).toBeInTheDocument();
    });

    it("shows an empty state for the history table", async () => {
      const user = userEvent.setup();
      render(<ReferencesInventoryPage />);

      await screen.findByText("Rice");
      await user.click(screen.getAllByRole("button", { name: "History" })[0]);

      expect(
        await screen.findByText("No history records found."),
      ).toBeInTheDocument();
      expectRenderFixture("history-tab-empty");
    });

    it("paginates with Prev/Next, sending the right page param", async () => {
      let capturedPage: string | null = null;
      server.use(
        http.get(`${API}/references/inventory/history`, ({ request }) => {
          capturedPage = new URL(request.url).searchParams.get("page");
          return HttpResponse.json({
            data: [
              {
                id: 1,
                item_name_snapshot: "Rice",
                type: "restock",
                type_label: "Restocked",
                quantity_change: "10.00",
                stock_after: "50.00",
                reason: "Weekly delivery",
                adjusted_by: "Admin",
                created_at: "2026-08-15T04:00:00.000000Z",
                order_id: null,
              },
            ],
            meta: { current_page: 1, last_page: 2, total: 2, per_page: 1 },
          } satisfies PaginatedResponse<InventoryHistoryLog>);
        }),
      );

      const user = userEvent.setup();
      render(<ReferencesInventoryPage />);

      await screen.findByText("Rice");
      await user.click(screen.getAllByRole("button", { name: "History" })[0]);
      await screen.findByText("Weekly delivery");
      expectRenderFixture("history-tab-loaded");

      await user.click(screen.getByRole("button", { name: "Next" }));
      await waitFor(() => expect(capturedPage).toBe("2"));
    });
  });
});
