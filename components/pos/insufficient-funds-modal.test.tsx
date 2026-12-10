import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import { InsufficientFundsModal } from "./insufficient-funds-modal";

import type { PosStudent } from "@/types/order";

const API = "http://localhost:8000";

/** Builds a PosStudent, shaped like the backend fixture: wallet_balance is a
 * number, credit_balance is a decimal string (H25). */
function buildStudent(overrides: Partial<PosStudent> = {}): PosStudent {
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
    wallet_balance: 50,
    subscription_daily_status: null,
    subscription_monthly_status: null,
    ...overrides,
  };
}

type ModalProps = React.ComponentProps<typeof InsufficientFundsModal>;

function renderModal(overrides: Partial<ModalProps> = {}): ModalProps {
  const props: ModalProps = {
    open: true,
    student: buildStudent(),
    orderTotal: 200,
    onReload: jest.fn(),
    onCredit: jest.fn(),
    onCancel: jest.fn(),
    ...overrides,
  };
  render(<InsufficientFundsModal {...props} />);
  return props;
}

/** Captures the JSON body the component actually posts to /pos/inline-reload. */
function captureReload() {
  const captured: { body: Record<string, unknown> | null } = { body: null };
  server.use(
    http.post(`${API}/pos/inline-reload`, async ({ request }) => {
      captured.body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ message: "Reloaded.", new_balance: 200 });
    }),
  );
  return captured;
}

afterEach(() => {
  // sonner's toast store is a module-level singleton outside React: without
  // this, a toast with the same message as an earlier test's can fail to
  // reappear in the new test's (separately mounted) Toaster.
  toast.dismiss();
});

describe("InsufficientFundsModal", () => {
  it("renders the wallet/order/shortfall breakdown", () => {
    renderModal({
      student: buildStudent({ wallet_balance: 50 }),
      orderTotal: 200,
    });

    expect(screen.getByText("Wallet Balance")).toBeInTheDocument();
    expect(screen.getByText("₱50.00")).toBeInTheDocument();
    expect(screen.getByText("Order Total")).toBeInTheDocument();
    expect(screen.getByText("₱200.00")).toBeInTheDocument();
    const shortfallRow = screen.getByText("Shortfall").closest("div");
    expect(shortfallRow).not.toBeNull();
    expect(within(shortfallRow!).getByText("₱150.00")).toBeInTheDocument();

    expectRenderFixture("open");
  });

  it("shows the Use Credit button and the credit-after figure when credit stays within the limit", async () => {
    const props = renderModal({
      student: buildStudent({ wallet_balance: 50, credit_balance: "0.00" }),
      orderTotal: 200,
    });
    const user = userEvent.setup();

    // shortfall = 150, creditAfter = 0 + 150 = 150 <= 300.
    expect(screen.getByText("Current Credit Owed")).toBeInTheDocument();
    expect(screen.getByText("₱150.00 / ₱300.00")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Use Credit & Continue" }),
    );

    expect(props.onCredit).toHaveBeenCalledTimes(1);
    expect(props.onReload).not.toHaveBeenCalled();
  });

  it("replaces the credit button with explanatory text when the credit limit would be exceeded", () => {
    renderModal({
      student: buildStudent({ wallet_balance: 50, credit_balance: "200.00" }),
      orderTotal: 200,
    });

    // shortfall = 150, creditAfter = 200 + 150 = 350 > 300.
    expect(
      screen.queryByRole("button", { name: "Use Credit & Continue" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Credit limit of ₱300 would be exceeded. Please reload the wallet instead.",
      ),
    ).toBeInTheDocument();
  });

  it("defaults the reload method to Cash and posts no reference_number", async () => {
    const captured = captureReload();
    const props = renderModal({
      student: buildStudent({ wallet_balance: 50 }),
      orderTotal: 200,
    });
    const user = userEvent.setup();

    expect(screen.getByRole("radio", { name: "Cash" })).toBeChecked();
    expect(
      screen.queryByPlaceholderText("GCash Reference No. (optional)"),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Reload ₱150.00 & Continue" }),
    );

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(captured.body).toEqual({
      student_id: 5,
      amount: 150,
      payment_method: "cash",
    });

    expect(
      await screen.findByText("Wallet reloaded by ₱150.00."),
    ).toBeInTheDocument();
    expect(props.onReload).toHaveBeenCalledTimes(1);
  });

  it("posts the reference number only when GCash is selected", async () => {
    const captured = captureReload();
    renderModal({
      student: buildStudent({ wallet_balance: 50 }),
      orderTotal: 200,
    });
    const user = userEvent.setup();

    await user.click(screen.getByRole("radio", { name: "GCash" }));
    await user.type(
      screen.getByPlaceholderText("GCash Reference No. (optional)"),
      "GC-123",
    );
    await user.click(
      screen.getByRole("button", { name: "Reload ₱150.00 & Continue" }),
    );

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(captured.body).toEqual({
      student_id: 5,
      amount: 150,
      payment_method: "gcash",
      reference_number: "GC-123",
    });
  });

  it("never sends a reference number for a Cash reload, even if one was typed while GCash was selected", async () => {
    const captured = captureReload();
    renderModal({
      student: buildStudent({ wallet_balance: 50 }),
      orderTotal: 200,
    });
    const user = userEvent.setup();

    await user.click(screen.getByRole("radio", { name: "GCash" }));
    await user.type(
      screen.getByPlaceholderText("GCash Reference No. (optional)"),
      "GC-999",
    );
    await user.click(screen.getByRole("radio", { name: "Cash" }));
    await user.click(
      screen.getByRole("button", { name: "Reload ₱150.00 & Continue" }),
    );

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(captured.body).toEqual({
      student_id: 5,
      amount: 150,
      payment_method: "cash",
    });
    expect(captured.body).not.toHaveProperty("reference_number");
  });

  it("shows an error toast and does not call onReload when the reload request fails", async () => {
    server.use(
      http.post(`${API}/pos/inline-reload`, () =>
        HttpResponse.json(
          { message: "Reload amount exceeds the daily limit." },
          { status: 422 },
        ),
      ),
    );
    const props = renderModal({
      student: buildStudent({ wallet_balance: 50 }),
      orderTotal: 200,
    });
    const user = userEvent.setup();

    await user.click(
      screen.getByRole("button", { name: "Reload ₱150.00 & Continue" }),
    );

    expect(
      await screen.findByText("Reload amount exceeds the daily limit."),
    ).toBeInTheDocument();
    expect(props.onReload).not.toHaveBeenCalled();
  });

  it("calls onCancel, without making a request, when Cancel is clicked", async () => {
    const captured = captureReload();
    const props = renderModal();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(props.onCancel).toHaveBeenCalledTimes(1);
    expect(captured.body).toBeNull();
  });
});
