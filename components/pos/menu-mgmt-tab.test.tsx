import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import userEvent from "@testing-library/user-event";

import { server } from "@/__tests__/mocks/server";
import { posMenuItemsFixture, paginated } from "@/__tests__/mocks/handlers";
import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import { MenuMgmtTab } from "./menu-mgmt-tab";

import type { PosMenuItem } from "@/types/pos-menu-item";
import type { InventoryIngredient } from "@/types/inventory";
import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// sonner's toast store is a module-level singleton outside React: an undismissed
// toast from one test can mask the assertion in the next.
afterEach(() => {
  toast.dismiss();
});

function renderTab() {
  render(<MenuMgmtTab />);
}

/** Registers a handler for the ingredients GET so the panel doesn't hit onUnhandledRequest. */
function mockIngredients(ingredients: InventoryIngredient[] = []) {
  server.use(
    http.get(`${API}/references/menu-items/:id/ingredients`, () =>
      HttpResponse.json(ingredients),
    ),
  );
}

describe("MenuMgmtTab", () => {
  // -------------------------------------------------------------------------
  // States: menu-items list — loading / error / empty / loaded
  // -------------------------------------------------------------------------

  it("shows the loading skeleton before the menu items resolve", () => {
    renderTab();

    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBe(3);
    expectRenderFixture("loading");
  });

  it("shows an error message when the menu items fail to load", async () => {
    server.use(
      http.get(`${API}/pos/menu-items`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    renderTab();

    expect(
      await screen.findByText("Failed to load menu items."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("shows the empty state when there are no menu items", async () => {
    server.use(
      http.get(`${API}/pos/menu-items`, () =>
        HttpResponse.json(paginated([])),
      ),
    );

    renderTab();

    expect(await screen.findByText("No menu items yet.")).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("renders the loaded grid with name, peso price and category badge", async () => {
    renderTab();

    expect(
      await screen.findByText("Subscription Meal Tray"),
    ).toBeInTheDocument();
    expect(screen.getByText("₱135.00")).toBeInTheDocument();
    expect(screen.getByText("meal")).toBeInTheDocument();
    expect(screen.getByText("Snack A (Bread/Pastry)")).toBeInTheDocument();
    expect(screen.getByText("₱15.00")).toBeInTheDocument();
    expect(screen.getByText("snack")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });

  it("shows a 'Not linked' warning only for items without an inventory mapping", async () => {
    renderTab();

    await screen.findByText("Subscription Meal Tray");
    // Fixture item 1 has_inventory_mapping: true, item 2: false.
    expect(screen.getAllByText("Not linked")).toHaveLength(1);
  });

  it("the unavailable item is dimmed and shows Unavailable", async () => {
    server.use(
      http.get(`${API}/pos/menu-items`, () =>
        HttpResponse.json(
          paginated(
            posMenuItemsFixture.map((i) =>
              i.id === 2 ? { ...i, is_available: false } : i,
            ),
          ),
        ),
      ),
    );

    renderTab();

    await screen.findByText("Snack A (Bread/Pastry)");
    const card = screen
      .getByText("Snack A (Bread/Pastry)")
      .closest(".bg-card") as HTMLElement;
    expect(card.className).toContain("opacity-50");
    expect(within(card).getByText("Unavailable")).toBeInTheDocument();
    expect(
      within(card).getByRole("switch", {
        name: "Toggle availability for Snack A (Bread/Pastry)",
      }),
    ).toHaveAttribute("aria-checked", "false");
  });

  // -------------------------------------------------------------------------
  // Enum values: all 4 MenuCategory badges
  // -------------------------------------------------------------------------

  it("renders a correctly styled badge for every MenuCategory value", async () => {
    const allCategories: PosMenuItem[] = [
      { ...posMenuItemsFixture[0], id: 1, category: "meal" },
      { ...posMenuItemsFixture[0], id: 2, name: "Juice", category: "drink" },
      { ...posMenuItemsFixture[0], id: 3, name: "Chips", category: "snack" },
      {
        ...posMenuItemsFixture[0],
        id: 4,
        name: "Extra Rice",
        category: "extra",
      },
    ];
    server.use(
      http.get(`${API}/pos/menu-items`, () =>
        HttpResponse.json(paginated(allCategories)),
      ),
    );

    renderTab();

    await screen.findByText("Subscription Meal Tray");
    expect(screen.getByText("meal")).toBeInTheDocument();
    expect(screen.getByText("drink")).toBeInTheDocument();
    expect(screen.getByText("snack")).toBeInTheDocument();
    expect(screen.getByText("extra")).toBeInTheDocument();
  });

  it("renders a category filter pill for every value plus All", () => {
    renderTab();

    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Meal" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Snack" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Drink" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Extra" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  // -------------------------------------------------------------------------
  // Actions: search and category filter
  // -------------------------------------------------------------------------

  it("filters by name after the 300ms debounce, case-insensitively", async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.type(screen.getByLabelText("Search menu items"), "snack a");

    // Filtering is server-side now: the debounced search refetches through a
    // loading state where neither item is on screen, so a single two-part
    // waitFor is needed — checking Meal Tray's absence alone would also
    // pass during that transient loading render.
    await waitFor(() => {
      expect(
        screen.queryByText("Subscription Meal Tray"),
      ).not.toBeInTheDocument();
      expect(screen.getByText("Snack A (Bread/Pastry)")).toBeInTheDocument();
    });
  });

  it("filters by category pill", async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getByRole("button", { name: "Snack" }));

    // Category filtering now refetches server-side too, through the same
    // transient loading render as the search case above.
    await waitFor(() => {
      expect(
        screen.queryByText("Subscription Meal Tray"),
      ).not.toBeInTheDocument();
      expect(screen.getByText("Snack A (Bread/Pastry)")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Snack" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("shows a no-match message with a Clear filters action, which resets search and category", async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.type(screen.getByLabelText("Search menu items"), "pizza");

    expect(
      await screen.findByText("No items match your search."),
    ).toBeInTheDocument();
    expectRenderFixture("no-match-filtered");

    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(
      await screen.findByText("Subscription Meal Tray"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Search menu items")).toHaveValue("");
  });

  // -------------------------------------------------------------------------
  // Pagination
  // -------------------------------------------------------------------------

  it("shows Prev/Next pagination controls only when there is more than one page, and pages forward", async () => {
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/pos/menu-items`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({
          data: [posMenuItemsFixture[0]],
          meta: { current_page: 1, last_page: 2, per_page: 1, total: 2 },
        });
      }),
    );
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("page")).toBe("2"),
    );
  });

  it("does not show pagination controls when there is only one page", async () => {
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    expect(
      screen.queryByRole("button", { name: "Next page" }),
    ).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Actions: Add Item form
  // -------------------------------------------------------------------------

  it("validates required fields on the add form and toasts a generic message", async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getByRole("button", { name: "+ Add Item" }));

    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(screen.getByText("Price is required")).toBeInTheDocument();
    expect(screen.getByText("Category is required")).toBeInTheDocument();
    expect(
      await screen.findByText(
        "Please fix the highlighted fields before continuing.",
      ),
    ).toBeInTheDocument();
  });

  it("shows the friendly label, not the raw value, on the add form's Subscription Eligible trigger (F-26)", async () => {
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    expect(screen.getByLabelText("Subscription Eligible")).toHaveTextContent(
      "Not configured",
    );
  });

  it("rejects a negative price as an invalid price", async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.type(screen.getByLabelText("Name"), "Siomai");
    await user.type(screen.getByLabelText("Price (₱)"), "-5");
    await user.click(screen.getByRole("button", { name: "+ Add Item" }));

    expect(
      await screen.findByText("Must be a valid price"),
    ).toBeInTheDocument();
  });

  it("sends the full create payload with is_subscription_item null when left unset, then resets the form", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    let listHits = 0;
    server.use(
      http.post(`${API}/pos/menu-items`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          { ...posMenuItemsFixture[0], id: 50, name: "Siomai" },
          { status: 201 },
        );
      }),
      http.get(`${API}/pos/menu-items`, () => {
        listHits += 1;
        return HttpResponse.json(paginated(posMenuItemsFixture));
      }),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await waitFor(() => expect(listHits).toBe(1));

    await user.type(screen.getByLabelText("Name"), "Siomai");
    await user.type(screen.getByLabelText("Price (₱)"), "25.5");
    await user.click(screen.getByLabelText("Category"));
    await user.click(await screen.findByRole("option", { name: "snack" }));
    await user.click(screen.getByRole("button", { name: "+ Add Item" }));

    expect(await screen.findByText("Menu item added.")).toBeInTheDocument();
    expect(captured.body).toEqual({
      name: "Siomai",
      price: "25.5",
      category: "snack",
      is_subscription_item: null,
    });
    await waitFor(() => expect(listHits).toBe(2));
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(screen.getByLabelText("Price (₱)")).toHaveValue(null);
  });

  it("sends is_subscription_item true or false when the add form's selector is set", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/pos/menu-items`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          { ...posMenuItemsFixture[0], id: 50 },
          { status: 201 },
        );
      }),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.type(screen.getByLabelText("Name"), "Siomai");
    await user.type(screen.getByLabelText("Price (₱)"), "25.5");
    await user.click(screen.getByLabelText("Category"));
    await user.click(await screen.findByRole("option", { name: "snack" }));
    await user.click(screen.getByLabelText("Subscription Eligible"));
    await user.click(
      await screen.findByRole("option", {
        name: "Yes — subscription covered",
      }),
    );
    await user.click(screen.getByRole("button", { name: "+ Add Item" }));

    await waitFor(() =>
      expect(captured.body).toMatchObject({ is_subscription_item: true }),
    );
  });

  it("shows the backend's error message as a toast when adding fails", async () => {
    server.use(
      http.post(`${API}/pos/menu-items`, () =>
        HttpResponse.json(
          {
            message: "A menu item with this name already exists.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.type(screen.getByLabelText("Name"), "Siomai");
    await user.type(screen.getByLabelText("Price (₱)"), "25.5");
    await user.click(screen.getByLabelText("Category"));
    await user.click(await screen.findByRole("option", { name: "snack" }));
    await user.click(screen.getByRole("button", { name: "+ Add Item" }));

    expect(
      await screen.findByText("A menu item with this name already exists."),
    ).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Actions: Edit dialog
  // -------------------------------------------------------------------------

  it("opens the edit dialog prefilled with the item's current values", async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);

    expect(
      await screen.findByRole("heading", { name: "Edit Menu Item" }),
    ).toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByDisplayValue("Subscription Meal Tray"),
    ).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue("135.00")).toBeInTheDocument();
    // F-26: the trigger now shows the matching SelectItem's friendly label,
    // not the raw Select `value` string.
    expect(
      within(dialog).getByLabelText("Subscription Eligible"),
    ).toHaveTextContent("Yes — subscription covered");
    expectRenderFixture("edit-dialog-open");
  });

  it("the edit dialog's Subscription Eligible trigger shows the friendly label when is_subscription_item is null (F-26)", async () => {
    server.use(
      http.get(`${API}/pos/menu-items`, () =>
        HttpResponse.json(
          paginated(
            posMenuItemsFixture.map((i) =>
              i.id === 1 ? { ...i, is_subscription_item: null } : i,
            ),
          ),
        ),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByLabelText("Subscription Eligible"),
    ).toHaveTextContent("Not configured");
  });

  it("Cancel closes the edit dialog without sending a request", async () => {
    let putHits = 0;
    server.use(
      http.put(`${API}/pos/menu-items/:id`, () => {
        putHits += 1;
        return HttpResponse.json(posMenuItemsFixture[0]);
      }),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    await screen.findByRole("heading", { name: "Edit Menu Item" });
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Edit Menu Item" }),
      ).not.toBeInTheDocument(),
    );
    expect(putHits).toBe(0);
  });

  it("the edit dialog validates a blank required field", async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    const dialog = await screen.findByRole("dialog");

    await user.clear(within(dialog).getByLabelText("Name"));
    await user.click(
      within(dialog).getByRole("button", { name: "Save Changes" }),
    );

    expect(
      await within(dialog).findByText("Name is required"),
    ).toBeInTheDocument();
  });

  it("sends the full update payload (no id in the body) and shows the success toast", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.put(`${API}/pos/menu-items/:id`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          ...posMenuItemsFixture[0],
          name: "Updated Meal Tray",
        } satisfies PosMenuItem);
      }),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    const dialog = await screen.findByRole("dialog");
    await user.clear(within(dialog).getByLabelText("Name"));
    await user.type(within(dialog).getByLabelText("Name"), "Updated Meal Tray");

    await user.click(
      within(dialog).getByRole("button", { name: "Save Changes" }),
    );

    expect(await screen.findByText("Menu item updated.")).toBeInTheDocument();
    expect(captured.body).toEqual({
      name: "Updated Meal Tray",
      price: "135.00",
      category: "meal",
      is_subscription_item: true,
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("shows the backend's error message as a toast when the update fails, and keeps the dialog open", async () => {
    server.use(
      http.put(`${API}/pos/menu-items/:id`, () =>
        HttpResponse.json(
          { message: "Price must be greater than zero." } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByText("Price must be greater than zero."),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Actions: Delete confirm dialog
  // -------------------------------------------------------------------------

  it("Delete opens a generic confirm dialog naming no specific item", async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Delete" })[0]);

    expect(
      await screen.findByRole("heading", { name: "Delete Menu Item" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Are you sure you want to delete this menu item? This action cannot be undone.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("delete-dialog-open");
  });

  it("Cancel closes the delete dialog without sending a request", async () => {
    let deleteHits = 0;
    server.use(
      http.delete(`${API}/pos/menu-items/:id`, () => {
        deleteHits += 1;
        return HttpResponse.json({ message: "Menu item deleted." });
      }),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    await screen.findByRole("heading", { name: "Delete Menu Item" });
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Delete Menu Item" }),
      ).not.toBeInTheDocument(),
    );
    expect(deleteHits).toBe(0);
  });

  it("confirming delete sends the request, toasts success, and closes the dialog", async () => {
    let listHits = 0;
    server.use(
      http.get(`${API}/pos/menu-items`, () => {
        listHits += 1;
        return HttpResponse.json(paginated(posMenuItemsFixture));
      }),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await waitFor(() => expect(listHits).toBe(1));

    await user.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    await screen.findByRole("heading", { name: "Delete Menu Item" });
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Menu item deleted.")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Delete Menu Item" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(listHits).toBe(2));
  });

  it("a failed delete keeps the confirm dialog open, so the error is visible next to the item (F-27)", async () => {
    server.use(
      http.delete(`${API}/pos/menu-items/:id`, () =>
        HttpResponse.json(
          {
            message: "This item has order history and cannot be deleted.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    await screen.findByRole("heading", { name: "Delete Menu Item" });
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(
      await screen.findByText(
        "This item has order history and cannot be deleted.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Delete Menu Item" }),
    ).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Actions: availability toggle
  // -------------------------------------------------------------------------

  it("toggling availability sends the request and, after the list refetches, flips the switch", async () => {
    let available = true;
    server.use(
      http.get(`${API}/pos/menu-items`, () =>
        HttpResponse.json(
          paginated(
            posMenuItemsFixture.map((i) =>
              i.id === 1 ? { ...i, is_available: available } : i,
            ),
          ),
        ),
      ),
      http.post(`${API}/pos/menu-items/:id/toggle`, () => {
        available = false;
        return HttpResponse.json({ is_available: false });
      }),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    const switchBtn = screen.getByRole("switch", {
      name: "Toggle availability for Subscription Meal Tray",
    });
    expect(switchBtn).toHaveAttribute("aria-checked", "true");

    await user.click(switchBtn);

    await waitFor(() =>
      expect(
        screen.getByRole("switch", {
          name: "Toggle availability for Subscription Meal Tray",
        }),
      ).toHaveAttribute("aria-checked", "false"),
    );
  });

  it("shows a success toast after toggling (F-27: matches every other action on this screen)", async () => {
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(
      screen.getByRole("switch", {
        name: "Toggle availability for Subscription Meal Tray",
      }),
    );

    expect(
      await screen.findByText("Availability updated."),
    ).toBeInTheDocument();
  });

  it("disables only the toggled item's switch while its toggle request is pending", async () => {
    let resolveToggle!: () => void;
    server.use(
      http.post(
        `${API}/pos/menu-items/:id/toggle`,
        () =>
          new Promise((resolve) => {
            resolveToggle = () =>
              resolve(HttpResponse.json({ is_available: false }));
          }),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    const switch1 = screen.getByRole("switch", {
      name: "Toggle availability for Subscription Meal Tray",
    });
    const switch2 = screen.getByRole("switch", {
      name: "Toggle availability for Snack A (Bread/Pastry)",
    });

    await user.click(switch1);

    await waitFor(() => expect(switch1).toBeDisabled());
    expect(switch2).not.toBeDisabled();

    resolveToggle();
    await waitFor(() => expect(switch1).not.toBeDisabled());
  });

  it("shows the backend's error message as a toast when toggling fails", async () => {
    server.use(
      http.post(`${API}/pos/menu-items/:id/toggle`, () =>
        HttpResponse.json(
          {
            message: "Cannot toggle: insufficient permissions.",
          } satisfies ApiError,
          { status: 403 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(
      screen.getByRole("switch", {
        name: "Toggle availability for Subscription Meal Tray",
      }),
    );

    expect(
      await screen.findByText("Cannot toggle: insufficient permissions."),
    ).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Actions: Link Stock / IngredientsPanel
  // -------------------------------------------------------------------------

  it("Link Stock toggles the ingredients panel open and closed, independently per card", async () => {
    mockIngredients([]);
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    const linkButtons = screen.getAllByRole("button", { name: "Link Stock" });
    await user.click(linkButtons[0]);

    expect(await screen.findByText("Linked Stock")).toBeInTheDocument();
    // Opening it on item 1 does not open it on item 2.
    expect(screen.getAllByText("Linked Stock")).toHaveLength(1);

    await user.click(linkButtons[0]);

    await waitFor(() =>
      expect(screen.queryByText("Linked Stock")).not.toBeInTheDocument(),
    );
  });

  it("shows a loading placeholder before the ingredients resolve", async () => {
    server.use(
      http.get(
        `${API}/references/menu-items/:id/ingredients`,
        () => new Promise(() => {}),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);

    await screen.findByText("Linked Stock");
    const panel = screen
      .getByText("Linked Stock")
      .closest("div") as HTMLElement;
    expect(panel.querySelector(".animate-pulse")).not.toBeNull();
  });

  it("shows a 'Failed to load' message, not an empty list, when the ingredients request fails (F-27)", async () => {
    server.use(
      http.get(`${API}/references/menu-items/:id/ingredients`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);

    expect(
      await screen.findByText("Failed to load linked stock."),
    ).toBeInTheDocument();
    expect(screen.queryByText("No stock linked yet.")).not.toBeInTheDocument();
  });

  it("shows 'No stock linked yet.' when the menu item has no ingredients mapped", async () => {
    mockIngredients([]);
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);

    expect(await screen.findByText("No stock linked yet.")).toBeInTheDocument();
    expect(
      screen.getByText(
        "All menu items must have at least one stock item linked before they can be sold at checkout.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("ingredients-panel-empty");
  });

  it("renders the linked-stock table with name, quantity and unit when ingredients are mapped", async () => {
    mockIngredients([
      { inventory_item_id: 1, name: "Rice", unit: "kg", quantity_used: 0.5 },
    ]);
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");

    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);

    expect(await screen.findByText("Rice")).toBeInTheDocument();
    expect(screen.getByText("0.5 kg")).toBeInTheDocument();
    expectRenderFixture("ingredients-panel-loaded");
  });

  it("the unmapped-item select only lists inventory items not already linked, and the active-only filter excludes archived items", async () => {
    mockIngredients([
      { inventory_item_id: 1, name: "Rice", unit: "kg", quantity_used: 0.5 },
    ]);
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);
    await screen.findByText("Rice");

    const panel = screen
      .getByText("Linked Stock")
      .closest("div") as HTMLElement;
    await user.click(within(panel).getByRole("combobox"));

    expect(
      await screen.findByRole("option", { name: "Chicken (kg)" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Rice (kg)" }),
    ).not.toBeInTheDocument();
  });

  it("shows 'All items linked' in the select when every active inventory item is already mapped", async () => {
    mockIngredients([
      { inventory_item_id: 1, name: "Rice", unit: "kg", quantity_used: 0.5 },
      { inventory_item_id: 2, name: "Chicken", unit: "kg", quantity_used: 0.2 },
    ]);
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);
    await screen.findByText("Rice");

    const panel = screen
      .getByText("Linked Stock")
      .closest("div") as HTMLElement;
    await user.click(within(panel).getByRole("combobox"));

    expect(await screen.findByText("All items linked")).toBeInTheDocument();
  });

  it("the add-link form defaults quantity to 1 and shows an inline error when no item is selected", async () => {
    mockIngredients([]);
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);
    await screen.findByText("No stock linked yet.");

    expect(screen.getByLabelText("Quantity used per sale")).toHaveValue(1);

    await user.click(screen.getByRole("button", { name: "Add Link" }));

    expect(
      await screen.findByText("Select an inventory item."),
    ).toBeInTheDocument();
  });

  it("shows an inline error when the quantity is zero or less (F-27: now noValidate, so a literal '0' reaches the JS validation too)", async () => {
    mockIngredients([]);
    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);
    await screen.findByText("No stock linked yet.");

    const panel = screen
      .getByText("Linked Stock")
      .closest("div") as HTMLElement;
    await user.click(within(panel).getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Rice (kg)" }));
    await user.clear(screen.getByLabelText("Quantity used per sale"));
    await user.type(screen.getByLabelText("Quantity used per sale"), "0");

    await user.click(screen.getByRole("button", { name: "Add Link" }));

    expect(
      await screen.findByText("Quantity must be greater than 0."),
    ).toBeInTheDocument();
  });

  it("attaching an ingredient sends { inventory_item_id, quantity_used }, toasts success, resets the form, and invalidates both queries", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    let ingredientsHits = 0;
    let menuItemsHits = 0;
    mockIngredients([]);
    server.use(
      http.get(`${API}/references/menu-items/:id/ingredients`, () => {
        ingredientsHits += 1;
        return HttpResponse.json([]);
      }),
      http.get(`${API}/pos/menu-items`, () => {
        menuItemsHits += 1;
        return HttpResponse.json(paginated(posMenuItemsFixture));
      }),
      http.post(
        `${API}/references/menu-items/:id/ingredients`,
        async ({ request }) => {
          captured.body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json([
            {
              inventory_item_id: 1,
              name: "Rice",
              unit: "kg",
              quantity_used: 2,
            },
          ]);
        },
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);
    await screen.findByText("No stock linked yet.");
    await waitFor(() => expect(ingredientsHits).toBe(1));
    await waitFor(() => expect(menuItemsHits).toBe(1));

    const panel = screen
      .getByText("Linked Stock")
      .closest("div") as HTMLElement;
    await user.click(within(panel).getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Rice (kg)" }));
    await user.clear(screen.getByLabelText("Quantity used per sale"));
    await user.type(screen.getByLabelText("Quantity used per sale"), "2");

    await user.click(screen.getByRole("button", { name: "Add Link" }));

    expect(await screen.findByText("Stock link added.")).toBeInTheDocument();
    expect(captured.body).toEqual({ inventory_item_id: 1, quantity_used: 2 });
    await waitFor(() => expect(ingredientsHits).toBe(2));
    await waitFor(() => expect(menuItemsHits).toBe(2));
    expect(screen.getByLabelText("Quantity used per sale")).toHaveValue(1);
  });

  it("an attach failure shows a toast (F-27: now matches detach's own error handling)", async () => {
    mockIngredients([]);
    server.use(
      http.post(`${API}/references/menu-items/:id/ingredients`, () =>
        HttpResponse.json(
          { message: "This ingredient is already linked." } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);
    await screen.findByText("No stock linked yet.");

    const panel = screen
      .getByText("Linked Stock")
      .closest("div") as HTMLElement;
    await user.click(within(panel).getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Rice (kg)" }));
    await user.click(screen.getByRole("button", { name: "Add Link" }));

    expect(
      await screen.findByText("This ingredient is already linked."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("detaching an ingredient sends a DELETE, toasts success, and invalidates both queries", async () => {
    let detachHits = 0;
    let menuItemsHits = 0;
    mockIngredients([
      { inventory_item_id: 1, name: "Rice", unit: "kg", quantity_used: 0.5 },
    ]);
    server.use(
      http.get(`${API}/pos/menu-items`, () => {
        menuItemsHits += 1;
        return HttpResponse.json(paginated(posMenuItemsFixture));
      }),
      http.delete(`${API}/references/menu-items/:id/ingredients/:invId`, () => {
        detachHits += 1;
        return HttpResponse.json({ message: "Stock link removed." });
      }),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);
    await screen.findByText("Rice");
    await waitFor(() => expect(menuItemsHits).toBe(1));

    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(await screen.findByText("Stock link removed.")).toBeInTheDocument();
    expect(detachHits).toBe(1);
    await waitFor(() => expect(menuItemsHits).toBe(2));
  });

  it("disables only the row being removed while its detach request is pending", async () => {
    let resolveDetach!: () => void;
    mockIngredients([
      { inventory_item_id: 1, name: "Rice", unit: "kg", quantity_used: 0.5 },
      { inventory_item_id: 2, name: "Chicken", unit: "kg", quantity_used: 0.2 },
    ]);
    server.use(
      http.delete(
        `${API}/references/menu-items/:id/ingredients/1`,
        () =>
          new Promise((resolve) => {
            resolveDetach = () =>
              resolve(HttpResponse.json({ message: "Stock link removed." }));
          }),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);
    await screen.findByText("Rice");

    const riceRow = screen.getByText("Rice").closest("tr") as HTMLElement;
    const chickenRow = screen.getByText("Chicken").closest("tr") as HTMLElement;
    await user.click(within(riceRow).getByRole("button", { name: "Remove" }));

    await waitFor(() =>
      expect(
        within(riceRow).getByRole("button", { name: "Remove" }),
      ).toBeDisabled(),
    );
    expect(
      within(chickenRow).getByRole("button", { name: "Remove" }),
    ).not.toBeDisabled();

    resolveDetach();
    await waitFor(() =>
      expect(
        within(riceRow).getByRole("button", { name: "Remove" }),
      ).not.toBeDisabled(),
    );
  });

  it("shows the backend's error message as a toast when detaching fails", async () => {
    mockIngredients([
      { inventory_item_id: 1, name: "Rice", unit: "kg", quantity_used: 0.5 },
    ]);
    server.use(
      http.delete(`${API}/references/menu-items/:id/ingredients/:invId`, () =>
        HttpResponse.json(
          {
            message: "Cannot remove the last linked ingredient.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderTab();
    await screen.findByText("Subscription Meal Tray");
    await user.click(screen.getAllByRole("button", { name: "Link Stock" })[0]);
    await screen.findByText("Rice");

    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(
      await screen.findByText("Cannot remove the last linked ingredient."),
    ).toBeInTheDocument();
  });
});
