import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { useAuthStore } from "@/lib/store/auth";
import { useCartStore } from "@/lib/store/cart";

import { CartPanel } from "./cart-panel";

import type { Order, PosStudent } from "@/types/order";

const API = "http://localhost:8000";

/** The order POST /pos/checkout returns, shaped like the backend fixture: decimal strings, and
 * created_at as "Y-m-d H:i:s" because OrderResource sends toDateTimeString(). */
const checkoutOrder: Order = {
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

/** Captures the JSON body the component actually posts to /pos/checkout. */
function captureCheckout() {
  const captured: { body: Record<string, unknown> | null } = { body: null };
  server.use(
    http.post(`${API}/pos/checkout`, async ({ request }) => {
      captured.body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ order: checkoutOrder } satisfies {
        order: Order;
      });
    }),
  );
  return captured;
}

function seedAdmin() {
  useAuthStore.setState({
    token: "test-token",
    user: {
      id: 1,
      first_name: "Ada",
      last_name: "Reyes",
      email: "ada@example.com",
      roles: ["admin"],
      branches: [],
    },
    activeBranch: null,
  });
}

function seedCart() {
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
    student: null,
    isWalkIn: true,
    paymentMethod: "cash",
    notes: "",
  });
}

function seedCashier() {
  useAuthStore.setState({
    token: "test-token",
    user: {
      id: 2,
      first_name: "Carlo",
      last_name: "Reyes",
      email: "carlo@example.com",
      roles: ["cashier"],
      branches: [],
    },
    activeBranch: null,
  });
}

/** Builds a PosStudent, shaped like the backend fixture: wallet_balance is a
 * number, credit_balance is a decimal string (H25). */
function buildPosStudent(overrides: Partial<PosStudent> = {}): PosStudent {
  return {
    id: 5,
    full_name: "Juan Dela Cruz",
    first_name: "Juan",
    last_name: "Dela Cruz",
    student_number: "2026-0005",
    grade_level: "Grade 4",
    section: "Rizal",
    has_photo: false,
    student_type: "non_subscription",
    student_type_label: "Non-Subscription",
    enrollment_status: "enrolled",
    enrollment_status_label: "Enrolled",
    points: 0,
    total_spent: "0.00",
    credit_balance: "0.00",
    wallet_balance: 500,
    subscription_daily_status: null,
    subscription_monthly_status: null,
    ...overrides,
  };
}

/** The payment method buttons render an icon and a label as sibling nodes with
 * no literal space between them in the JSX, but each icon is unique, so a
 * regex anchored on the icon reliably finds one button without colliding with
 * "GCash" (which contains the substring "Cash") or the discount-type buttons
 * ("% Percent" / "₱ Fixed"), which use different symbols. */
function gcashButton() {
  return screen.getByRole("button", { name: /^📱/ });
}
function walletButton() {
  return screen.getByRole("button", { name: /Wallet/ });
}
function subscriptionButton() {
  return screen.getByRole("button", { name: /Subscription/ });
}

beforeEach(() => {
  seedAdmin();
  seedCart();
});

afterEach(() => {
  useCartStore.getState().clearCart();
  useAuthStore.getState().logout();
});

/** Walks the two-step confirm flow and returns once the request has landed. */
async function proceedToCheckout(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Amount Tendered"), "500");
  await user.click(screen.getByRole("button", { name: /Confirm Purchase/ }));
  await user.click(screen.getByRole("button", { name: "Proceed" }));
}

describe("CartPanel checkout payload", () => {
  it("sends discount_type and discount_value, not a precomputed discount_amount", async () => {
    const captured = captureCheckout();
    const user = userEvent.setup();

    render(<CartPanel onOrderComplete={jest.fn()} />);

    // Subtotal is 200.00 (2 x 100). Apply a fixed ₱20 discount.
    await user.type(screen.getByLabelText("Discount amount"), "20");
    await user.type(
      screen.getByLabelText("Discount reason"),
      "Staff meal allowance",
    );
    await proceedToCheckout(user);

    await waitFor(() => expect(captured.body).not.toBeNull());

    expect(captured.body).toMatchObject({
      discount_type: "fixed",
      discount_value: 20,
      discount_reason: "Staff meal allowance",
    });
    // The API never reads this key — sending it means no discount is applied.
    expect(captured.body).not.toHaveProperty("discount_amount");
  });

  it("sends percent discounts as the raw percentage, not the peso amount", async () => {
    const captured = captureCheckout();
    const user = userEvent.setup();

    render(<CartPanel onOrderComplete={jest.fn()} />);

    await user.click(screen.getByRole("button", { name: "% Percent" }));
    await user.type(screen.getByLabelText("Discount amount"), "10");
    await user.type(screen.getByLabelText("Discount reason"), "Promo day");
    await proceedToCheckout(user);

    await waitFor(() => expect(captured.body).not.toBeNull());

    // 10 (the percentage) — never 20, the peso amount derived from a 200 subtotal.
    expect(captured.body).toMatchObject({
      discount_type: "percent",
      discount_value: 10,
    });
  });

  it("omits all discount fields when no discount is entered", async () => {
    const captured = captureCheckout();
    const user = userEvent.setup();

    render(<CartPanel onOrderComplete={jest.fn()} />);
    await proceedToCheckout(user);

    await waitFor(() => expect(captured.body).not.toBeNull());

    expect(captured.body).not.toHaveProperty("discount_type");
    expect(captured.body).not.toHaveProperty("discount_value");
    expect(captured.body).not.toHaveProperty("discount_reason");
  });

  it("blocks checkout when a discount has no reason", async () => {
    const captured = captureCheckout();
    const user = userEvent.setup();

    render(<CartPanel onOrderComplete={jest.fn()} />);

    await user.type(screen.getByLabelText("Discount amount"), "20");
    await proceedToCheckout(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A reason is required when applying a discount.",
    );
    expect(captured.body).toBeNull();
  });
});

describe("CartPanel discount role gate", () => {
  it("hides the discount UI entirely for a role other than admin or manager", () => {
    seedCashier();

    render(<CartPanel onOrderComplete={jest.fn()} />);

    expect(screen.queryByLabelText("Discount amount")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Discount reason")).not.toBeInTheDocument();
  });

  it("hides the discount UI for an admin when the payment method is subscription", () => {
    seedAdmin();
    useCartStore.setState({
      student: buildPosStudent({ student_type: "subscription" }),
      isWalkIn: false,
      paymentMethod: "subscription",
    });

    render(<CartPanel onOrderComplete={jest.fn()} />);

    expect(screen.queryByLabelText("Discount amount")).not.toBeInTheDocument();
  });

  it("shows the discount UI for an admin on a non-subscription payment method", () => {
    render(<CartPanel onOrderComplete={jest.fn()} />);

    expect(screen.getByLabelText("Discount amount")).toBeInTheDocument();
  });
});

describe("CartPanel payment method selection", () => {
  it("disables Wallet and Subscription for a walk-in sale", () => {
    // seedCart (in beforeEach) leaves isWalkIn: true, student: null.
    render(<CartPanel onOrderComplete={jest.fn()} />);

    expect(walletButton()).toBeDisabled();
    expect(subscriptionButton()).toBeDisabled();
    expectRenderFixture("default-walk-in");
  });

  it("enables Wallet but disables Subscription for a selected non-subscription student", () => {
    useCartStore.setState({
      student: buildPosStudent({ student_type: "non_subscription" }),
      isWalkIn: false,
    });

    render(<CartPanel onOrderComplete={jest.fn()} />);

    expect(walletButton()).not.toBeDisabled();
    expect(subscriptionButton()).toBeDisabled();
  });

  it("enables both Wallet and Subscription for a selected subscription student", () => {
    useCartStore.setState({
      student: buildPosStudent({ student_type: "subscription" }),
      isWalkIn: false,
    });

    render(<CartPanel onOrderComplete={jest.fn()} />);

    expect(walletButton()).not.toBeDisabled();
    expect(subscriptionButton()).not.toBeDisabled();
  });

  it("selecting GCash shows the optional reference number field", async () => {
    const user = userEvent.setup();
    render(<CartPanel onOrderComplete={jest.fn()} />);

    expect(
      screen.queryByLabelText("Reference Number (optional)"),
    ).not.toBeInTheDocument();

    await user.click(gcashButton());

    expect(
      screen.getByLabelText("Reference Number (optional)"),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Amount Tendered")).not.toBeInTheDocument();
    expectRenderFixture("gcash-selected");
  });

  it("selecting Wallet for a selected student shows the wallet balance block", async () => {
    useCartStore.setState({
      student: buildPosStudent({ wallet_balance: 123.45 }),
      isWalkIn: false,
    });
    const user = userEvent.setup();
    render(<CartPanel onOrderComplete={jest.fn()} />);

    await user.click(walletButton());

    expect(screen.getByText("Wallet Balance")).toBeInTheDocument();
    expect(screen.getByText("₱123.45")).toBeInTheDocument();
    expect(screen.getByText("After Purchase")).toBeInTheDocument();
    expectRenderFixture("wallet-selected");
  });

  it("selecting Subscription for a student with no daily status shows the static coverage note", async () => {
    useCartStore.setState({
      student: buildPosStudent({
        student_type: "subscription",
        subscription_daily_status: null,
      }),
      isWalkIn: false,
    });
    const user = userEvent.setup();
    render(<CartPanel onOrderComplete={jest.fn()} />);

    await user.click(subscriptionButton());

    expect(
      screen.getByText("Covered by monthly subscription"),
    ).toBeInTheDocument();
  });
});

describe("CartPanel cash amount tendered and change", () => {
  it("shows no Change row until an amount is tendered", () => {
    render(<CartPanel onOrderComplete={jest.fn()} />);

    expect(screen.queryByText("Change")).not.toBeInTheDocument();
  });

  it("shows the change due once an amount is typed, for both a shortfall and a surplus", async () => {
    const user = userEvent.setup();
    render(<CartPanel onOrderComplete={jest.fn()} />);

    // Subtotal is 200.00 (2 x 100).
    await user.type(screen.getByLabelText("Amount Tendered"), "50");
    expect(screen.getByText("₱-150.00")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Amount Tendered"));
    await user.type(screen.getByLabelText("Amount Tendered"), "500");
    expect(screen.getByText("₱300.00")).toBeInTheDocument();
  });
});

describe("CartPanel confirm dialog", () => {
  it("does not submit when the confirm dialog is canceled", async () => {
    const captured = captureCheckout();
    const user = userEvent.setup();

    render(<CartPanel onOrderComplete={jest.fn()} />);

    await user.type(screen.getByLabelText("Amount Tendered"), "500");
    await user.click(screen.getByRole("button", { name: /Confirm Purchase/ }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expectRenderFixture("confirm-dialog-open");

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(captured.body).toBeNull();
  });
});

describe("CartPanel checkout payload shape", () => {
  it("sends no student_id for a walk-in sale", async () => {
    const captured = captureCheckout();
    const user = userEvent.setup();

    render(<CartPanel onOrderComplete={jest.fn()} />);
    await proceedToCheckout(user);

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(captured.body).not.toHaveProperty("student_id");
  });

  it("sends the selected student's id for a non-walk-in sale", async () => {
    const student = buildPosStudent();
    useCartStore.setState({ student, isWalkIn: false });
    const captured = captureCheckout();
    const user = userEvent.setup();

    render(<CartPanel onOrderComplete={jest.fn()} />);
    await proceedToCheckout(user);

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(captured.body).toMatchObject({ student_id: student.id });
  });

  it("sends exactly the CheckoutRequest fields for a cash, non-discount, walk-in sale", async () => {
    const captured = captureCheckout();
    const user = userEvent.setup();

    render(<CartPanel onOrderComplete={jest.fn()} />);
    await user.type(
      screen.getByPlaceholderText("Order notes (optional)…"),
      "Extra napkins please",
    );
    await proceedToCheckout(user);

    await waitFor(() => expect(captured.body).not.toBeNull());
    // No student_id (walk-in), no discount_*, no reference_number (not gcash),
    // no use_credit (never toggled on) — all dropped by JSON.stringify because
    // the component leaves them undefined rather than sending false/null.
    expect(captured.body).toEqual({
      payment_method: "cash",
      items: [{ pos_menu_item_id: 7, quantity: 2 }],
      notes: "Extra napkins please",
      amount_tendered: 500,
    });
  });
});

describe("CartPanel insufficient funds flow", () => {
  it("shows the insufficient-funds modal on an insufficient-balance error, and resubmits with use_credit after Use Credit & Continue", async () => {
    seedAdmin();
    const student = buildPosStudent({
      wallet_balance: 50,
      credit_balance: "0.00",
    });
    useCartStore.setState({
      student,
      isWalkIn: false,
      paymentMethod: "wallet",
    });

    const bodies: Record<string, unknown>[] = [];
    let callCount = 0;
    server.use(
      http.post(`${API}/pos/checkout`, async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        callCount += 1;
        if (callCount === 1) {
          return HttpResponse.json(
            { message: "Insufficient wallet balance." },
            { status: 422 },
          );
        }
        return HttpResponse.json({ order: checkoutOrder } satisfies {
          order: Order;
        });
      }),
    );

    const user = userEvent.setup();
    render(<CartPanel onOrderComplete={jest.fn()} />);

    await user.click(screen.getByRole("button", { name: /Confirm Purchase/ }));
    await user.click(screen.getByRole("button", { name: "Proceed" }));

    expect(
      await screen.findByText("Insufficient Wallet Balance"),
    ).toBeInTheDocument();
    expectRenderFixture("insufficient-funds-modal-open");

    await user.click(
      screen.getByRole("button", { name: "Use Credit & Continue" }),
    );

    await waitFor(() => expect(bodies.length).toBe(2));
    expect(bodies[0]).not.toHaveProperty("use_credit");
    expect(bodies[1]).toMatchObject({ use_credit: true });
  });
});
