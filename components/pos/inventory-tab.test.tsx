import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { inventoryItemsFixture } from "@/__tests__/mocks/handlers";

import { InventoryTab } from "./inventory-tab";

import type { InventoryItem } from "@/types/inventory";

const API = "http://localhost:8000";

/**
 * `InventoryTab` has no `useAuthStore` import at all (confirmed by grep) and no
 * internal role gate — it relies entirely on `(pos)/pos/page.tsx`'s
 * admin|manager|supervisor gate to decide whether it ever mounts. So, unlike
 * most POS screens, there is no "hides for role X" test here: once mounted,
 * this component is always fully visible.
 */

function item(overrides: Partial<InventoryItem>): InventoryItem {
  return {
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
    ...overrides,
  };
}

function serveInventory(items: InventoryItem[]) {
  server.use(
    http.get(`${API}/pos/inventory`, () =>
      HttpResponse.json({
        data: items satisfies InventoryItem[],
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 25,
          total: items.length,
        },
      }),
    ),
  );
}

/** Settles focus just after a Base UI dialog opens, so typing right after isn't lost (H21). */
const focusSettled = () =>
  waitFor(() => expect(document.activeElement).not.toBe(document.body));

describe("InventoryTab: loading, empty, error and loaded states", () => {
  it("shows 3 skeleton rows while loading", async () => {
    server.use(http.get(`${API}/pos/inventory`, () => new Promise(() => {})));

    render(<InventoryTab />);

    expect(screen.getAllByRole("row")).toHaveLength(4); // 1 header row + 3 skeleton rows
    expect(screen.queryByText("No inventory items.")).not.toBeInTheDocument();
    expectRenderFixture("loading");
  });

  it("shows a flat error paragraph with no retry button when the request fails", async () => {
    server.use(
      http.get(`${API}/pos/inventory`, () =>
        HttpResponse.json({ message: "Server error." }, { status: 500 }),
      ),
    );

    render(<InventoryTab />);

    expect(
      await screen.findByText("Failed to load inventory."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("shows 'No inventory items.' in a single colspan cell when the list is empty", async () => {
    serveInventory([]);

    render(<InventoryTab />);

    expect(await screen.findByText("No inventory items.")).toBeInTheDocument();
    const cell = screen.getByText("No inventory items.");
    expect(cell).toHaveAttribute("colspan", "6");
    expectRenderFixture("empty");
  });

  it("renders a row per item with quantity, unit, threshold and an Adjust action", async () => {
    serveInventory([
      item({
        id: 1,
        name: "Rice",
        quantity: "50.00",
        unit: "kg",
        restock_threshold: "20.00",
        status: "OK",
      }),
      item({
        id: 2,
        name: "Chicken",
        quantity: "8.00",
        unit: "kg",
        restock_threshold: "10.00",
        status: "LOW",
      }),
    ]);

    render(<InventoryTab />);

    expect(await screen.findByText("Rice")).toBeInTheDocument();
    expect(screen.getByText("50.00")).toBeInTheDocument();
    expect(screen.getAllByText("kg")).toHaveLength(2);
    expect(screen.getByText("20.00")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Adjust" })).toHaveLength(2);
  });
});

describe("InventoryTab: pagination", () => {
  it("shows Prev/Next pagination controls only when there is more than one page, and pages forward", async () => {
    const urls: URL[] = [];
    server.use(
      http.get(`${API}/pos/inventory`, ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({
          data: [item({ id: 1, name: "Rice" })],
          meta: { current_page: 1, last_page: 2, per_page: 1, total: 2 },
        });
      }),
    );
    const user = userEvent.setup();
    render(<InventoryTab />);
    await screen.findByText("Rice");

    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() =>
      expect(urls.at(-1)?.searchParams.get("page")).toBe("2"),
    );
  });

  it("does not show pagination controls when there is only one page", async () => {
    serveInventory([item({})]);
    render(<InventoryTab />);
    await screen.findByText("Rice");
    expect(
      screen.queryByRole("button", { name: "Next page" }),
    ).not.toBeInTheDocument();
  });
});

describe("InventoryTab: status badges (backend InventoryItem::status accessor enum)", () => {
  // InventoryItem::status (app/Models/InventoryItem.php) checked directly:
  // match(true) { quantity == 0 => OUT, quantity <= restock_threshold => LOW,
  // overstock_threshold !== null && quantity > overstock_threshold => OVER, default => OK }.
  // Priority order matters: OUT is checked before LOW, so a 0-quantity item is
  // OUT even if restock_threshold is also 0.
  it("shows OK ✓", async () => {
    serveInventory([item({ status: "OK" })]);
    render(<InventoryTab />);
    expect(await screen.findByText("OK ✓")).toBeInTheDocument();
  });

  it("shows LOW ⚠", async () => {
    serveInventory([item({ status: "LOW" })]);
    render(<InventoryTab />);
    expect(await screen.findByText("LOW ⚠")).toBeInTheDocument();
  });

  it("shows OUT ✕", async () => {
    serveInventory([item({ status: "OUT" })]);
    render(<InventoryTab />);
    expect(await screen.findByText("OUT ✕")).toBeInTheDocument();
  });

  it("shows OVER ▲", async () => {
    serveInventory([item({ status: "OVER" })]);
    render(<InventoryTab />);
    expect(await screen.findByText("OVER ▲")).toBeInTheDocument();
  });

  it("falls back to a muted badge with the raw status text for an unrecognized status value (H28; real defensive code, should never occur given the 4-value backend accessor)", async () => {
    serveInventory([
      item({ status: "WEIRD" as unknown as InventoryItem["status"] }),
    ]);
    render(<InventoryTab />);

    const badge = await screen.findByText("WEIRD");
    expect(badge).toHaveClass("bg-muted", "text-muted-foreground");
    expectRenderFixture("loaded-all-statuses-and-fallback");
  });
});

describe("InventoryTab: MANUAL_LOG_TYPES excludes 'sale' (second confirmed-intentional occurrence)", () => {
  // Sale is system-generated by checkout; cashiers may only manually log
  // Restock, Waste, Manual (comment in source). This 3-of-4 restriction on
  // InventoryLogType ("restock" | "waste" | "manual" | "sale") mirrors the
  // already-noted intentional exclusion on the inventory report's filter
  // dropdown from an earlier cluster's F-item — this is a second occurrence
  // of the same intentional design, not a new finding.
  it("the Log Type select only offers Restock, Waste and Manual", async () => {
    serveInventory([item({})]);
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    await user.click(screen.getByRole("combobox", { name: "Log Type" }));

    expect(
      await screen.findByRole("option", { name: "Restock" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Waste" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Manual" })).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Sale" }),
    ).not.toBeInTheDocument();
  });
});

describe("InventoryTab: StockAdjustmentModal", () => {
  it("opens showing the item name and current stock", async () => {
    serveInventory([item({ name: "Rice", quantity: "50.00", unit: "kg" })]);
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();

    expect(
      screen.getByRole("heading", { name: "Adjust Stock — Rice" }),
    ).toBeInTheDocument();
    // Scoped to the "Current stock" paragraph, not a bare text match: with the
    // quantity field still empty, the "New Total" preview below also reads
    // "50.00 kg" (add + 0 = unchanged), so an unscoped query would pass before
    // a real fix too (H28/F-16-style trap called out in the handoff).
    const currentStockParagraph = screen
      .getByText(/Current stock/)
      .closest("p");
    expect(currentStockParagraph).toHaveTextContent("50.00 kg");
    expectRenderFixture("modal-open");
  });

  it("rejects an empty form: Quantity is required, Reason is required", async () => {
    serveInventory([item({})]);
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    await user.click(screen.getByRole("button", { name: "Save Adjustment" }));

    expect(await screen.findByText("Quantity is required")).toBeInTheDocument();
    expect(screen.getByText("Reason is required")).toBeInTheDocument();
    expect(
      (
        await screen.findAllByText(
          "Please fix the highlighted fields before continuing.",
        )
      )[0],
    ).toBeInTheDocument();
    expectRenderFixture("validation-errors");
  });

  it("rejects a zero or negative quantity: Must be greater than 0", async () => {
    serveInventory([item({})]);
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    await user.type(screen.getByLabelText(/Quantity/), "0");
    await user.type(screen.getByLabelText("Reason"), "Spoiled");
    await user.click(screen.getByRole("button", { name: "Save Adjustment" }));

    expect(
      await screen.findByText("Must be greater than 0"),
    ).toBeInTheDocument();
  });

  it("New Total preview: add is current + input", async () => {
    serveInventory([item({ quantity: "50.00", unit: "kg" })]);
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    await user.type(screen.getByLabelText(/Quantity/), "15");

    expect(screen.getByText("New Total:")).toBeInTheDocument();
    expect(screen.getByText("65.00 kg")).toBeInTheDocument();
  });

  it("New Total preview: deduct floors at 0 in the preview, even past the current quantity", async () => {
    serveInventory([item({ quantity: "5.00", unit: "kg" })]);
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    await user.click(screen.getByRole("radio", { name: "Deduct Stock" }));
    await user.type(screen.getByLabelText(/Quantity/), "9999");

    expect(screen.getByText("0.00 kg")).toBeInTheDocument();
  });

  it("submits {direction, type, quantity, reason} with quantity still a string, not coerced to a number", async () => {
    serveInventory([item({ id: 1, name: "Rice" })]);
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/pos/inventory/1/adjust`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          message: "Stock adjusted.",
          item: item({ id: 1, name: "Rice", quantity: "65.00" }),
        } satisfies { message: string; item: InventoryItem });
      }),
    );
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    await user.type(screen.getByLabelText(/Quantity/), "15");
    await user.type(screen.getByLabelText("Reason"), "Delivery");
    await user.click(screen.getByRole("button", { name: "Save Adjustment" }));

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(captured.body).toEqual({
      direction: "add",
      type: "restock",
      quantity: "15",
      reason: "Delivery",
    });
    expect(typeof captured.body!.quantity).toBe("string");
  });

  it("on success: toasts 'Stock adjusted successfully.', closes the modal, and refetches /pos/inventory (one of the three invalidated query keys)", async () => {
    let hits = 0;
    server.use(
      http.get(`${API}/pos/inventory`, () => {
        hits += 1;
        return HttpResponse.json({
          data: [item({})] satisfies InventoryItem[],
          meta: { current_page: 1, last_page: 1, per_page: 25, total: 1 },
        });
      }),
      http.post(`${API}/pos/inventory/1/adjust`, () =>
        HttpResponse.json({
          message: "Stock adjusted.",
          item: item({ quantity: "65.00" }),
        } satisfies { message: string; item: InventoryItem }),
      ),
    );
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    const hitsBeforeSubmit = hits;
    await user.type(screen.getByLabelText(/Quantity/), "15");
    await user.type(screen.getByLabelText("Reason"), "Delivery");
    await user.click(screen.getByRole("button", { name: "Save Adjustment" }));

    expect(
      (await screen.findAllByText("Stock adjusted successfully."))[0],
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: /Adjust Stock/ }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(hits).toBeGreaterThan(hitsBeforeSubmit));
  });

  it("on error: toasts err.message when the backend sends one", async () => {
    server.use(
      http.get(`${API}/pos/inventory`, () =>
        HttpResponse.json({
          data: [item({})] satisfies InventoryItem[],
          meta: { current_page: 1, last_page: 1, per_page: 25, total: 1 },
        }),
      ),
      http.post(`${API}/pos/inventory/1/adjust`, () =>
        HttpResponse.json(
          { message: "Stock cannot go negative." },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    await user.type(screen.getByLabelText(/Quantity/), "15");
    await user.type(screen.getByLabelText("Reason"), "Delivery");
    await user.click(screen.getByRole("button", { name: "Save Adjustment" }));

    expect(
      (await screen.findAllByText("Stock cannot go negative."))[0],
    ).toBeInTheDocument();
  });

  it("on error: falls back to 'Failed to adjust stock.' when the backend sends no message", async () => {
    server.use(
      http.get(`${API}/pos/inventory`, () =>
        HttpResponse.json({
          data: [item({})] satisfies InventoryItem[],
          meta: { current_page: 1, last_page: 1, per_page: 25, total: 1 },
        }),
      ),
      http.post(`${API}/pos/inventory/1/adjust`, () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    await user.type(screen.getByLabelText(/Quantity/), "15");
    await user.type(screen.getByLabelText("Reason"), "Delivery");
    await user.click(screen.getByRole("button", { name: "Save Adjustment" }));

    expect(
      (await screen.findAllByText("Failed to adjust stock."))[0],
    ).toBeInTheDocument();
  });

  it("Cancel closes the modal without submitting", async () => {
    serveInventory([item({})]);
    const user = userEvent.setup();
    render(<InventoryTab />);

    await user.click(await screen.findByRole("button", { name: "Adjust" }));
    await focusSettled();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: /Adjust Stock/ }),
      ).not.toBeInTheDocument(),
    );
  });
});

describe("InventoryTab: the shared handlers.ts fixture", () => {
  it("renders the module's exported inventoryItemsFixture (Rice OK, Chicken LOW) unmodified", async () => {
    render(<InventoryTab />);

    expect(
      await screen.findByText(inventoryItemsFixture[0].name),
    ).toBeInTheDocument();
    expect(screen.getByText(inventoryItemsFixture[1].name)).toBeInTheDocument();
  });
});
