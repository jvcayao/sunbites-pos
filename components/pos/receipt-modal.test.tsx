import userEvent from "@testing-library/user-event";

import { render, screen, waitFor } from "@/__tests__/test-utils";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import { ReceiptModal } from "./receipt-modal";

import type { Order } from "@/types/order";

/** The order a receipt renders, shaped like the backend fixture (same shape
 * cart-panel.test.tsx uses): decimal strings, and created_at as
 * "Y-m-d H:i:s" because OrderResource sends toDateTimeString(). */
const baseOrder: Order = {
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

function buildOrder(overrides: Partial<Order> = {}): Order {
  return { ...baseOrder, ...overrides };
}

describe("ReceiptModal", () => {
  it("renders header, items, and totals for a cash sale with change, and the New Order action", async () => {
    const onNewOrder = jest.fn();
    const order = buildOrder({
      items: [
        {
          id: 1,
          pos_menu_item_id: 7,
          name: "Chicken Adobo",
          price: "100.00",
          quantity: 2,
          line_total: "200.00",
        },
      ],
      cashier: { id: 1, name: "Ada Reyes" },
    });

    render(<ReceiptModal order={order} onNewOrder={onNewOrder} />);

    expect(screen.getByText("Sunbites POS — Receipt")).toBeInTheDocument();
    expect(screen.getByText("R-0001")).toBeInTheDocument();
    // Parsed as local time (no zone in "Y-m-d H:i:s") and formatted back in the
    // same local zone, so this is stable regardless of the host/CI timezone.
    expect(screen.getByText("Aug 15, 2026, 12:00 PM")).toBeInTheDocument();
    expect(screen.getByText("Ada Reyes")).toBeInTheDocument();
    expect(screen.getByText("Walk-in")).toBeInTheDocument();
    expect(screen.getByText("Chicken Adobo")).toBeInTheDocument();
    expect(screen.getByText("x2")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "New Order" }));
    expect(onNewOrder).toHaveBeenCalledTimes(1);

    expectRenderFixture("open");
  });

  it("shows the student's full name as Customer when a student is present", () => {
    const order = buildOrder({
      student: {
        id: 5,
        full_name: "Juan Dela Cruz",
        grade_level: "Grade 4",
        section: "Rizal",
        wallet_balance: 50,
        credit_balance: "0.00",
        points: 0,
      },
    });

    render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

    expect(screen.getByText("Juan Dela Cruz")).toBeInTheDocument();
    expect(screen.queryByText("Walk-in")).not.toBeInTheDocument();
  });

  it("shows a discount row with its reason when the order has a discount", () => {
    const order = buildOrder({
      subtotal: "220.00",
      discount_amount: "20.00",
      discount_reason: "Staff meal allowance",
      total: "200.00",
    });

    render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

    expect(
      screen.getByText("Discount (Staff meal allowance)"),
    ).toBeInTheDocument();
    expect(screen.getByText("−₱20.00")).toBeInTheDocument();
  });

  it("omits the discount row when there is no discount", () => {
    render(<ReceiptModal order={buildOrder()} onNewOrder={jest.fn()} />);

    expect(screen.queryByText(/^Discount/)).not.toBeInTheDocument();
  });

  describe("payment method branch", () => {
    it("shows Tendered and Change for a cash sale", () => {
      const order = buildOrder({
        payment_method: "cash",
        amount_tendered: "500.00",
        change_amount: "300.00",
      });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.getByText("Tendered")).toBeInTheDocument();
      expect(screen.getByText("₱500.00")).toBeInTheDocument();
      expect(screen.getByText("Change")).toBeInTheDocument();
      expect(screen.getByText("₱300.00")).toBeInTheDocument();
    });

    it("hides the whole Tendered/Change block for cash when amount_tendered is null, even though change_amount is also null", () => {
      const order = buildOrder({
        payment_method: "cash",
        amount_tendered: null,
        change_amount: null,
      });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.queryByText("Tendered")).not.toBeInTheDocument();
      expect(screen.queryByText("Change")).not.toBeInTheDocument();
    });

    it("shows the GCash reference number when present", () => {
      const order = buildOrder({
        payment_method: "gcash",
        payment_method_label: "GCash",
        reference_number: "GC-123456",
        amount_tendered: null,
        change_amount: null,
      });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.getByText("Reference No.")).toBeInTheDocument();
      expect(screen.getByText("GC-123456")).toBeInTheDocument();
    });

    it("hides the reference number row for GCash when none is present", () => {
      const order = buildOrder({
        payment_method: "gcash",
        payment_method_label: "GCash",
        reference_number: null,
        amount_tendered: null,
        change_amount: null,
      });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.queryByText("Reference No.")).not.toBeInTheDocument();
    });

    it("shows the student's wallet remaining for a wallet sale", () => {
      const order = buildOrder({
        payment_method: "wallet",
        payment_method_label: "Wallet",
        amount_tendered: null,
        change_amount: null,
        student: {
          id: 5,
          full_name: "Juan Dela Cruz",
          grade_level: "Grade 4",
          section: "Rizal",
          wallet_balance: 123.45,
          credit_balance: "0.00",
          points: 0,
        },
      });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.getByText("Wallet Remaining")).toBeInTheDocument();
      expect(screen.getByText("₱123.45")).toBeInTheDocument();
    });

    it("hides the wallet remaining row for a wallet sale when order.student is absent", () => {
      const order = buildOrder({
        payment_method: "wallet",
        payment_method_label: "Wallet",
        amount_tendered: null,
        change_amount: null,
      });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.queryByText("Wallet Remaining")).not.toBeInTheDocument();
    });

    it("shows the static subscription coverage note for a subscription sale", () => {
      const order = buildOrder({
        payment_method: "subscription",
        payment_method_label: "Subscription",
        amount_tendered: null,
        change_amount: null,
      });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(
        screen.getByText("Covered by monthly subscription"),
      ).toBeInTheDocument();
      expect(screen.queryByText("Tendered")).not.toBeInTheDocument();
      expect(screen.queryByText("Reference No.")).not.toBeInTheDocument();
      expect(screen.queryByText("Wallet Remaining")).not.toBeInTheDocument();
    });
  });

  describe("credit / points block", () => {
    it("shows Credit Used and the student's outstanding credit balance when is_credit is true", () => {
      const order = buildOrder({
        is_credit: true,
        credit_amount: "75.00",
        student: {
          id: 5,
          full_name: "Juan Dela Cruz",
          grade_level: "Grade 4",
          section: "Rizal",
          wallet_balance: 0,
          credit_balance: "150.00",
          points: 0,
        },
      });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.getByText("Credit Used")).toBeInTheDocument();
      expect(screen.getByText("₱75.00")).toBeInTheDocument();
      expect(screen.getByText("Outstanding Credit")).toBeInTheDocument();
      expect(screen.getByText("₱150.00")).toBeInTheDocument();
    });

    it("shows Credit Used without an Outstanding Credit row when order.student is absent", () => {
      const order = buildOrder({ is_credit: true, credit_amount: "75.00" });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.getByText("Credit Used")).toBeInTheDocument();
      expect(screen.queryByText("Outstanding Credit")).not.toBeInTheDocument();
    });

    it("shows Points Earned alone when points_earned > 0 and is_credit is false", () => {
      const order = buildOrder({ is_credit: false, points_earned: 12 });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.getByText("⭐ +12")).toBeInTheDocument();
      expect(screen.queryByText("Credit Used")).not.toBeInTheDocument();
    });

    it("shows both Credit Used and Points Earned when both apply", () => {
      const order = buildOrder({
        is_credit: true,
        credit_amount: "75.00",
        points_earned: 5,
      });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.getByText("Credit Used")).toBeInTheDocument();
      expect(screen.getByText("⭐ +5")).toBeInTheDocument();
    });

    it("renders neither row when is_credit is false and points_earned is 0", () => {
      const order = buildOrder({ is_credit: false, points_earned: 0 });

      render(<ReceiptModal order={order} onNewOrder={jest.fn()} />);

      expect(screen.queryByText("Credit Used")).not.toBeInTheDocument();
      expect(screen.queryByText(/Points Earned|⭐/)).not.toBeInTheDocument();
    });
  });

  it("calls window.print() when Print Receipt is clicked", async () => {
    const printSpy = jest.spyOn(window, "print").mockImplementation(() => {});
    const user = userEvent.setup();

    render(<ReceiptModal order={buildOrder()} onNewOrder={jest.fn()} />);
    await user.click(screen.getByRole("button", { name: "Print Receipt" }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });

  it("renders no visible close (X) button, since showCloseButton is false", () => {
    render(<ReceiptModal order={buildOrder()} onNewOrder={jest.fn()} />);

    expect(
      screen.queryByRole("button", { name: /close/i }),
    ).not.toBeInTheDocument();
  });

  it("calls onNewOrder, the same callback as the New Order button, when the dialog is dismissed with Escape", async () => {
    const onNewOrder = jest.fn();
    const user = userEvent.setup();

    render(<ReceiptModal order={buildOrder()} onNewOrder={onNewOrder} />);
    await screen.findByRole("dialog");

    await user.keyboard("{Escape}");

    await waitFor(() => expect(onNewOrder).toHaveBeenCalledTimes(1));
  });

  it("renders nothing when order is null", () => {
    render(<ReceiptModal order={null} onNewOrder={jest.fn()} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Sunbites POS — Receipt"),
    ).not.toBeInTheDocument();
  });
});
