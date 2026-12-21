import { http, HttpResponse } from "msw";

import {
  render,
  screen,
  waitFor,
  fireEvent,
  within,
} from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { useCartStore } from "@/lib/store/cart";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import { MenuGrid } from "./menu-grid";

import type { PosMenuItem } from "@/types/pos-menu-item";

const API = "http://localhost:8000";

/** `GET /pos/menu-items` sends money as a decimal string (H25), as the backend fixture does. */
const mealItem: PosMenuItem = {
  id: 1,
  name: "Chicken Adobo Tray",
  price: "90.00",
  category: "meal",
  is_available: true,
  sort_order: 0,
  inventory_status: "OK",
  has_inventory_mapping: true,
  is_subscription_item: true,
};

const lowStockSnack: PosMenuItem = {
  id: 2,
  name: "Banana Chips",
  price: "15.00",
  category: "snack",
  is_available: true,
  sort_order: 1,
  inventory_status: "LOW",
  has_inventory_mapping: true,
  is_subscription_item: false,
};

const outOfStockDrink: PosMenuItem = {
  id: 3,
  name: "Fresh Buko Juice",
  price: "25.00",
  category: "drink",
  is_available: true,
  sort_order: 2,
  inventory_status: "OUT",
  has_inventory_mapping: true,
  is_subscription_item: false,
};

const unmappedExtra: PosMenuItem = {
  id: 4,
  name: "Extra Rice",
  price: "10.00",
  category: "extra",
  is_available: true,
  sort_order: 3,
  inventory_status: null,
  has_inventory_mapping: false,
  is_subscription_item: false,
};

const unconfiguredSnack: PosMenuItem = {
  id: 5,
  name: "Mystery Snack",
  price: "20.00",
  category: "snack",
  is_available: true,
  sort_order: 4,
  inventory_status: "OK",
  has_inventory_mapping: true,
  is_subscription_item: null,
};

const overstockedDrink: PosMenuItem = {
  id: 6,
  name: "Overstocked Juice Box",
  price: "18.00",
  category: "drink",
  is_available: true,
  sort_order: 5,
  inventory_status: "OVER",
  has_inventory_mapping: true,
  is_subscription_item: false,
};

const unavailableMeal: PosMenuItem = {
  id: 7,
  name: "Retired Combo",
  price: "50.00",
  category: "meal",
  is_available: false,
  sort_order: 6,
  inventory_status: "OK",
  has_inventory_mapping: true,
  is_subscription_item: false,
};

const allItems: PosMenuItem[] = [
  mealItem,
  lowStockSnack,
  outOfStockDrink,
  unmappedExtra,
  unconfiguredSnack,
  overstockedDrink,
  unavailableMeal,
];

/** Serves `GET /pos/menu-items`; counts how many times it was requested. */
function serveMenuItems(items: PosMenuItem[] = allItems) {
  let requestCount = 0;
  server.use(
    http.get(`${API}/pos/menu-items`, () => {
      requestCount += 1;
      return HttpResponse.json({
        data: items,
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 100,
          total: items.length,
        },
      });
    }),
  );
  return () => requestCount;
}

afterEach(() => {
  useCartStore.getState().clearCart();
});

describe("MenuGrid — states", () => {
  it("shows a loading skeleton before menu items arrive", () => {
    server.use(http.get(`${API}/pos/menu-items`, () => new Promise(() => {})));

    render(<MenuGrid />);

    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the screen's own error text when the menu items request fails", async () => {
    server.use(
      http.get(`${API}/pos/menu-items`, () =>
        HttpResponse.json({ message: "Server error." }, { status: 500 }),
      ),
    );

    render(<MenuGrid />);

    expect(
      await screen.findByText("Failed to load menu items."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("shows 'No items found.' when the search term matches nothing", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    await screen.findByText("Chicken Adobo Tray");

    fireEvent.change(screen.getByPlaceholderText(/search menu items/i), {
      target: { value: "Nonexistent Dish" },
    });

    await waitFor(
      () => expect(screen.getByText("No items found.")).toBeInTheDocument(),
      { timeout: 2000 },
    );
    expectRenderFixture("empty");
  });

  it("requests GET /pos/menu-items once and renders the loaded grid", async () => {
    const requestCount = serveMenuItems();
    render(<MenuGrid />);

    expect(await screen.findByText("Chicken Adobo Tray")).toBeInTheDocument();
    await waitFor(() => expect(requestCount()).toBe(1));
    expectRenderFixture("loaded");
  });

  it("never renders an unavailable item, even when it would otherwise match", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    await screen.findByText("Chicken Adobo Tray");

    expect(screen.queryByText("Retired Combo")).not.toBeInTheDocument();
  });
});

describe("MenuGrid — category and search filtering", () => {
  it("filters to one category when its tab is clicked", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    await screen.findByText("Chicken Adobo Tray");

    fireEvent.click(screen.getByRole("button", { name: "Snack" }));

    expect(screen.getByText("Banana Chips")).toBeInTheDocument();
    expect(screen.getByText("Mystery Snack")).toBeInTheDocument();
    expect(screen.queryByText("Chicken Adobo Tray")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Snack" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("returns to all categories when the All tab is clicked again", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    await screen.findByText("Chicken Adobo Tray");
    fireEvent.click(screen.getByRole("button", { name: "Snack" }));
    expect(screen.queryByText("Chicken Adobo Tray")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "All" }));

    expect(screen.getByText("Chicken Adobo Tray")).toBeInTheDocument();
  });

  it("debounces the typed search and filters by name, case-insensitively", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    await screen.findByText("Chicken Adobo Tray");

    fireEvent.change(screen.getByPlaceholderText(/search menu items/i), {
      target: { value: "banana" },
    });

    await waitFor(
      () => {
        expect(screen.getByText("Banana Chips")).toBeInTheDocument();
        expect(
          screen.queryByText("Chicken Adobo Tray"),
        ).not.toBeInTheDocument();
      },
      { timeout: 2000 },
    );
  });
});

describe("MenuGrid — adding items to the cart", () => {
  it("adds an available item to the cart when clicked", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Chicken Adobo Tray");

    fireEvent.click(item.closest("button") as HTMLButtonElement);

    expect(useCartStore.getState().items).toEqual([
      {
        id: 1,
        name: "Chicken Adobo Tray",
        price: 90,
        quantity: 1,
        category: "meal",
      },
    ]);
  });

  it("increments the quantity and shows the cart badge on a second click", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Chicken Adobo Tray");
    const button = item.closest("button") as HTMLButtonElement;

    fireEvent.click(button);
    fireEvent.click(button);

    expect(useCartStore.getState().items).toEqual([
      {
        id: 1,
        name: "Chicken Adobo Tray",
        price: 90,
        quantity: 2,
        category: "meal",
      },
    ]);
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("does not add an out-of-stock item to the cart", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Fresh Buko Juice");
    const button = item.closest("button") as HTMLButtonElement;

    expect(button).toBeDisabled();
    expect(screen.getByText("Out of Stock")).toBeInTheDocument();

    fireEvent.click(button);

    expect(useCartStore.getState().items).toEqual([]);
  });

  it("does not add an item with no inventory mapping to the cart", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Extra Rice");
    const button = item.closest("button") as HTMLButtonElement;

    expect(button).toBeDisabled();
    expect(screen.getByText("Not linked")).toBeInTheDocument();

    fireEvent.click(button);

    expect(useCartStore.getState().items).toEqual([]);
  });

  it("does not add an item whose subscription flag is unset to the cart", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Mystery Snack");
    const button = item.closest("button") as HTMLButtonElement;

    expect(button).toBeDisabled();
    expect(screen.getByText("Not Set Up")).toBeInTheDocument();

    fireEvent.click(button);

    expect(useCartStore.getState().items).toEqual([]);
  });

  it("shows a Low Stock badge but still allows adding the item", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Banana Chips");
    const button = item.closest("button") as HTMLButtonElement;

    expect(button).not.toBeDisabled();
    expect(screen.getByText("Low Stock")).toBeInTheDocument();

    fireEvent.click(button);

    expect(useCartStore.getState().items).toEqual([
      {
        id: 2,
        name: "Banana Chips",
        price: 15,
        quantity: 1,
        category: "snack",
      },
    ]);
  });

  it("shows a SUB badge for an item marked as a subscription item, and allows adding it", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Chicken Adobo Tray");
    const button = item.closest("button") as HTMLButtonElement;

    expect(screen.getByText("SUB")).toBeInTheDocument();
    expect(button).not.toBeDisabled();
  });

  it("does not disable or badge an OVER-stocked item beyond its category badge", async () => {
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Overstocked Juice Box");
    const button = item.closest("button") as HTMLButtonElement;

    expect(button).not.toBeDisabled();
    expect(within(button).queryByText("Out of Stock")).not.toBeInTheDocument();
    expect(within(button).queryByText("Low Stock")).not.toBeInTheDocument();
  });

  it("blocks a non-subscription item when the cart's payment method is subscription", async () => {
    useCartStore.setState({ paymentMethod: "subscription" });
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Banana Chips");
    const button = item.closest("button") as HTMLButtonElement;

    expect(button).toBeDisabled();

    fireEvent.click(button);

    expect(useCartStore.getState().items).toEqual([]);
  });

  it("still allows a configured subscription item when the payment method is subscription", async () => {
    useCartStore.setState({ paymentMethod: "subscription" });
    serveMenuItems();
    render(<MenuGrid />);
    const item = await screen.findByText("Chicken Adobo Tray");
    const button = item.closest("button") as HTMLButtonElement;

    expect(button).not.toBeDisabled();

    fireEvent.click(button);

    expect(useCartStore.getState().items).toEqual([
      {
        id: 1,
        name: "Chicken Adobo Tray",
        price: 90,
        quantity: 1,
        category: "meal",
      },
    ]);
  });
});
