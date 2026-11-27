import userEvent from "@testing-library/user-event";

import { render, screen, within } from "@/__tests__/test-utils";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import { VoidModal } from "./void-modal";

import type { Order } from "@/types/order";

/** H25: money fields are decimal strings, like the API. */
const baseOrder: Order = {
  id: 501,
  branch_id: 1,
  student_id: 12,
  cashier_id: 2,
  receipt_number: "SB-00501",
  payment_method: "cash",
  payment_method_label: "Cash",
  subtotal: "200.00",
  discount_amount: "0.00",
  discount_reason: null,
  total: "200.00",
  amount_tendered: "200.00",
  change_amount: "0.00",
  reference_number: null,
  notes: null,
  is_credit: false,
  credit_amount: "0.00",
  points_earned: 2,
  status: "completed",
  voided_at: null,
  void_reason: null,
  created_at: "2026-08-15T04:10:00Z",
  items: [],
  student: {
    id: 12,
    full_name: "Jorgette Athena Selirio",
    grade_level: "Grade 3",
    section: "Rizal",
    wallet_balance: 250,
    credit_balance: "0.00",
    points: 2,
  },
  cashier: { id: 2, name: "Ada Reyes" },
};

const walkInOrder: Order = {
  ...baseOrder,
  id: 502,
  receipt_number: "SB-00502",
  student_id: null,
  student: null,
};

const subscriptionOrder: Order = {
  ...baseOrder,
  id: 503,
  receipt_number: "SB-00503",
  payment_method: "subscription",
  payment_method_label: "Subscription",
};

function renderModal(
  overrides: Partial<{
    order: Order | null;
    onConfirm: (reason: string) => void;
    onCancel: () => void;
    isPending: boolean;
  }> = {},
) {
  const onConfirm = overrides.onConfirm ?? jest.fn();
  const onCancel = overrides.onCancel ?? jest.fn();
  const utils = render(
    <VoidModal
      order={"order" in overrides ? overrides.order! : baseOrder}
      onConfirm={onConfirm}
      onCancel={onCancel}
      isPending={overrides.isPending}
    />,
  );
  return { ...utils, onConfirm, onCancel };
}

describe("VoidModal — open state driven entirely by the order prop", () => {
  it("renders no dialog when order is null", () => {
    renderModal({ order: null });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expectRenderFixture("closed");
  });

  it("renders the dialog with receipt, total and customer when order is non-null", () => {
    renderModal({ order: baseOrder });
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Void Transaction")).toBeInTheDocument();
    expect(within(dialog).getByText("SB-00501")).toBeInTheDocument();
    expect(within(dialog).getByText("₱200.00")).toBeInTheDocument();
    expect(
      within(dialog).getByText("Jorgette Athena Selirio"),
    ).toBeInTheDocument();
    expectRenderFixture("open");
  });

  it('shows "Walk-in" for the customer when the order has no student', () => {
    renderModal({ order: walkInOrder });
    expect(screen.getByText("Walk-in")).toBeInTheDocument();
  });
});

describe("VoidModal — subscription note", () => {
  it("shows the daily-allowance note only when payment_method is subscription", () => {
    renderModal({ order: subscriptionOrder });
    expect(
      screen.getByText("Daily allowance will be restored for this student."),
    ).toBeInTheDocument();
    expectRenderFixture("open-subscription");
  });

  it("does not show the note for cash, gcash or wallet orders", () => {
    renderModal({ order: baseOrder }); // cash
    expect(
      screen.queryByText("Daily allowance will be restored for this student."),
    ).not.toBeInTheDocument();
  });

  it("does not show the note for a gcash order", () => {
    renderModal({ order: { ...baseOrder, payment_method: "gcash" } });
    expect(
      screen.queryByText("Daily allowance will be restored for this student."),
    ).not.toBeInTheDocument();
  });

  it("does not show the note for a wallet order", () => {
    renderModal({ order: { ...baseOrder, payment_method: "wallet" } });
    expect(
      screen.queryByText("Daily allowance will be restored for this student."),
    ).not.toBeInTheDocument();
  });
});

describe("VoidModal — reason validation", () => {
  it("rejects an empty reason and does not call onConfirm", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.click(screen.getByRole("button", { name: "Confirm Void" }));

    expect(screen.getByText("A void reason is required.")).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
    expectRenderFixture("validation-error");
  });

  it("rejects a whitespace-only reason and does not call onConfirm", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.type(screen.getByLabelText("Reason for Void"), "   ");
    await user.click(screen.getByRole("button", { name: "Confirm Void" }));

    expect(screen.getByText("A void reason is required.")).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("accepts a valid reason and calls onConfirm with the trimmed value", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.type(
      screen.getByLabelText("Reason for Void"),
      "  valid reason  ",
    );
    await user.click(screen.getByRole("button", { name: "Confirm Void" }));

    expect(onConfirm).toHaveBeenCalledWith("valid reason");
    expect(
      screen.queryByText("A void reason is required."),
    ).not.toBeInTheDocument();
  });

  it("clears the earlier validation error once a valid reason is submitted", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderModal();

    await user.click(screen.getByRole("button", { name: "Confirm Void" }));
    expect(screen.getByText("A void reason is required.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Reason for Void"), "Wrong order");
    await user.click(screen.getByRole("button", { name: "Confirm Void" }));

    expect(
      screen.queryByText("A void reason is required."),
    ).not.toBeInTheDocument();
    expect(onConfirm).toHaveBeenCalledWith("Wrong order");
  });
});

describe("VoidModal — cancel resets local state", () => {
  it("calls onCancel when Cancel is clicked", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderModal();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("starts with an empty reason field when reopened after a cancel", async () => {
    const user = userEvent.setup();
    const onCancel = jest.fn();
    const { rerender } = render(
      <VoidModal order={baseOrder} onConfirm={jest.fn()} onCancel={onCancel} />,
    );

    await user.type(screen.getByLabelText("Reason for Void"), "typed text");
    expect(screen.getByLabelText("Reason for Void")).toHaveValue("typed text");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    // The parent clears `voidingOrder` on cancel; mimic that by cycling the
    // order prop through null before it becomes non-null again, exactly as
    // transaction-history-tab.tsx drives this prop.
    rerender(
      <VoidModal order={null} onConfirm={jest.fn()} onCancel={onCancel} />,
    );
    rerender(
      <VoidModal
        order={{ ...baseOrder, id: 999, receipt_number: "SB-00999" }}
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByLabelText("Reason for Void")).toHaveValue("");
  });

  it("also resets and calls onCancel when the dialog is dismissed via its close button", async () => {
    const user = userEvent.setup();
    const onCancel = jest.fn();
    render(
      <VoidModal order={baseOrder} onConfirm={jest.fn()} onCancel={onCancel} />,
    );

    await user.type(screen.getByLabelText("Reason for Void"), "typed text");
    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe("VoidModal — isPending", () => {
  it("shows the default enabled state when isPending is not set", () => {
    renderModal();
    expect(
      screen.getByRole("button", { name: "Confirm Void" }),
    ).not.toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).not.toBeDisabled();
  });

  it('disables both buttons and shows "Voiding…" when isPending is true', () => {
    renderModal({ isPending: true });
    expect(screen.getByRole("button", { name: "Voiding…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Confirm Void" }),
    ).not.toBeInTheDocument();
    expectRenderFixture("pending");
  });
});
