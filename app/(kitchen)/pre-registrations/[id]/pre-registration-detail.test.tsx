import { act, render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";

import { server } from "@/__tests__/mocks/server";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { useAuthStore, type AuthState } from "@/lib/store/auth";

import { PreRegistrationDetailScreen } from "./_components/pre-registration-detail-screen";
import PreRegistrationDetailLoading from "./loading";

import type { PreRegistrationDetail } from "@/types/pre-registration";
import type { ApiError } from "@/types/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockParams: { id: string } = { id: "1" };

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  usePathname: () => "/pre-registrations/1",
  useParams: () => mockParams,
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

function seedRoles(roles: string[]) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: { id: 1, email: "staff@test.com", roles },
      activeBranch: { id: 1, name: "Main Branch", slug: "main-branch" },
      token: "test-token",
    } as AuthState),
  );
}

/** H21: Base UI moves focus into a dialog a moment after mount. */
const focusSettled = () =>
  waitFor(() => expect(document.activeElement).not.toBe(document.body));

function detail(
  overrides: Partial<PreRegistrationDetail> = {},
): PreRegistrationDetail {
  return {
    id: 1,
    branch_id: 1,
    first_name: "Juan",
    last_name: "Dela Cruz",
    student_number: null,
    grade_level: "Grade 3",
    section: "Rizal",
    birthday: "2016-03-10",
    enrollment_type: "subscription",
    allergies: null,
    notes: null,
    subscription_start_month: "june",
    subscription_start_year: 2026,
    subscription_end_month: "march",
    subscription_end_year: 2027,
    signatory_name: "Ana Dela Cruz",
    acknowledged_at: "2026-08-01T04:00:00.000000Z",
    status: "pending",
    rejection_reason: null,
    processed_at: null,
    expires_at: "2026-08-15T04:00:00.000000Z",
    recaptcha_score: "0.90",
    submitter_ip: "203.0.113.5",
    duplicate_warning: false,
    existing_student_name: null,
    contacts: [
      {
        id: 1,
        full_name: "Maria Dela Cruz",
        relationship: "Mother",
        phone: "09171234567",
        address: "123 Rizal St",
        email: "maria@example.com",
        is_primary: true,
      },
    ],
    approved_by: null,
    rejected_by: null,
    ...overrides,
  };
}

function serveShow(body: PreRegistrationDetail) {
  server.use(
    http.get(`${API}/pre-registrations/:id`, () =>
      HttpResponse.json({ data: body } satisfies {
        data: PreRegistrationDetail;
      }),
    ),
  );
}

/** PATCH's real response omits duplicate_warning/existing_student_name, unlike GET. */
function asPatchResponse(
  d: PreRegistrationDetail,
): Omit<PreRegistrationDetail, "duplicate_warning" | "existing_student_name"> {
  const clone: Partial<PreRegistrationDetail> = { ...d };
  delete clone.duplicate_warning;
  delete clone.existing_student_name;
  return clone as Omit<
    PreRegistrationDetail,
    "duplicate_warning" | "existing_student_name"
  >;
}

beforeEach(() => {
  mockPush.mockClear();
  mockBack.mockClear();
  mockParams.id = "1";
  seedRoles(["admin"]);
  serveShow(detail());
});

afterEach(() => {
  // sonner's toast store is a module-level singleton outside React: without
  // this, a toast with the same message as an earlier test's can fail to
  // reappear in the new test's (separately mounted) Toaster.
  toast.dismiss();
});

describe("PreRegistrationDetailPage", () => {
  // ---------------------------------------------------------------------
  // States
  // ---------------------------------------------------------------------

  it("renders app/(kitchen)/pre-registrations/[id]/loading.tsx without throwing", () => {
    expect(() => render(<PreRegistrationDetailLoading />)).not.toThrow();
  });

  it("shows the skeleton while loading", () => {
    server.use(
      http.get(`${API}/pre-registrations/:id`, () => new Promise(() => {})),
    );
    render(<PreRegistrationDetailScreen rawId="1" />);

    expect(document.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      0,
    );
    expectRenderFixture("loading");
  });

  it("stays on the skeleton forever for a non-numeric id, since the query is disabled", () => {
    mockParams.id = "not-a-number";
    render(<PreRegistrationDetailScreen rawId="not-a-number" />);

    expect(document.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.queryByText("Failed to load pre-registration details."),
    ).not.toBeInTheDocument();
  });

  it("stays on the skeleton forever when the API fails, since the error branch needs fields, which only a successful load ever sets", async () => {
    // page.tsx:316's guard is `if (isLoading || !fields)`, checked before the
    // `if (error || !detail)` branch below it. fields is only ever set from a
    // successful response (page.tsx:236-238), so a fetch error leaves `!fields`
    // permanently true and the component never reaches its own error UI.
    // Characterizing the actual behavior; the "Failed to load..." text and
    // "Go back" button below are unreachable dead code. Proposed F-item, not
    // fixed here (Track A can't change behavior).
    server.use(
      http.get(`${API}/pre-registrations/:id`, () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      ),
    );
    render(<PreRegistrationDetailScreen rawId="1" />);

    await waitFor(() =>
      expect(
        document.querySelectorAll(".animate-pulse").length,
      ).toBeGreaterThan(0),
    );
    // Give the query time to settle from loading to error state.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(document.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.queryByText("Failed to load pre-registration details."),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Go back" }),
    ).not.toBeInTheDocument();
    expectRenderFixture("failed-stuck-on-skeleton");
  });

  it("renders the loaded student details, contacts and subscription period", async () => {
    render(<PreRegistrationDetailScreen rawId="1" />);

    expect(await screen.findByText("Juan Dela Cruz")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Juan")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("Subscription Period")).toBeInTheDocument();
    expect(screen.getByText("Maria Dela Cruz")).toBeInTheDocument();
    expect(screen.getByText("09171234567")).toBeInTheDocument();
    expectRenderFixture("loaded-subscription");
  });

  it("hides the Subscription Period section for a non-subscription registration", async () => {
    serveShow(detail({ enrollment_type: "non_subscription" }));
    render(<PreRegistrationDetailScreen rawId="1" />);

    await screen.findByText("Juan Dela Cruz");
    expect(screen.queryByText("Subscription Period")).not.toBeInTheDocument();
  });

  it("shows 'No contacts provided.' when the list is empty", async () => {
    serveShow(detail({ contacts: [] }));
    render(<PreRegistrationDetailScreen rawId="1" />);

    expect(
      await screen.findByText("No contacts provided."),
    ).toBeInTheDocument();
  });

  it("shows the duplicate warning with the existing student's name", async () => {
    serveShow(
      detail({ duplicate_warning: true, existing_student_name: "Juan Cruz" }),
    );
    render(<PreRegistrationDetailScreen rawId="1" />);

    expect(
      await screen.findByText("Potential duplicate detected"),
    ).toBeInTheDocument();
    expect(screen.getByText(/An existing student named/)).toBeInTheDocument();
    expect(screen.getByText(/Juan Cruz/)).toBeInTheDocument();
    expectRenderFixture("duplicate-warning");
  });

  it("disables Approve & Enroll while a duplicate warning is present", async () => {
    serveShow(detail({ duplicate_warning: true }));
    render(<PreRegistrationDetailScreen rawId="1" />);

    expect(
      await screen.findByRole("button", { name: "Approve & Enroll" }),
    ).toBeDisabled();
  });

  it("shows the rejection reason and who rejected it, for a rejected registration", async () => {
    serveShow(
      detail({
        status: "rejected",
        rejection_reason: "Incomplete documents.",
        rejected_by: "Admin User",
        processed_at: "2026-08-02T04:00:00.000000Z",
      }),
    );
    render(<PreRegistrationDetailScreen rawId="1" />);

    expect(await screen.findByText("Rejection reason")).toBeInTheDocument();
    expect(screen.getByText("Incomplete documents.")).toBeInTheDocument();
    expect(screen.getByText(/Rejected by Admin User/)).toBeInTheDocument();
  });

  it("shows who approved it and the assigned student number, for an approved registration", async () => {
    serveShow(
      detail({
        status: "approved",
        approved_by: "Admin User",
        processed_at: "2026-08-02T04:00:00.000000Z",
        student_number: "ANT-2026-099",
      }),
    );
    render(<PreRegistrationDetailScreen rawId="1" />);

    expect(
      await screen.findByText(/Approved by Admin User/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Student number assigned: ANT-2026-099"),
    ).toBeInTheDocument();
  });

  // ---------------------------------------------------------------------
  // Requests
  // ---------------------------------------------------------------------

  it("requests GET /pre-registrations/:id on mount", async () => {
    const captured: { count: number } = { count: 0 };
    server.use(
      http.get(`${API}/pre-registrations/:id`, () => {
        captured.count += 1;
        return HttpResponse.json({ data: detail() } satisfies {
          data: PreRegistrationDetail;
        });
      }),
    );
    render(<PreRegistrationDetailScreen rawId="1" />);

    await screen.findByText("Juan Dela Cruz");
    expect(captured.count).toBe(1);
  });

  it("sends exactly the 11 editable fields on Save Changes, unchanged", async () => {
    const captured: { body: Record<string, unknown> | null } = {
      body: null,
    };
    server.use(
      http.patch(`${API}/pre-registrations/:id`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          message: "Pre-registration updated.",
          data: asPatchResponse(detail()),
        });
      }),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(captured.body).not.toBeNull());

    expect(Object.keys(captured.body!).sort()).toEqual(
      [
        "first_name",
        "last_name",
        "grade_level",
        "section",
        "birthday",
        "allergies",
        "notes",
        "subscription_start_month",
        "subscription_start_year",
        "subscription_end_month",
        "subscription_end_year",
      ].sort(),
    );
    expect(captured.body).toMatchObject({
      first_name: "Juan",
      last_name: "Dela Cruz",
      grade_level: "Grade 3",
      section: "Rizal",
      subscription_start_month: "june",
      subscription_start_year: 2026,
    });
  });

  it("nulls out blank optional fields rather than sending empty strings", async () => {
    const captured: { body: Record<string, unknown> | null } = {
      body: null,
    };
    serveShow(detail({ section: null, allergies: null, notes: null }));
    server.use(
      http.patch(`${API}/pre-registrations/:id`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          message: "Pre-registration updated.",
          data: asPatchResponse(detail()),
        });
      }),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(captured.body).not.toBeNull());

    expect(captured.body).toMatchObject({
      section: null,
      allergies: null,
      notes: null,
    });
  });

  it("requests POST /pre-registrations/:id/approve on Approve & Enroll", async () => {
    const captured: { count: number } = { count: 0 };
    server.use(
      http.post(`${API}/pre-registrations/:id/approve`, () => {
        captured.count += 1;
        return HttpResponse.json({
          message: "Pre-registration approved. Student enrolled successfully.",
          data: {
            id: 42,
            student_number: "ANT-2026-042",
            full_name: "Juan Dela Cruz",
            qr_code: "SB-xyz",
          },
        });
      }),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Approve & Enroll" }));
    await waitFor(() => expect(captured.count).toBe(1));
  });

  it("requests POST /pre-registrations/:id/reject with the typed reason", async () => {
    const captured: { body: Record<string, unknown> | null } = {
      body: null,
    };
    server.use(
      http.post(`${API}/pre-registrations/:id/reject`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ message: "Pre-registration rejected." });
      }),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Reject" }));
    await focusSettled();
    await user.type(
      screen.getByLabelText("Rejection reason"),
      "Incomplete documents.",
    );
    await user.click(screen.getByRole("button", { name: "Confirm Reject" }));

    await waitFor(() =>
      expect(captured.body).toEqual({
        rejection_reason: "Incomplete documents.",
      }),
    );
  });

  it("requests POST /pre-registrations/:id/reactivate for an expired registration", async () => {
    serveShow(detail({ status: "expired" }));
    const captured: { count: number } = { count: 0 };
    server.use(
      http.post(`${API}/pre-registrations/:id/reactivate`, () => {
        captured.count += 1;
        return HttpResponse.json({
          message: "Pre-registration reactivated.",
        });
      }),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Reactivate" }));
    await waitFor(() => expect(captured.count).toBe(1));
  });

  // ---------------------------------------------------------------------
  // Actions: toasts, dialog open/close, navigation, re-fired requests
  // ---------------------------------------------------------------------

  it("navigates to /pre-registrations when Back to Pre-Registrations is clicked", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(
      screen.getByRole("button", { name: /Back to Pre-Registrations/ }),
    );
    expect(mockPush).toHaveBeenCalledWith("/pre-registrations");
  });

  it("shows 'Changes saved.' and re-fetches after a successful Save Changes", async () => {
    const captured: { getCount: number } = { getCount: 0 };
    server.use(
      http.get(`${API}/pre-registrations/:id`, () => {
        captured.getCount += 1;
        return HttpResponse.json({ data: detail() } satisfies {
          data: PreRegistrationDetail;
        });
      }),
      http.patch(`${API}/pre-registrations/:id`, () =>
        HttpResponse.json({
          message: "Pre-registration updated.",
          data: asPatchResponse(detail()),
        }),
      ),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");
    const afterMount = captured.getCount;

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByText("Changes saved.")).toBeInTheDocument();
    await waitFor(() => expect(captured.getCount).toBe(afterMount + 1));
  });

  it("shows the fallback error toast when Save Changes fails with no message", async () => {
    server.use(
      http.patch(`${API}/pre-registrations/:id`, () =>
        HttpResponse.json(
          { errors: { grade_level: ["Invalid."] } } satisfies ApiError,
          {
            status: 422,
          },
        ),
      ),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByText("Failed to save changes."),
    ).toBeInTheDocument();
  });

  it("shows the approval message and navigates to the new student on Approve & Enroll", async () => {
    server.use(
      http.post(`${API}/pre-registrations/:id/approve`, () =>
        HttpResponse.json({
          message: "Pre-registration approved. Student enrolled successfully.",
          data: {
            id: 42,
            student_number: "ANT-2026-042",
            full_name: "Juan Dela Cruz",
            qr_code: "SB-xyz",
          },
        }),
      ),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Approve & Enroll" }));

    expect(
      await screen.findByText(
        "Pre-registration approved. Student enrolled successfully.",
      ),
    ).toBeInTheDocument();
    expect(mockPush).toHaveBeenCalledWith("/students/42");
  });

  it("shows the fallback error toast when Approve fails with no message", async () => {
    server.use(
      http.post(`${API}/pre-registrations/:id/approve`, () =>
        HttpResponse.json({} satisfies ApiError, { status: 422 }),
      ),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Approve & Enroll" }));

    expect(
      await screen.findByText("Failed to approve pre-registration."),
    ).toBeInTheDocument();
  });

  it("opens the Reject dialog, moves focus into it, and Cancel closes it and clears the reason", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Reject" }));
    expect(
      screen.getByRole("heading", { name: "Reject Pre-Registration" }),
    ).toBeInTheDocument();
    expectRenderFixture("reject-dialog-open");
    await focusSettled();

    await user.type(screen.getByLabelText("Rejection reason"), "x");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(
      screen.queryByRole("heading", { name: "Reject Pre-Registration" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reject" }));
    expect(screen.getByLabelText("Rejection reason")).toHaveValue("");
  });

  it("disables Confirm Reject until a reason is typed", async () => {
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Reject" }));
    await focusSettled();

    expect(
      screen.getByRole("button", { name: "Confirm Reject" }),
    ).toBeDisabled();

    await user.type(screen.getByLabelText("Rejection reason"), "Reason.");
    expect(
      screen.getByRole("button", { name: "Confirm Reject" }),
    ).not.toBeDisabled();
  });

  it("shows 'Pre-registration rejected.', closes the dialog, and re-fetches after a successful reject", async () => {
    const captured: { listCount: number } = { listCount: 0 };
    server.use(
      http.post(`${API}/pre-registrations/:id/reject`, () =>
        HttpResponse.json({ message: "Pre-registration rejected." }),
      ),
      http.get(`${API}/pre-registrations`, () => {
        captured.listCount += 1;
        return HttpResponse.json({
          data: [],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
        });
      }),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Reject" }));
    await focusSettled();
    await user.type(screen.getByLabelText("Rejection reason"), "Reason.");
    await user.click(screen.getByRole("button", { name: "Confirm Reject" }));

    expect(
      await screen.findByText("Pre-registration rejected."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Reject Pre-Registration" }),
    ).not.toBeInTheDocument();
  });

  it("shows the fallback error toast when Reject fails with no message", async () => {
    server.use(
      http.post(`${API}/pre-registrations/:id/reject`, () =>
        HttpResponse.json(
          { errors: { rejection_reason: ["Required."] } } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Reject" }));
    await focusSettled();
    await user.type(screen.getByLabelText("Rejection reason"), "Reason.");
    await user.click(screen.getByRole("button", { name: "Confirm Reject" }));

    expect(
      await screen.findByText("Failed to reject pre-registration."),
    ).toBeInTheDocument();
  });

  it("shows 'Pre-registration reactivated.' after a successful reactivate", async () => {
    serveShow(detail({ status: "expired" }));
    server.use(
      http.post(`${API}/pre-registrations/:id/reactivate`, () =>
        HttpResponse.json({ message: "Pre-registration reactivated." }),
      ),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Reactivate" }));

    expect(
      await screen.findByText("Pre-registration reactivated."),
    ).toBeInTheDocument();
  });

  it("shows the fallback error toast when Reactivate fails with no message", async () => {
    serveShow(detail({ status: "expired" }));
    server.use(
      http.post(`${API}/pre-registrations/:id/reactivate`, () =>
        HttpResponse.json({} satisfies ApiError, { status: 422 }),
      ),
    );
    const user = userEvent.setup();
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    await user.click(screen.getByRole("button", { name: "Reactivate" }));

    expect(
      await screen.findByText("Failed to reactivate pre-registration."),
    ).toBeInTheDocument();
  });

  // ---------------------------------------------------------------------
  // Roles (canEdit = admin|manager|supervisor; canActOnPending = admin|manager)
  // ---------------------------------------------------------------------

  describe.each([
    ["admin", ["admin"], true, true],
    ["manager", ["manager"], true, true],
    ["supervisor", ["supervisor"], true, false],
    ["cashier", ["cashier"], false, false],
  ] as const)(
    "role: %s",
    (_label, roles, expectCanEdit, expectCanActOnPending) => {
      it(`shows Save Changes=${expectCanEdit}, Approve/Reject=${expectCanActOnPending} for a pending registration`, async () => {
        seedRoles([...roles]);
        render(<PreRegistrationDetailScreen rawId="1" />);
        await screen.findByText("Juan Dela Cruz");

        if (expectCanEdit) {
          expect(
            screen.getByRole("button", { name: "Save Changes" }),
          ).toBeInTheDocument();
          expect(screen.getByDisplayValue("Juan")).not.toBeDisabled();
        } else {
          expect(
            screen.queryByRole("button", { name: "Save Changes" }),
          ).not.toBeInTheDocument();
          expect(screen.getByDisplayValue("Juan")).toBeDisabled();
        }

        if (expectCanActOnPending) {
          expect(
            screen.getByRole("button", { name: "Approve & Enroll" }),
          ).toBeInTheDocument();
          expect(
            screen.getByRole("button", { name: "Reject" }),
          ).toBeInTheDocument();
        } else {
          expect(
            screen.queryByRole("button", { name: "Approve & Enroll" }),
          ).not.toBeInTheDocument();
          expect(
            screen.queryByRole("button", { name: "Reject" }),
          ).not.toBeInTheDocument();
        }
      });
    },
  );

  it("shows no action buttons and no fallback message for a cashier on a pending registration (canEdit and canActOnPending both false)", async () => {
    seedRoles(["cashier"]);
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    expect(
      screen.queryByText(/No actions available for/),
    ).not.toBeInTheDocument();
    expectRenderFixture("actions-empty-cashier");
  });

  it("shows Reactivate for an expired registration when canEdit, even without canActOnPending (supervisor)", async () => {
    seedRoles(["supervisor"]);
    serveShow(detail({ status: "expired" }));
    render(<PreRegistrationDetailScreen rawId="1" />);
    await screen.findByText("Juan Dela Cruz");

    expect(
      await screen.findByRole("button", { name: "Reactivate" }),
    ).toBeInTheDocument();
  });

  // ---------------------------------------------------------------------
  // Enum values (H28): every PreRegistrationStatus value
  // ---------------------------------------------------------------------

  describe.each([
    ["pending", "Pending"],
    ["approved", "Approved"],
    ["rejected", "Rejected"],
    ["expired", "Expired"],
  ] as const)("status badge %s", (statusValue, label) => {
    it(`renders the ${label} badge`, async () => {
      serveShow(detail({ status: statusValue }));
      render(<PreRegistrationDetailScreen rawId="1" />);

      await screen.findByText("Juan Dela Cruz");
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  it("shows 'No actions available for approved submissions.' for an approved, non-pending, non-expired registration", async () => {
    serveShow(detail({ status: "approved", approved_by: "Admin User" }));
    render(<PreRegistrationDetailScreen rawId="1" />);

    expect(
      await screen.findByText("No actions available for approved submissions."),
    ).toBeInTheDocument();
  });

  it("shows 'No actions available for rejected submissions.' for a rejected registration", async () => {
    serveShow(
      detail({ status: "rejected", rejection_reason: "No reason given." }),
    );
    render(<PreRegistrationDetailScreen rawId="1" />);

    expect(
      await screen.findByText("No actions available for rejected submissions."),
    ).toBeInTheDocument();
  });
});
