import userEvent from "@testing-library/user-event";

import { act, render, screen } from "@/__tests__/test-utils";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { useAuthStore } from "@/lib/store/auth";
import { useCartStore } from "@/lib/store/cart";

import PosPage from "./page";

import type { AuthUser } from "@/types/auth";
import type { Order, PosStudent } from "@/types/order";

/**
 * This file characterizes the shell's own logic — tab switching, role-gating,
 * the keyboard-shortcuts hook wiring, and the completedOrder/receipt-modal
 * hookup — without re-testing each child's internals, which are each covered
 * in their own dedicated test files elsewhere in Spec 17.
 *
 * Mocking choices:
 * - CartPanel, MenuGrid, StudentSearchInput, MenuMgmtTab, TransactionHistoryTab
 *   and ReceiptModal are mocked, as the task brief directs (each belongs to
 *   another cluster's own dedicated test file).
 * - AppHeader and AppNavSheet are ALSO mocked, even though the brief's list
 *   didn't name them by name. They are navigation chrome (task 5.6's scope,
 *   not 5.5's), and both already have their own dedicated test files
 *   (components/navigation/app-header.test.tsx, app-nav-sheet.test.tsx).
 *   Rendering them for real here would also require inventing new MSW
 *   handlers for /staff/notifications/unread-count and /pre-registrations
 *   (NotificationBell's and AppNavSheet's own queries) that no handler in
 *   __tests__/mocks/handlers.ts currently covers — that data model belongs
 *   to cluster 5.6, not this one.
 * - InventoryTab is mocked here too (decision left open by the brief). Its
 *   own internals are characterized for real in inventory-tab.test.tsx in
 *   this same commit. Mocking it here keeps this shell test fully free of
 *   network requests (confirmed: with every child mocked, PosPage itself
 *   makes no API calls — it only reads/writes the auth and cart Zustand
 *   stores), which is simpler and more deterministic than mixing one real
 *   data-fetching child into an otherwise-mocked tree.
 */

const mockStudent: PosStudent = {
  id: 42,
  full_name: "Juan Dela Cruz",
  first_name: "Juan",
  last_name: "Dela Cruz",
  student_number: "S-0042",
  grade_level: "Grade 3",
  section: "A",
  has_photo: false,
  student_type: "subscription",
  student_type_label: "Subscription",
  enrollment_status: "enrolled",
  enrollment_status_label: "Enrolled",
  points: 0,
  total_spent: "0.00",
  credit_balance: "0.00",
  wallet_balance: 500,
  subscription_daily_status: null,
  subscription_monthly_status: null,
};

const mockOrder: Order = {
  id: 1,
  branch_id: 1,
  student_id: null,
  cashier_id: 1,
  receipt_number: "R-0001",
  payment_method: "cash",
  payment_method_label: "Cash",
  subtotal: "200.00",
  discount_amount: "0.00",
  discount_reason: null,
  total: "200.00",
  amount_tendered: "500.00",
  change_amount: "300.00",
  reference_number: null,
  notes: null,
  is_credit: false,
  credit_amount: "0.00",
  points_earned: 0,
  status: "completed",
  voided_at: null,
  void_reason: null,
  created_at: "2026-08-15 12:00:00",
};

const mockCheckoutButtonClick = jest.fn();

interface MockAppHeaderProps {
  onMenuOpen: () => void;
}
interface MockAppNavSheetProps {
  open: boolean;
}
interface MockStudentSearchInputProps {
  onStudentSelected: (student: PosStudent | null) => void;
  onWalkIn: () => void;
  selectedStudent: PosStudent | null;
  isWalkIn: boolean;
}
interface MockCartPanelProps {
  onOrderComplete: (order: Order) => void;
}
interface MockReceiptModalProps {
  order: Order | null;
  onNewOrder: () => void;
}

jest.mock("@/components/navigation/app-header", () => ({
  AppHeader: ({ onMenuOpen }: MockAppHeaderProps) => (
    <button type="button" onClick={onMenuOpen}>
      Mock AppHeader: open menu
    </button>
  ),
}));

jest.mock("@/components/navigation/app-nav-sheet", () => ({
  AppNavSheet: ({ open }: MockAppNavSheetProps) => (
    <div data-testid="mock-nav-sheet">{open ? "nav-open" : "nav-closed"}</div>
  ),
}));

jest.mock("@/components/pos/student-search-input", () => ({
  StudentSearchInput: (props: MockStudentSearchInputProps) => (
    <div data-testid="mock-student-search">
      <span>isWalkIn: {String(props.isWalkIn)}</span>
      <span>selectedStudent: {props.selectedStudent?.full_name ?? "none"}</span>
      <button
        type="button"
        onClick={() => props.onStudentSelected(mockStudent)}
      >
        Mock: select student
      </button>
      <button type="button" onClick={props.onWalkIn}>
        Mock: walk-in
      </button>
    </div>
  ),
}));

jest.mock("@/components/pos/menu-grid", () => ({
  MenuGrid: () => <div data-testid="mock-menu-grid">Mock MenuGrid</div>,
}));

jest.mock("@/components/pos/cart-panel", () => ({
  CartPanel: (props: MockCartPanelProps) => (
    <div data-testid="mock-cart-panel">
      {/* The real CartPanel's confirm button carries this exact attribute
       * (components/pos/cart-panel.tsx:603, checked directly). The keyboard
       * shortcut's onCheckout does `document.querySelector("[data-pos-checkout]")?.click()`,
       * so this proves the page really wires that selector through, not just
       * that the hook's onCheckout callback fired. */}
      <button type="button" data-pos-checkout onClick={mockCheckoutButtonClick}>
        Mock: confirm purchase
      </button>
      <button type="button" onClick={() => props.onOrderComplete(mockOrder)}>
        Mock: complete order
      </button>
    </div>
  ),
}));

jest.mock("@/components/pos/menu-mgmt-tab", () => ({
  MenuMgmtTab: () => <div data-testid="mock-menu-mgmt">Mock MenuMgmtTab</div>,
}));

jest.mock("@/components/pos/transaction-history-tab", () => ({
  TransactionHistoryTab: () => (
    <div data-testid="mock-transactions">Mock TransactionHistoryTab</div>
  ),
}));

jest.mock("@/components/pos/inventory-tab", () => ({
  InventoryTab: () => (
    <div data-testid="mock-inventory-tab">Mock InventoryTab</div>
  ),
}));

jest.mock("@/components/pos/receipt-modal", () => ({
  ReceiptModal: (props: MockReceiptModalProps) =>
    props.order ? (
      <div data-testid="mock-receipt-modal">
        <span>receipt: {props.order.receipt_number}</span>
        <button type="button" onClick={props.onNewOrder}>
          Mock: new order
        </button>
      </div>
    ) : (
      <div data-testid="mock-receipt-modal-empty" />
    ),
}));

function seedUser(roles: string[]) {
  useAuthStore.setState({
    token: "test-token",
    user: {
      id: 1,
      first_name: "Ada",
      last_name: "Reyes",
      email: "ada@example.com",
      roles,
      branches: [],
    } satisfies AuthUser,
    activeBranch: null,
  });
}

beforeEach(() => {
  mockCheckoutButtonClick.mockClear();
});

afterEach(() => {
  useAuthStore.getState().logout();
  useCartStore.getState().clearCart();
});

describe("PosPage: tab bar role visibility", () => {
  it("shows only POS and Transactions for a plain staff role", () => {
    seedUser(["staff"]);
    render(<PosPage />);

    expect(screen.getByRole("button", { name: "POS" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Transactions" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Menu Mgmt" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Inventory" }),
    ).not.toBeInTheDocument();
    expectRenderFixture("tabs-staff");
  });

  it("shows POS, Transactions and Inventory for a supervisor, but not Menu Mgmt", () => {
    seedUser(["supervisor"]);
    render(<PosPage />);

    expect(screen.getByRole("button", { name: "POS" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Transactions" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Inventory" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Menu Mgmt" }),
    ).not.toBeInTheDocument();
    expectRenderFixture("tabs-supervisor");
  });

  it("shows all four tabs for a manager (requiresRole uses .some(), not every role)", () => {
    seedUser(["manager"]);
    render(<PosPage />);

    expect(screen.getByRole("button", { name: "POS" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Transactions" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Menu Mgmt" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Inventory" }),
    ).toBeInTheDocument();
  });

  it("shows all four tabs for an admin", () => {
    seedUser(["admin"]);
    render(<PosPage />);

    expect(screen.getByRole("button", { name: "POS" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Transactions" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Menu Mgmt" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Inventory" }),
    ).toBeInTheDocument();
    expectRenderFixture("tabs-admin");
  });
});

describe("PosPage: tab switching", () => {
  it("defaults to the POS tab content", () => {
    seedUser(["admin"]);
    render(<PosPage />);

    expect(screen.getByTestId("mock-student-search")).toBeInTheDocument();
    expect(screen.getByTestId("mock-menu-grid")).toBeInTheDocument();
    expect(screen.getByTestId("mock-cart-panel")).toBeInTheDocument();
    expect(screen.queryByTestId("mock-transactions")).not.toBeInTheDocument();
    expectRenderFixture("pos-tab-default");
  });

  it("marks the active tab with aria-pressed, matching settle-credit-dialog's pattern (F-54)", async () => {
    seedUser(["admin"]);
    const user = userEvent.setup();
    render(<PosPage />);

    expect(screen.getByRole("button", { name: "POS" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("button", { name: "Transactions" }),
    ).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByRole("button", { name: "Transactions" }));

    expect(screen.getByRole("button", { name: "POS" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(
      screen.getByRole("button", { name: "Transactions" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("switches to Transactions content on click", async () => {
    seedUser(["admin"]);
    const user = userEvent.setup();
    render(<PosPage />);

    await user.click(screen.getByRole("button", { name: "Transactions" }));

    expect(screen.getByTestId("mock-transactions")).toBeInTheDocument();
    expect(screen.queryByTestId("mock-cart-panel")).not.toBeInTheDocument();
    expectRenderFixture("transactions-tab");
  });

  it("switches to Menu Mgmt content for an authorized role (admin)", async () => {
    seedUser(["admin"]);
    const user = userEvent.setup();
    render(<PosPage />);

    await user.click(screen.getByRole("button", { name: "Menu Mgmt" }));

    expect(screen.getByTestId("mock-menu-mgmt")).toBeInTheDocument();
    expect(
      screen.queryByText("Only admins and managers can manage menu items."),
    ).not.toBeInTheDocument();
    expectRenderFixture("menu-mgmt-tab");
  });

  it("switches to Inventory content for an authorized role (supervisor)", async () => {
    seedUser(["supervisor"]);
    const user = userEvent.setup();
    render(<PosPage />);

    await user.click(screen.getByRole("button", { name: "Inventory" }));

    expect(screen.getByTestId("mock-inventory-tab")).toBeInTheDocument();
    expect(
      screen.queryByText("You do not have access to inventory."),
    ).not.toBeInTheDocument();
    expectRenderFixture("inventory-tab");
  });
});

describe("PosPage: double-gate dead code (role revoked mid-session on a gated tab)", () => {
  // page.tsx gates each tab TWICE: the tab bar filters out menu-mgmt/inventory
  // for an unauthorized role via `visibleTabs`, AND the tab *content* area has
  // its own inline re-check. In ordinary use the second check's "unauthorized"
  // branch is unreachable, because the button that would set `activeTab` to
  // that value is never rendered for that role. It's real written code, so we
  // characterize it directly: seed an authorized role, click the tab button to
  // set `activeTab`, then revoke the role via `act(() => useAuthStore.setState(...))`
  // without unmounting — `activeTab` state survives the re-render, but the
  // inline role check now fails, reaching the fallback paragraph. (A real-world
  // analogue: a supervisor's role could be revoked by another admin while they
  // are sitting on that tab.)
  it("falls back to the admin/manager-only message when the role is revoked while on Menu Mgmt", async () => {
    seedUser(["manager"]);
    const user = userEvent.setup();
    render(<PosPage />);

    await user.click(screen.getByRole("button", { name: "Menu Mgmt" }));
    expect(screen.getByTestId("mock-menu-mgmt")).toBeInTheDocument();

    act(() => {
      useAuthStore.setState({
        user: {
          ...useAuthStore.getState().user!,
          roles: ["staff"],
        },
      });
    });

    expect(screen.queryByTestId("mock-menu-mgmt")).not.toBeInTheDocument();
    expect(
      screen.getByText("Only admins and managers can manage menu items."),
    ).toBeInTheDocument();
    // The tab button itself also disappears from the bar, since visibleTabs
    // recomputes from the (now downgraded) role on every render.
    expect(
      screen.queryByRole("button", { name: "Menu Mgmt" }),
    ).not.toBeInTheDocument();
    expectRenderFixture("role-revoked-menu-mgmt");
  });

  it("falls back to the inventory-access message when the role is revoked while on Inventory", async () => {
    seedUser(["supervisor"]);
    const user = userEvent.setup();
    render(<PosPage />);

    await user.click(screen.getByRole("button", { name: "Inventory" }));
    expect(screen.getByTestId("mock-inventory-tab")).toBeInTheDocument();

    act(() => {
      useAuthStore.setState({
        user: {
          ...useAuthStore.getState().user!,
          roles: ["staff"],
        },
      });
    });

    expect(screen.queryByTestId("mock-inventory-tab")).not.toBeInTheDocument();
    expect(
      screen.getByText("You do not have access to inventory."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Inventory" }),
    ).not.toBeInTheDocument();
    expectRenderFixture("role-revoked-inventory");
  });
});

describe("PosPage: student search and walk-in wiring", () => {
  it("wires StudentSearchInput's onStudentSelected to the cart store's setStudent", async () => {
    seedUser(["admin"]);
    const user = userEvent.setup();
    render(<PosPage />);

    await user.click(
      screen.getByRole("button", { name: "Mock: select student" }),
    );

    expect(useCartStore.getState().student?.id).toBe(42);
    expect(
      screen.getByText("selectedStudent: Juan Dela Cruz"),
    ).toBeInTheDocument();
  });

  it("wires the walk-in button to setWalkIn(true), and it also clears any selected student", async () => {
    seedUser(["admin"]);
    const user = userEvent.setup();
    render(<PosPage />);

    await user.click(
      screen.getByRole("button", { name: "Mock: select student" }),
    );
    expect(useCartStore.getState().student?.id).toBe(42);

    await user.click(screen.getByRole("button", { name: "Mock: walk-in" }));

    expect(useCartStore.getState().isWalkIn).toBe(true);
    expect(useCartStore.getState().student).toBeNull();
    expect(screen.getByText("isWalkIn: true")).toBeInTheDocument();
    expect(screen.getByText("selectedStudent: none")).toBeInTheDocument();
  });
});

describe("PosPage: checkout keyboard shortcut wiring", () => {
  it("Ctrl+Enter clicks the real [data-pos-checkout] button rendered by CartPanel", () => {
    seedUser(["admin"]);
    render(<PosPage />);

    expect(mockCheckoutButtonClick).not.toHaveBeenCalled();

    // Dispatched on document.body, not window directly: the hook's listener
    // reads `e.target.tagName`, and a real keydown always bubbles up from
    // whichever element has focus (document.body at minimum) — dispatching
    // straight on `window` would leave `e.target` as `window` itself, which
    // has no `tagName` and would throw inside the hook.
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          ctrlKey: true,
          bubbles: true,
        }),
      );
    });

    expect(mockCheckoutButtonClick).toHaveBeenCalledTimes(1);
  });
});

describe("PosPage: receipt modal and new-order wiring", () => {
  it("passes the completed order through to ReceiptModal, and New Order clears it and the cart", async () => {
    seedUser(["admin"]);
    useCartStore.setState({
      items: [
        {
          id: 7,
          name: "Chicken Adobo",
          price: 100,
          quantity: 2,
          category: "meal",
        },
      ],
    });
    const user = userEvent.setup();
    render(<PosPage />);

    expect(screen.getByTestId("mock-receipt-modal-empty")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Mock: complete order" }),
    );

    expect(screen.getByTestId("mock-receipt-modal")).toBeInTheDocument();
    expect(screen.getByText("receipt: R-0001")).toBeInTheDocument();
    expectRenderFixture("receipt-modal-shown");

    await user.click(screen.getByRole("button", { name: "Mock: new order" }));

    expect(screen.getByTestId("mock-receipt-modal-empty")).toBeInTheDocument();
    expect(useCartStore.getState().items).toEqual([]);
  });
});

describe("PosPage: nav sheet wiring", () => {
  it("opens the nav sheet when the header's menu button is clicked", async () => {
    seedUser(["admin"]);
    const user = userEvent.setup();
    render(<PosPage />);

    expect(screen.getByTestId("mock-nav-sheet")).toHaveTextContent(
      "nav-closed",
    );

    await user.click(
      screen.getByRole("button", { name: "Mock AppHeader: open menu" }),
    );

    expect(screen.getByTestId("mock-nav-sheet")).toHaveTextContent("nav-open");
  });
});
