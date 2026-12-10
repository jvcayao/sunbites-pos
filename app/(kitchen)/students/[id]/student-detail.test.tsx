import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { server } from "@/__tests__/mocks/server";
import {
  studentFixture,
  nonSubStudentFixture,
} from "@/__tests__/mocks/handlers";
import { fetchAuthorizedImageUrl } from "@/lib/api/photos";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { DO_NOT_FAKE } from "@/__tests__/clock";
import { useAuthStore, type AuthState } from "@/lib/store/auth";
import { StudentDetailScreen } from "./_components/student-detail-screen";
import StudentDetailLoading from "./loading";

import type {
  MonthlyPayment,
  EnrollmentStatus,
  Student,
} from "@/types/student";
import type { StudentContact } from "@/types/contact";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/api/v1";

/** The student mutation endpoints (PUT/PATCH/POST on a single student) return
 *  `new StudentResource($student->fresh())` with no eager-loading, so unlike
 *  the GET detail endpoint, they never include contacts, monthly_payments or
 *  wallet_balance. */
function asMutationResponse(
  student: Student,
): Omit<Student, "contacts" | "monthly_payments" | "wallet_balance"> {
  const clone: Partial<Student> = { ...student };
  delete clone.contacts;
  delete clone.monthly_payments;
  delete clone.wallet_balance;
  return clone as Omit<
    Student,
    "contacts" | "monthly_payments" | "wallet_balance"
  >;
}

const mockPush = jest.fn();
const mockUseParams = jest.fn(() => ({ id: "1" }));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  usePathname: () => "/students/1",
  useParams: () => mockUseParams(),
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

jest.mock("@/lib/api/photos", () => ({
  fetchAuthorizedImageUrl: jest.fn(),
}));

const mockUseAuthStore = jest.mocked(useAuthStore);
const mockFetchAuthorizedImageUrl = jest.mocked(fetchAuthorizedImageUrl);

const adminUser = {
  id: 1,
  first_name: "Admin",
  last_name: "User",
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};

function seedRoles(roles: string[]) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: { ...adminUser, roles },
      activeBranch: { id: 1, name: "Main Branch", slug: "main-branch" },
      token: "test-token",
    } as AuthState),
  );
}

/** H21: Base UI moves focus into a dialog a moment after mount; typing before that drops keystrokes. */
const focusSettled = () =>
  waitFor(() => expect(document.activeElement).not.toBe(document.body));

beforeEach(() => {
  mockPush.mockClear();
  mockUseParams.mockReturnValue({ id: "1" });
  seedRoles(["admin"]);
  mockFetchAuthorizedImageUrl.mockReset();
});

afterEach(() => {
  // sonner's toast store is a module-level singleton outside React: without
  // this, a toast with the same message as an earlier test's can fail to
  // reappear in the new test's (separately mounted) Toaster.
  toast.dismiss();
});

describe("StudentDetailPage", () => {
  it("renders student name in header", async () => {
    render(<StudentDetailScreen rawId="1" />);
    expect((await screen.findAllByText("Maria Santos")).length).toBeGreaterThan(
      0,
    );
  });

  it("shows tabs: Profile, Wallet, Order History, Payment, Logs", async () => {
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    expect(screen.getByRole("tab", { name: /profile/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /wallet/i })).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: /order history/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /payment/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /logs/i })).toBeInTheDocument();
  });

  it("shows QR code ID in profile tab", async () => {
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    expect(screen.getAllByText(/SB-K8mP3xNzQr4w/i).length).toBeGreaterThan(0);
  });

  it("shows wallet balance", async () => {
    render(<StudentDetailScreen rawId="1" />);
    const balances = await screen.findAllByText(/₱450/i);
    expect(balances.length).toBeGreaterThan(0);
  });

  it("shows payment months when switching to Payment tab", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const paymentTab = screen.getByRole("tab", { name: /payment/i });
    await user.click(paymentTab);

    expect(await screen.findByText(/june/i)).toBeInTheDocument();
  });

  it("shows order history placeholder", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const orderTab = screen.getByRole("tab", { name: /order history/i });
    await user.click(orderTab);

    expect(await screen.findByText(/no orders yet/i)).toBeInTheDocument();
  });

  it("shows a Back to Students button", async () => {
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    expect(
      screen.getByRole("button", { name: /students/i }),
    ).toBeInTheDocument();
  });

  it("shows student grade level", async () => {
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    expect(screen.getAllByText(/grade 3/i).length).toBeGreaterThan(0);
  });

  it("shows enrolled status badge", async () => {
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    expect(screen.getAllByText(/enrolled/i).length).toBeGreaterThan(0);
  });

  it("shows wallet tab with balance and top-up button", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const walletTab = screen.getByRole("tab", { name: /wallet/i });
    await user.click(walletTab);

    const balances = await screen.findAllByText(/₱450/i);
    expect(balances.length).toBeGreaterThan(0);
    const topUpButtons = screen.getAllByRole("button", { name: /\+ top up/i });
    expect(topUpButtons.length).toBeGreaterThan(0);
  });

  it("shows empty logs message when no activity logs", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const logsTab = screen.getByRole("tab", { name: /logs/i });
    await user.click(logsTab);

    expect(
      await screen.findByText(/no activity logs yet/i),
    ).toBeInTheDocument();
  });

  it("renders red header on the print card for a subscription student", async () => {
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos"); // wait for data

    const card = document.querySelector("[data-qr-card]") as HTMLElement;
    expect(card).not.toBeNull();
    const header = card.firstElementChild as HTMLElement;
    expect(header.style.backgroundColor).toBe("rgb(229, 50, 42)");
  });
});

describe("students/[id]/loading.tsx", () => {
  it("renders the skeleton without throwing", () => {
    const { container } = render(<StudentDetailLoading />);
    expect(container.querySelectorAll(".animate-pulse").length).toBe(2);
  });
});

describe("StudentDetailPage states", () => {
  it("shows the page skeleton while the student is loading", async () => {
    let resolveStudent!: () => void;
    const deferred = new Promise<void>((resolve) => {
      resolveStudent = resolve;
    });
    server.use(
      http.get(`${API}/students/:id`, async () => {
        await deferred;
        return HttpResponse.json({
          student: studentFixture,
          activity_logs: [],
        });
      }),
    );

    render(<StudentDetailScreen rawId="1" />);

    expect(document.querySelectorAll(".animate-pulse").length).toBe(2);
    expectRenderFixture("loading");

    resolveStudent();
    await screen.findAllByText("Maria Santos");
  });

  it("shows 'Invalid student ID.' for a non-numeric route param", () => {
    mockUseParams.mockReturnValue({ id: "abc" });
    render(<StudentDetailScreen rawId="abc" />);

    expect(screen.getByText("Invalid student ID.")).toBeInTheDocument();
    expectRenderFixture("invalid-id");
  });

  it("shows 'Invalid student ID.' for a negative route param", () => {
    mockUseParams.mockReturnValue({ id: "-5" });
    render(<StudentDetailScreen rawId="-5" />);

    expect(screen.getByText("Invalid student ID.")).toBeInTheDocument();
  });

  it("shows the failed-to-load error and a working Back to Students button", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({ message: "Server error." }, { status: 500 }),
      ),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);

    expect(
      await screen.findByText("Failed to load student. Please try again."),
    ).toBeInTheDocument();
    expectRenderFixture("failed");

    await user.click(screen.getByRole("button", { name: /back to students/i }));
    expect(mockPush).toHaveBeenCalledWith("/students");
  });
});

describe("Profile tab — edit", () => {
  it("prefills the edit form and PUTs the changed fields", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.put(`${API}/students/:id`, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(asMutationResponse(studentFixture));
      }),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: /edit profile/i }));
    const firstNameInput = await screen.findByLabelText("First Name");
    expectRenderFixture("profile-edit-open");

    expect(firstNameInput).toHaveValue("Maria");
    await user.clear(firstNameInput);
    await user.type(firstNameInput, "Mariana");

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toMatchObject({
      first_name: "Mariana",
      last_name: "Santos",
      grade_level: "Grade 3",
      birthday: "2015-03-14",
    });

    // Exits edit mode back to the read-only view on success.
    expect(
      await screen.findByRole("button", { name: /edit profile/i }),
    ).toBeInTheDocument();
  });

  it("shows field errors from a 422 and stays in edit mode", async () => {
    server.use(
      http.put(`${API}/students/:id`, () =>
        HttpResponse.json(
          {
            message: "Validation failed.",
            errors: { first_name: ["The first name field is required."] },
          },
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: /edit profile/i }));
    await screen.findByLabelText("First Name");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(
      await screen.findByText("The first name field is required."),
    ).toBeInTheDocument();
    // Still in edit mode.
    expect(screen.getByLabelText("First Name")).toBeInTheDocument();
  });

  it("cancels edit mode without submitting", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: /edit profile/i }));
    await screen.findByLabelText("First Name");
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));

    expect(
      await screen.findByRole("button", { name: /edit profile/i }),
    ).toBeInTheDocument();
  });
});

describe("Student actions menu — role gates", () => {
  async function openMenu(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Student actions" }));
    return screen.findByRole("menu");
  }

  it("admin sees status change, top-up, print, and remove", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const menu = await openMenu(user);
    expectRenderFixture("actions-menu-admin");
    expect(
      within(menu).getByRole("menuitem", { name: /change enrollment status/i }),
    ).toBeInTheDocument();
    expect(
      within(menu).getByRole("menuitem", { name: /top up wallet/i }),
    ).toBeInTheDocument();
    expect(
      within(menu).getByRole("menuitem", { name: /print qr code/i }),
    ).toBeInTheDocument();
    expect(
      within(menu).getByRole("menuitem", { name: /remove student/i }),
    ).toBeInTheDocument();
    // Default fixture has credit_balance "0.00", so Waive Credit never shows.
    expect(
      within(menu).queryByRole("menuitem", { name: /waive credit/i }),
    ).not.toBeInTheDocument();
  });

  it("admin sees Waive Credit when the student owes credit", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: { ...studentFixture, credit_balance: "135.00" },
          activity_logs: [],
        }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const menu = await openMenu(user);
    expect(
      within(menu).getByRole("menuitem", { name: /waive credit/i }),
    ).toBeInTheDocument();
  });

  it("manager sees status change and top-up, but not remove or waive credit", async () => {
    seedRoles(["manager"]);
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: { ...studentFixture, credit_balance: "135.00" },
          activity_logs: [],
        }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const menu = await openMenu(user);
    expect(
      within(menu).getByRole("menuitem", { name: /change enrollment status/i }),
    ).toBeInTheDocument();
    expect(
      within(menu).queryByRole("menuitem", { name: /remove student/i }),
    ).not.toBeInTheDocument();
    expect(
      within(menu).queryByRole("menuitem", { name: /waive credit/i }),
    ).not.toBeInTheDocument();
  });

  it("supervisor and cashier see only Top Up Wallet and Print QR Code", async () => {
    for (const role of ["supervisor", "cashier"]) {
      seedRoles([role]);
      const user = userEvent.setup();
      const { unmount } = render(<StudentDetailScreen rawId="1" />);
      await screen.findAllByText("Maria Santos");

      const menu = await openMenu(user);
      expect(
        within(menu).queryByRole("menuitem", {
          name: /change enrollment status/i,
        }),
      ).not.toBeInTheDocument();
      expect(
        within(menu).getByRole("menuitem", { name: /top up wallet/i }),
      ).toBeInTheDocument();
      unmount();
    }
  });

  it("Print QR Code calls window.print()", async () => {
    const printSpy = jest.spyOn(window, "print").mockImplementation(() => {});
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const menu = await openMenu(user);
    await user.click(
      within(menu).getByRole("menuitem", { name: /print qr code/i }),
    );
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });
});

describe("Change Enrollment Status dialog", () => {
  async function openStatusDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Student actions" }));
    const menu = await screen.findByRole("menu");
    await user.click(
      within(menu).getByRole("menuitem", { name: /change enrollment status/i }),
    );
    return screen.findByRole("dialog");
  }

  it("opens with the current status selected and no reason field for 'enrolled'", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const dialog = await openStatusDialog(user);
    expectRenderFixture("status-dialog-open");
    expect(within(dialog).queryByLabelText(/reason/i)).not.toBeInTheDocument();
  });

  it("marks the selected status option with aria-pressed, matching settle-credit-dialog's pattern (F-54)", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const dialog = await openStatusDialog(user);

    expect(
      within(dialog).getByRole("button", { name: "Enrolled" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(dialog).getByRole("button", { name: "Banned" }),
    ).toHaveAttribute("aria-pressed", "false");

    await user.click(within(dialog).getByRole("button", { name: "Banned" }));
    expect(
      within(dialog).getByRole("button", { name: "Banned" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(dialog).getByRole("button", { name: "Enrolled" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("shows a reason field labelled optional for 'banned', and PATCHes it when filled", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.patch(`${API}/students/:id/status`, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          ...asMutationResponse(studentFixture),
          enrollment_status: "banned",
        });
      }),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const dialog = await openStatusDialog(user);
    await user.click(within(dialog).getByRole("button", { name: "Banned" }));

    const reasonInput = within(dialog).getByLabelText("Reason (optional)");
    await user.type(reasonInput, "Repeated policy violations.");
    expectRenderFixture("status-dialog-banned-reason");

    await user.click(
      within(dialog).getByRole("button", { name: /save status/i }),
    );

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toEqual({
      enrollment_status: "banned",
      reason: "Repeated policy violations.",
    });
  });

  it("the reason field is not actually required: submitting 'unenrolled' with it blank sends reason: undefined", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.patch(`${API}/students/:id/status`, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          ...asMutationResponse(studentFixture),
          enrollment_status: "unenrolled",
        });
      }),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const dialog = await openStatusDialog(user);
    await user.click(
      within(dialog).getByRole("button", { name: "Unenrolled" }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: /save status/i }),
    );

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toEqual({ enrollment_status: "unenrolled" });
  });

  it("cancel closes the dialog without a request", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const dialog = await openStatusDialog(user);
    await user.click(within(dialog).getByRole("button", { name: /cancel/i }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("resets the selection and reason after a successful save, instead of carrying them into the next open (F-52)", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: { ...studentFixture, enrollment_status: "banned" },
          activity_logs: [],
        }),
      ),
      http.patch(`${API}/students/:id/status`, () =>
        HttpResponse.json({
          ...asMutationResponse(studentFixture),
          enrollment_status: "banned",
        }),
      ),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    let dialog = await openStatusDialog(user);
    await user.click(within(dialog).getByRole("button", { name: "Banned" }));
    await user.type(
      within(dialog).getByLabelText("Reason (optional)"),
      "Repeated policy violations.",
    );
    await user.click(
      within(dialog).getByRole("button", { name: /save status/i }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );

    dialog = await openStatusDialog(user);
    expect(within(dialog).getByLabelText("Reason (optional)")).toHaveValue("");
  });

  it("shows an error toast when the status change fails (F-18)", async () => {
    server.use(
      http.patch(`${API}/students/:id/status`, () =>
        HttpResponse.json(
          { message: "Cannot change this status." },
          {
            status: 422,
          },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const dialog = await openStatusDialog(user);
    await user.click(
      within(dialog).getByRole("button", { name: /save status/i }),
    );

    expect(
      await screen.findByText("Cannot change this status."),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("EnrollmentStatus badge — every backend enum value", () => {
  it.each<[EnrollmentStatus, string]>([
    ["enrolled", "Enrolled"],
    ["paused", "Paused"],
    ["unenrolled", "Unenrolled"],
    ["banned", "Banned"],
    ["graduated", "Graduated"],
  ])("renders the %s badge as %s", async (status, label) => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: { ...studentFixture, enrollment_status: status },
          activity_logs: [],
        }),
      ),
    );
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    expect(screen.getAllByText(label).length).toBeGreaterThan(0);
  });

  it("shows a neutral badge instead of crashing for a status the frontend doesn't recognize (F-56)", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: {
            ...studentFixture,
            enrollment_status: "archived" as unknown as EnrollmentStatus,
          },
          activity_logs: [],
        }),
      ),
    );
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    expect(screen.getAllByText("Unknown").length).toBeGreaterThan(0);
  });
});

describe("Change Student Type dialog", () => {
  it("shows the Change link to admin, manager and supervisor but not cashier", async () => {
    for (const [role, visible] of [
      ["admin", true],
      ["manager", true],
      ["supervisor", true],
      ["cashier", false],
    ] as const) {
      seedRoles([role]);
      const { unmount } = render(<StudentDetailScreen rawId="1" />);
      await screen.findAllByText("Maria Santos");

      const link = screen.queryByRole("button", {
        name: "Change student type",
      });
      if (visible) {
        expect(link).toBeInTheDocument();
      } else {
        expect(link).not.toBeInTheDocument();
      }
      unmount();
    }
  });

  it("subscription student: shows the downgrade preview and confirms the switch", async () => {
    server.use(
      http.get(`${API}/students/:id/subscription-downgrade-preview`, () =>
        HttpResponse.json({
          paid_months_retained: [
            {
              id: 1,
              school_month: "june",
              year: 2025,
              amount: 2970,
              label: "June 2025",
            },
          ],
          paid_voidable_months: [],
          unpaid_months_to_delete: ["July 2025"],
          unpaid_months_to_delete_count: 1,
          wallet_balance: 450,
        }),
      ),
      http.post(`${API}/students/:id/downgrade-subscription`, () =>
        HttpResponse.json({
          ...asMutationResponse(studentFixture),
          student_type: "non_subscription",
        }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(
      screen.getByRole("button", { name: "Change student type" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/switch to non-subscription/i),
    ).toBeInTheDocument();

    await within(dialog).findByText(/kept as history/i);
    expectRenderFixture("downgrade-dialog-open");

    await user.click(
      within(dialog).getByRole("button", { name: /confirm switch/i }),
    );

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      await screen.findByText("Student switched to non-subscription."),
    ).toBeInTheDocument();
  });

  it("non-subscription student: shows the upgrade confirmation and submits it", async () => {
    mockUseParams.mockReturnValue({ id: "2" });
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({ student: nonSubStudentFixture, activity_logs: [] }),
      ),
      http.patch(`${API}/students/:id/type`, () =>
        HttpResponse.json({
          ...asMutationResponse(nonSubStudentFixture),
          student_type: "subscription",
        }),
      ),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="2" />);
    await screen.findAllByText("Carlo Mendoza");

    await user.click(
      screen.getByRole("button", { name: "Change student type" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/switch from wallet/i)).toBeInTheDocument();
    expectRenderFixture("upgrade-dialog-open");

    await user.click(
      within(dialog).getByRole("button", { name: /^confirm$/i }),
    );

    expect(
      await screen.findByText("Student type updated successfully."),
    ).toBeInTheDocument();
  });
});

describe("Remove Student dialog", () => {
  it("shows Remove Student only to admin", async () => {
    for (const [role, visible] of [
      ["admin", true],
      ["manager", false],
      ["supervisor", false],
      ["cashier", false],
    ] as const) {
      seedRoles([role]);
      const user = userEvent.setup();
      const { unmount } = render(<StudentDetailScreen rawId="1" />);
      await screen.findAllByText("Maria Santos");

      await user.click(screen.getByRole("button", { name: "Student actions" }));
      const menu = await screen.findByRole("menu");
      const item = within(menu).queryByRole("menuitem", {
        name: /remove student/i,
      });
      if (visible) {
        expect(item).toBeInTheDocument();
      } else {
        expect(item).not.toBeInTheDocument();
      }
      unmount();
    }
  });

  it("confirms, deletes, and navigates back to the students list", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: "Student actions" }));
    const menu = await screen.findByRole("menu");
    await user.click(
      within(menu).getByRole("menuitem", { name: /remove student/i }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("Remove Maria Santos?"),
    ).toBeInTheDocument();
    expectRenderFixture("delete-dialog-open");

    await user.click(
      within(dialog).getByRole("button", { name: /remove student/i }),
    );

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/students"));
  });
});

describe("Contacts tab", () => {
  async function openContactsTab(user: ReturnType<typeof userEvent.setup>) {
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    await user.click(screen.getByRole("tab", { name: /contacts/i }));
  }

  const oneContact: StudentContact = {
    id: 1,
    student_id: 1,
    full_name: "Ana Santos",
    relationship: "Mother",
    phone: "09171234567",
    address: "123 Rizal St",
    email: "ana@example.com",
    is_primary: true,
    portal_status: "activated",
  };

  /** The create/update contact endpoints return the contact resource with no
   *  portal_status (that's only ever included on the contacts list). */
  function asContactMutationResponse(contact: StudentContact) {
    const clone: Partial<StudentContact> = { ...contact };
    delete clone.portal_status;
    return clone;
  }

  it("shows 'No contacts yet.' when the student has none", async () => {
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({ data: [] }),
      ),
    );
    const user = userEvent.setup();
    await openContactsTab(user);

    expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
    expectRenderFixture("contacts-empty");
  });

  it("shows a contact with its portal status badge", async () => {
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({ data: [oneContact] }),
      ),
    );
    const user = userEvent.setup();
    await openContactsTab(user);

    await screen.findByText("Ana Santos");
    expect(screen.getByText("Portal: Active")).toBeInTheDocument();
    expect(screen.getByText("Primary")).toBeInTheDocument();
    expectRenderFixture("contacts-loaded");
  });

  it.each<[StudentContact["portal_status"], string]>([
    ["activated", "Portal: Active"],
    ["pending_activation", "Portal: Pending"],
    ["no_email", "No Portal"],
  ])("renders the %s portal-status badge as %s", async (status, label) => {
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({
          data: [{ ...oneContact, portal_status: status }],
        }),
      ),
    );
    const user = userEvent.setup();
    await openContactsTab(user);

    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it("adds a contact: validates required fields, then POSTs on valid submit", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({ data: [] }),
      ),
      http.post(`${API}/students/:id/contacts`, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          { ...asContactMutationResponse(oneContact), id: 2 },
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    await openContactsTab(user);
    await screen.findByText("No contacts yet.");

    await user.click(screen.getByRole("button", { name: /add contact/i }));
    const dialog = await screen.findByRole("dialog");
    await focusSettled();
    expectRenderFixture("contact-add-dialog-open");

    // Submitting blank fails client-side validation with no request sent.
    await user.click(
      within(dialog).getByRole("button", { name: /save contact/i }),
    );
    expect(
      await within(dialog).findByText("Full name is required"),
    ).toBeInTheDocument();
    expect(capturedBody).toBeNull();

    await user.type(within(dialog).getByLabelText(/full name/i), "Jose Reyes");
    await user.click(within(dialog).getByLabelText(/relationship/i));
    await user.click(await screen.findByRole("option", { name: "Father" }));
    await user.type(within(dialog).getByLabelText(/^phone/i), "09171234567");
    await user.type(within(dialog).getByLabelText(/address/i), "456 Mabini St");

    await user.click(
      within(dialog).getByRole("button", { name: /save contact/i }),
    );

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toMatchObject({
      full_name: "Jose Reyes",
      relationship: "Father",
      phone: "09171234567",
      address: "456 Mabini St",
    });
    expect(await screen.findByText("Contact added.")).toBeInTheDocument();
  });

  it("rejects an invalid PH phone number client-side", async () => {
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({ data: [] }),
      ),
    );
    const user = userEvent.setup();
    await openContactsTab(user);
    await screen.findByText("No contacts yet.");

    await user.click(screen.getByRole("button", { name: /add contact/i }));
    const dialog = await screen.findByRole("dialog");
    await focusSettled();

    await user.type(within(dialog).getByLabelText(/full name/i), "Jose Reyes");
    await user.type(within(dialog).getByLabelText(/^phone/i), "12345");
    await user.click(
      within(dialog).getByRole("button", { name: /save contact/i }),
    );

    expect(
      await within(dialog).findByText(/enter a valid ph mobile number/i),
    ).toBeInTheDocument();
  });

  it("hides Add Contact once the student already has 3 contacts", async () => {
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({
          data: [
            oneContact,
            { ...oneContact, id: 2, full_name: "B", is_primary: false },
            { ...oneContact, id: 3, full_name: "C", is_primary: false },
          ],
        }),
      ),
    );
    const user = userEvent.setup();
    await openContactsTab(user);
    await screen.findByText("Ana Santos");

    expect(
      screen.queryByRole("button", { name: /add contact/i }),
    ).not.toBeInTheDocument();
  });

  it("edits a contact: prefills the form and PUTs the change", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({ data: [oneContact] }),
      ),
      http.put(
        `${API}/students/:id/contacts/:contactId`,
        async ({ request }) => {
          capturedBody = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json(asContactMutationResponse(oneContact));
        },
      ),
    );
    const user = userEvent.setup();
    await openContactsTab(user);
    await screen.findByText("Ana Santos");

    await user.click(screen.getByRole("button", { name: "Edit Ana Santos" }));
    const dialog = await screen.findByRole("dialog");
    await focusSettled();

    const fullNameInput = within(dialog).getByLabelText(/full name/i);
    expect(fullNameInput).toHaveValue("Ana Santos");
    await user.clear(fullNameInput);
    await user.type(fullNameInput, "Ana M. Santos");
    await user.click(
      within(dialog).getByRole("button", { name: /save contact/i }),
    );

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toMatchObject({ full_name: "Ana M. Santos" });
    expect(await screen.findByText("Contact updated.")).toBeInTheDocument();
  });

  it("deletes a contact after confirming", async () => {
    let deleteCalled = false;
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({ data: [oneContact] }),
      ),
      http.delete(`${API}/students/:id/contacts/:contactId`, () => {
        deleteCalled = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    await openContactsTab(user);
    await screen.findByText("Ana Santos");

    await user.click(screen.getByRole("button", { name: "Delete Ana Santos" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Remove Contact?")).toBeInTheDocument();
    expectRenderFixture("contact-delete-dialog-open");

    await user.click(
      within(dialog).getByRole("button", { name: /remove contact/i }),
    );

    await waitFor(() => expect(deleteCalled).toBe(true));
    expect(await screen.findByText("Contact removed.")).toBeInTheDocument();
  });

  it("resends the activation email for a pending contact", async () => {
    let resendCalled = false;
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({
          data: [{ ...oneContact, portal_status: "pending_activation" }],
        }),
      ),
      http.post(
        `${API}/students/:id/contacts/:contactId/resend-activation`,
        () => {
          resendCalled = true;
          return HttpResponse.json({ message: "Activation email sent." });
        },
      ),
    );
    const user = userEvent.setup();
    await openContactsTab(user);

    await user.click(
      await screen.findByRole("button", {
        name: "Resend activation email to Ana Santos",
      }),
    );

    await waitFor(() => expect(resendCalled).toBe(true));
    expect(
      await screen.findByText("Activation email resent."),
    ).toBeInTheDocument();
  });

  it("role gates: cashier sees contacts but no manage buttons; supervisor manages but cannot resend", async () => {
    server.use(
      http.get(`${API}/students/:id/contacts`, () =>
        HttpResponse.json({
          data: [{ ...oneContact, portal_status: "pending_activation" }],
        }),
      ),
    );

    seedRoles(["cashier"]);
    const user1 = userEvent.setup();
    const { unmount: unmount1 } = render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    await user1.click(screen.getByRole("tab", { name: /contacts/i }));
    await screen.findByText("Ana Santos");
    expect(
      screen.queryByRole("button", { name: /add contact/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit Ana Santos" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "Resend activation email to Ana Santos",
      }),
    ).not.toBeInTheDocument();
    unmount1();

    seedRoles(["supervisor"]);
    const user2 = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    await user2.click(screen.getByRole("tab", { name: /contacts/i }));
    await screen.findByText("Ana Santos");
    expect(
      screen.getByRole("button", { name: "Edit Ana Santos" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "Resend activation email to Ana Santos",
      }),
    ).not.toBeInTheDocument();
  });
});

describe("Top Up Wallet modal", () => {
  it("previews the new balance, validates the minimum, and tops up on submit", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.post(`${API}/students/:id/wallet/top-up`, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          message: "Wallet topped up successfully.",
          new_balance: 550,
        });
      }),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: /\+ top up/i }));
    const dialog = await screen.findByRole("dialog");
    await focusSettled();
    expectRenderFixture("top-up-dialog-open");

    await user.click(
      within(dialog).getByRole("button", { name: /top up wallet/i }),
    );
    expect(
      await within(dialog).findByText(/amount must be at least/i),
    ).toBeInTheDocument();
    expect(capturedBody).toBeNull();

    const amountInput = within(dialog).getByLabelText(/amount/i);
    await user.type(amountInput, "100");
    expect(
      within(dialog).getByText((text) => text.includes("₱550.00")),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: /top up wallet/i }),
    );

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toMatchObject({ amount: 100, payment_method: "cash" });
    expect(
      await within(dialog).findByText(/new balance: ₱550\.00/i),
    ).toBeInTheDocument();
  });

  it("shows a reference number field for GCash and Bank Transfer, not Cash", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: /\+ top up/i }));
    const dialog = await screen.findByRole("dialog");
    await focusSettled();

    expect(
      within(dialog).queryByLabelText(/reference number/i),
    ).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "GCash" }));
    expect(
      within(dialog).getByLabelText(/reference number/i),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cash" }));
    expect(
      within(dialog).queryByLabelText(/reference number/i),
    ).not.toBeInTheDocument();
  });

  it("marks the selected payment method with aria-pressed, matching settle-credit-dialog's pattern (F-54)", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: /\+ top up/i }));
    const dialog = await screen.findByRole("dialog");
    await focusSettled();

    expect(
      within(dialog).getByRole("button", { name: "Cash" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(dialog).getByRole("button", { name: "GCash" }),
    ).toHaveAttribute("aria-pressed", "false");

    await user.click(within(dialog).getByRole("button", { name: "GCash" }));
    expect(
      within(dialog).getByRole("button", { name: "GCash" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(dialog).getByRole("button", { name: "Cash" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("shows the credit-owed banner, and 'Settle Credit →' swaps to the settle dialog", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: { ...studentFixture, credit_balance: "135.00" },
          activity_logs: [],
        }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: /\+ top up/i }));
    const dialog = await screen.findByRole("dialog");
    await focusSettled();
    expect(
      within(dialog).getByText(/owes ₱135\.00 in credit/i),
    ).toBeInTheDocument();
    expectRenderFixture("top-up-credit-owed");

    await user.click(
      within(dialog).getByRole("button", { name: /settle credit/i }),
    );

    const settleDialog = await screen.findByRole("dialog");
    expect(
      within(settleDialog).getByRole("heading", { name: "Settle Credit" }),
    ).toBeInTheDocument();
  });

  it("resets the amount field after 'Settle Credit →' instead of carrying it into the next open (F-52)", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: { ...studentFixture, credit_balance: "135.00" },
          activity_logs: [],
        }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: /\+ top up/i }));
    let dialog = await screen.findByRole("dialog");
    await focusSettled();
    await user.type(within(dialog).getByLabelText(/amount/i), "100");

    await user.click(
      within(dialog).getByRole("button", { name: /settle credit/i }),
    );
    const settleDialog = await screen.findByRole("dialog");
    await user.click(
      within(settleDialog).getByRole("button", { name: /cancel/i }),
    );

    await user.click(screen.getByRole("button", { name: /\+ top up/i }));
    dialog = await screen.findByRole("dialog");
    await focusSettled();
    expect(within(dialog).getByLabelText(/amount/i)).toHaveValue(null);
  });

  it("the dropdown's Waive Credit item opens the waive-credit dialog", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: { ...studentFixture, credit_balance: "135.00" },
          activity_logs: [],
        }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(screen.getByRole("button", { name: "Student actions" }));
    const menu = await screen.findByRole("menu");
    await user.click(
      within(menu).getByRole("menuitem", { name: /waive credit/i }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("This writes off money owed."),
    ).toBeInTheDocument();
  });
});

describe("Payment tab", () => {
  async function openPaymentTab(user: ReturnType<typeof userEvent.setup>) {
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    await user.click(screen.getByRole("tab", { name: /payment/i }));
  }

  it("shows 'no monthly subscription fee' for a non-subscription student", async () => {
    mockUseParams.mockReturnValue({ id: "2" });
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({ student: nonSubStudentFixture, activity_logs: [] }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="2" />);
    await screen.findAllByText("Carlo Mendoza");
    await user.click(screen.getByRole("tab", { name: /payment/i }));

    expect(
      await screen.findByText("This student has no monthly subscription fee."),
    ).toBeInTheDocument();
    expectRenderFixture("payment-non-subscription");
  });

  it("shows 'No payment records found.' and lets an admin add a period", async () => {
    server.use(
      http.get(`${API}/students/:id/payments`, () => HttpResponse.json([])),
    );
    const user = userEvent.setup();
    await openPaymentTab(user);

    expect(
      await screen.findByText("No payment records found."),
    ).toBeInTheDocument();
    expectRenderFixture("payment-empty");
    expect(
      screen.getByRole("button", { name: /add subscription period/i }),
    ).toBeInTheDocument();
  });

  it("hides 'Add Subscription Period' from a cashier on the empty state", async () => {
    seedRoles(["cashier"]);
    server.use(
      http.get(`${API}/students/:id/payments`, () => HttpResponse.json([])),
    );
    const user = userEvent.setup();
    await openPaymentTab(user);

    await screen.findByText("No payment records found.");
    expect(
      screen.queryByRole("button", { name: /add subscription period/i }),
    ).not.toBeInTheDocument();
  });

  it("groups payments by year and shows Paid/Unpaid badges", async () => {
    const user = userEvent.setup();
    await openPaymentTab(user);

    expect(await screen.findByText("2025")).toBeInTheDocument();
    expect(screen.getByText("June 2025")).toBeInTheDocument();
    expect(screen.getByText("July 2025")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("Unpaid")).toBeInTheDocument();
    expectRenderFixture("payment-loaded");
  });

  it.each<[MonthlyPayment["status"], string]>([
    ["paid", "Paid"],
    ["unpaid", "Unpaid"],
    ["voided", "Voided"],
  ])("renders the %s payment status as %s", async (status, label) => {
    server.use(
      http.get(`${API}/students/:id/payments`, () =>
        HttpResponse.json([
          {
            id: 9,
            school_month: "june",
            school_month_label: "June",
            year: 2025,
            status,
            amount: "2970.00",
            recorded_at: status === "paid" ? "2025-06-15T08:00:00Z" : null,
            voided_at: status === "voided" ? "2025-06-20T08:00:00Z" : null,
            void_reason: status === "voided" ? "Refunded." : null,
          },
        ] satisfies MonthlyPayment[]),
      ),
    );
    const user = userEvent.setup();
    await openPaymentTab(user);

    expect(await screen.findByText(label)).toBeInTheDocument();
    if (status === "voided") {
      expect(screen.getByText(/· refunded\./i)).toBeInTheDocument();
    }
  });

  it("toggles a payment to Paid and refetches the list (admin/manager), hidden for supervisor/cashier", async () => {
    let toggleHits = 0;
    server.use(
      http.patch(`${API}/students/:studentId/payments/:paymentId`, () => {
        toggleHits += 1;
        return HttpResponse.json({
          id: 2,
          year: 2025,
          status: "paid",
          recorded_at: "2026-08-15 04:00:00",
        });
      }),
    );

    const user = userEvent.setup();
    const { unmount } = render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    await user.click(screen.getByRole("tab", { name: /payment/i }));
    await screen.findByText("July 2025");

    await user.click(screen.getByRole("button", { name: /mark as paid/i }));
    await waitFor(() => expect(toggleHits).toBe(1));
    unmount();

    for (const role of ["supervisor", "cashier"]) {
      seedRoles([role]);
      const u = userEvent.setup();
      const { unmount } = render(<StudentDetailScreen rawId="1" />);
      await screen.findAllByText("Maria Santos");
      await u.click(screen.getByRole("tab", { name: /payment/i }));
      await screen.findByText("July 2025");
      expect(
        screen.queryByRole("button", { name: /mark as paid/i }),
      ).not.toBeInTheDocument();
      unmount();
    }
  });

  it("edits the amount of an unpaid month", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.patch(
        `${API}/students/:studentId/payments/:paymentId/amount`,
        async ({ request }) => {
          capturedBody = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({
            id: 2,
            status: "unpaid",
            amount: "3200.00",
          });
        },
      ),
    );

    const user = userEvent.setup();
    await openPaymentTab(user);
    await screen.findByText("July 2025");

    await user.click(screen.getByRole("button", { name: /edit amount/i }));
    const dialog = await screen.findByRole("dialog");
    await focusSettled();
    expectRenderFixture("edit-amount-dialog-open");

    const amountInput = within(dialog).getByLabelText(/amount/i);
    await user.clear(amountInput);
    await user.type(amountInput, "3200");
    await user.click(
      within(dialog).getByRole("button", { name: /save amount/i }),
    );

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toEqual({ amount: 3200 });
    expect(await within(dialog).findByText("Saved")).toBeInTheDocument();
  });

  it("voids a paid, current-month payment with a required reason", async () => {
    jest.useFakeTimers({
      now: new Date("2026-08-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    try {
      let capturedBody: Record<string, unknown> | null = null;
      server.use(
        http.get(`${API}/students/:id/payments`, () =>
          HttpResponse.json([
            {
              id: 5,
              school_month: "august",
              school_month_label: "August",
              year: 2026,
              status: "paid",
              amount: "2970.00",
              recorded_at: "2026-08-01T04:00:00Z",
              voided_at: null,
              void_reason: null,
            },
          ] satisfies MonthlyPayment[]),
        ),
        http.patch(
          `${API}/students/:studentId/payments/:paymentId/void`,
          async ({ request }) => {
            capturedBody = (await request.json()) as Record<string, unknown>;
            return HttpResponse.json({
              id: 5,
              status: "voided",
              voided_at: "2026-08-15 04:00:00",
              void_reason: "Downgraded mid-month.",
            });
          },
        ),
      );

      const user = userEvent.setup({
        advanceTimers: (ms) => jest.advanceTimersByTime(ms),
      });
      await openPaymentTab(user);
      await screen.findByText("August 2026");

      const voidButton = screen.getByRole("button", { name: /^void$/i });
      await user.click(voidButton);
      const dialog = await screen.findByRole("dialog");

      // The Void Payment button is disabled until a reason is entered.
      expect(
        within(dialog).getByRole("button", { name: /void payment/i }),
      ).toBeDisabled();

      const reasonInput = within(dialog).getByLabelText(/reason/i);
      await user.type(reasonInput, "Downgraded mid-month.");
      expectRenderFixture("void-payment-dialog-open");

      await user.click(
        within(dialog).getByRole("button", { name: /void payment/i }),
      );

      await waitFor(() => expect(capturedBody).not.toBeNull());
      expect(capturedBody).toEqual({ reason: "Downgraded mid-month." });
      expect(await screen.findByText("Payment voided.")).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it("adds a subscription period range and reports how many months were created", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.post(
        `${API}/students/:studentId/payments/range`,
        async ({ request }) => {
          capturedBody = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json(
            { created: 2, skipped: ["June 2025"], payments: [] },
            { status: 201 },
          );
        },
      ),
    );

    const user = userEvent.setup();
    await openPaymentTab(user);
    await screen.findByText("July 2025");

    await user.click(
      screen.getByRole("button", { name: /add subscription period/i }),
    );
    const dialog = await screen.findByRole("dialog");
    await focusSettled();

    await user.click(within(dialog).getByLabelText(/start month/i));
    await user.click(await screen.findByRole("option", { name: "August" }));
    await user.click(within(dialog).getByLabelText(/end month/i));
    await user.click(await screen.findByRole("option", { name: "September" }));
    expectRenderFixture("add-subscription-period-dialog-open");

    await user.click(
      within(dialog).getByRole("button", { name: /add period/i }),
    );

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toMatchObject({
      subscription_start_month: "august",
      subscription_end_month: "september",
    });
    expect(
      await within(dialog).findByText(
        "2 months added. 1 already existed and were skipped.",
      ),
    ).toBeInTheDocument();
  });
});

describe("Order History tab", () => {
  async function openOrdersTab(user: ReturnType<typeof userEvent.setup>) {
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    await user.click(screen.getByRole("tab", { name: /order history/i }));
  }

  it("shows the failed-to-load error text", async () => {
    server.use(
      http.get(`${API}/students/:id/orders`, () =>
        HttpResponse.json({ message: "Server error." }, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    await openOrdersTab(user);

    expect(
      await screen.findByText(
        "Failed to load order history. Please try again.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("orders-failed");
  });

  it("lists an order's receipt, items, method, status and total", async () => {
    server.use(
      http.get(`${API}/students/:id/orders`, () =>
        HttpResponse.json({
          data: [
            {
              id: 1,
              branch_id: 1,
              student_id: 1,
              cashier_id: 1,
              receipt_number: "SB-000123",
              payment_method: "wallet",
              payment_method_label: "Student Wallet",
              subtotal: "80.00",
              discount_amount: "0.00",
              discount_reason: null,
              total: "80.00",
              amount_tendered: null,
              change_amount: null,
              reference_number: null,
              notes: null,
              is_credit: false,
              credit_amount: "0.00",
              points_earned: 1,
              status: "completed",
              voided_at: null,
              void_reason: null,
              created_at: "2026-08-10 12:00:00",
              items: [{ name: "Rice Meal", quantity: 1, price: "80.00" }],
            },
          ],
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 20,
            total: 1,
            from: 1,
            to: 1,
          },
        }),
      ),
    );
    const user = userEvent.setup();
    await openOrdersTab(user);

    expect(await screen.findByText("SB-000123")).toBeInTheDocument();
    expect(screen.getByText("Rice Meal x1")).toBeInTheDocument();
    expect(screen.getByText("Student Wallet")).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("₱80.00")).toBeInTheDocument();
    expectRenderFixture("orders-loaded");
  });

  it("pages through order history and sends the right page param", async () => {
    const seenPages: string[] = [];
    server.use(
      http.get(`${API}/students/:id/orders`, ({ request }) => {
        const page = new URL(request.url).searchParams.get("page") ?? "1";
        seenPages.push(page);
        return HttpResponse.json({
          data: [
            {
              id: Number(page),
              branch_id: 1,
              student_id: 1,
              cashier_id: 1,
              receipt_number: `SB-00000${page}`,
              payment_method: "cash",
              payment_method_label: "Cash",
              subtotal: "50.00",
              discount_amount: "0.00",
              discount_reason: null,
              total: "50.00",
              amount_tendered: "50.00",
              change_amount: "0.00",
              reference_number: null,
              notes: null,
              is_credit: false,
              credit_amount: "0.00",
              points_earned: 0,
              status: "completed",
              voided_at: null,
              void_reason: null,
              created_at: "2026-08-10 12:00:00",
              items: [],
            },
          ],
          meta: {
            current_page: Number(page),
            last_page: 2,
            per_page: 20,
            total: 2,
            from: 1,
            to: 1,
          },
        });
      }),
    );
    const user = userEvent.setup();
    await openOrdersTab(user);

    expect(await screen.findByText("SB-000001")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /previous/i })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(await screen.findByText("SB-000002")).toBeInTheDocument();
    expect(seenPages).toEqual(["1", "2"]);
    expect(screen.getByRole("button", { name: /next/i })).toBeDisabled();
  });
});

describe("Logs tab", () => {
  it("lists an activity log row with actor and description", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: studentFixture,
          activity_logs: [
            {
              id: 1,
              description: "Enrollment status changed to Paused",
              causer_name: "Admin User",
              properties: {},
              created_at: "2026-08-10 12:00:00",
            },
          ],
        }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    await user.click(screen.getByRole("tab", { name: /logs/i }));

    expect(
      await screen.findByText("Enrollment status changed to Paused"),
    ).toBeInTheDocument();
    expect(screen.getByText("Admin User")).toBeInTheDocument();
    expectRenderFixture("logs-loaded");
  });

  it("falls back to 'System' when a log has no causer", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: studentFixture,
          activity_logs: [
            {
              id: 1,
              description: "Auto-generated monthly payment.",
              causer_name: null,
              properties: {},
              created_at: "2026-08-10 12:00:00",
            },
          ],
        }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    await user.click(screen.getByRole("tab", { name: /logs/i }));

    await screen.findByText("Auto-generated monthly payment.");
    expect(screen.getByText("System")).toBeInTheDocument();
  });
});

describe("Camera modal (photo capture)", () => {
  const fakeTrack = { stop: jest.fn() };
  const fakeStream = { getTracks: () => [fakeTrack] } as unknown as MediaStream;
  let getUserMedia: jest.Mock;
  let enumerateDevices: jest.Mock;
  let getContext: jest.SpyInstance;
  let toDataURL: jest.SpyInstance;
  let toBlob: jest.SpyInstance;

  beforeEach(() => {
    getUserMedia = jest.fn().mockResolvedValue(fakeStream);
    enumerateDevices = jest
      .fn()
      .mockResolvedValue([
        { deviceId: "cam-1", kind: "videoinput", label: "Front Camera" },
      ]);
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia, enumerateDevices },
      configurable: true,
    });
    getContext = jest
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue({
        drawImage: jest.fn(),
      } as unknown as CanvasRenderingContext2D);
    toDataURL = jest
      .spyOn(HTMLCanvasElement.prototype, "toDataURL")
      .mockReturnValue("data:image/jpeg;base64,fake");
    toBlob = jest
      .spyOn(HTMLCanvasElement.prototype, "toBlob")
      .mockImplementation((callback: BlobCallback) => {
        callback(new Blob(["fake"], { type: "image/jpeg" }));
      });
  });

  afterEach(() => {
    getContext.mockRestore();
    toDataURL.mockRestore();
    toBlob.mockRestore();
    Reflect.deleteProperty(navigator, "mediaDevices");
  });

  it("opens the camera, captures, confirms, and uploads the photo", async () => {
    let uploadHit = false;
    server.use(
      http.post(`${API}/students/:id/photo`, () => {
        uploadHit = true;
        return HttpResponse.json({
          ...asMutationResponse(studentFixture),
          has_photo: true,
        });
      }),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(
      screen.getByRole("button", { name: /take photo with camera/i }),
    );
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    expectRenderFixture("camera-modal-open");

    await user.click(
      within(dialog).getByRole("button", { name: /^capture$/i }),
    );
    expect(toDataURL).toHaveBeenCalled();
    expect(within(dialog).getByAltText("Captured")).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: /use photo/i }),
    );

    await waitFor(() => expect(uploadHit).toBe(true));
    expect(await screen.findByText("Photo updated.")).toBeInTheDocument();
  });

  it("retake discards the capture and re-shows the live video", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(
      screen.getByRole("button", { name: /take photo with camera/i }),
    );
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));

    await user.click(
      within(dialog).getByRole("button", { name: /^capture$/i }),
    );
    await user.click(within(dialog).getByRole("button", { name: /retake/i }));

    expect(within(dialog).queryByAltText("Captured")).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: /^capture$/i }),
    ).toBeInTheDocument();
  });

  it("shows a permission-denied message and stops tracks when getUserMedia rejects", async () => {
    getUserMedia.mockRejectedValueOnce(new Error("denied"));

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(
      screen.getByRole("button", { name: /take photo with camera/i }),
    );
    const dialog = await screen.findByRole("dialog");

    expect(
      await within(dialog).findByText(/camera access denied/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: /^capture$/i }),
    ).toBeDisabled();
  });

  it("stops the camera track when the dialog is cancelled", async () => {
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(
      screen.getByRole("button", { name: /take photo with camera/i }),
    );
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));

    await user.click(within(dialog).getByRole("button", { name: /cancel/i }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(fakeTrack.stop).toHaveBeenCalled();
  });
});

describe("Upload photo from file (non-camera)", () => {
  it("uploads the chosen file and shows the success toast", async () => {
    let uploadHit = false;
    server.use(
      http.post(`${API}/students/:id/photo`, () => {
        uploadHit = true;
        return HttpResponse.json({
          ...asMutationResponse(studentFixture),
          has_photo: true,
        });
      }),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    // The input has no accessible name of its own (the label is on the sibling button).
    const fileInput = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["fake"], "photo.jpg", { type: "image/jpeg" });
    await user.upload(fileInput, file);

    await waitFor(() => expect(uploadHit).toBe(true));
    expect(await screen.findByText("Photo updated.")).toBeInTheDocument();
  });

  it("shows the failure toast when the upload fails", async () => {
    server.use(
      http.post(`${API}/students/:id/photo`, () =>
        HttpResponse.json({ message: "Too large." }, { status: 422 }),
      ),
    );

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    const fileInput = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["fake"], "photo.jpg", { type: "image/jpeg" });
    await user.upload(fileInput, file);

    expect(
      await screen.findByText("Failed to upload photo."),
    ).toBeInTheDocument();
  });

  it("shows the new photo after a successful upload, not the stale one (F-50)", async () => {
    server.use(
      http.get(`${API}/students/:id`, () =>
        HttpResponse.json({
          student: {
            ...studentFixture,
            photo_url: "https://api.test/students/1/photo",
          },
          activity_logs: [],
        }),
      ),
      http.post(`${API}/students/:id/photo`, () =>
        HttpResponse.json({
          ...asMutationResponse(studentFixture),
          has_photo: true,
        }),
      ),
    );
    mockFetchAuthorizedImageUrl
      .mockResolvedValueOnce("blob:old-photo")
      .mockResolvedValueOnce("blob:new-photo");

    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");
    // The hidden print card renders its own img with the same alt text, so scope to the visible avatar.
    const avatar = () =>
      document.querySelector('img.rounded-full[alt="Maria Santos"]');
    await waitFor(() =>
      expect(avatar()).toHaveAttribute("src", "blob:old-photo"),
    );

    const fileInput = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["fake"], "photo.jpg", { type: "image/jpeg" });
    await user.upload(fileInput, file);
    await screen.findByText("Photo updated.");

    await waitFor(() =>
      expect(avatar()).toHaveAttribute("src", "blob:new-photo"),
    );
  });
});

describe("QR Code actions", () => {
  it("regenerates the QR code and shows the new value", async () => {
    server.use(
      http.post(`${API}/students/:id/regenerate-qr`, () =>
        HttpResponse.json({ qr_code: "SB-NewCode999999" }),
      ),
    );
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    await user.click(
      screen.getByRole("button", { name: /regenerate qr code/i }),
    );

    expect(await screen.findAllByText(/SB-NewCode999999/)).not.toHaveLength(0);
  });

  it("Print QR Code calls window.print(), and there is no Download button (F-19)", async () => {
    const printSpy = jest.spyOn(window, "print").mockImplementation(() => {});
    const user = userEvent.setup();
    render(<StudentDetailScreen rawId="1" />);
    await screen.findAllByText("Maria Santos");

    // "Print QR Code" appears twice: a header icon button and the labelled one in the QR section.
    const printButtons = screen.getAllByRole("button", {
      name: "Print QR Code",
    });
    expect(printButtons).toHaveLength(2);
    await user.click(printButtons[0]);
    expect(printSpy).toHaveBeenCalledTimes(1);

    expect(
      screen.queryByRole("button", { name: "Download QR Code" }),
    ).not.toBeInTheDocument();

    printSpy.mockRestore();
  });
});
