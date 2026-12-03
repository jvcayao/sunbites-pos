import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen, cleanup, within } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { useAuthStore, type AuthState } from "@/lib/store/auth";
import EnrollmentPage from "./page";
import EnrollmentLoading from "./loading";

import { expectRenderFixture } from "@/__tests__/render-fixture";
import { DO_NOT_FAKE } from "@/__tests__/clock";

import type { ApiError } from "@/types/auth";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  usePathname: () => "/enrollment",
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

// Mock base-ui Select with a simple native <select> to avoid portal/pointer-events
// issues in jsdom.
//
// Architecture: Select root collects trigger metadata (id, aria-label) from
// SelectTrigger via a ref callback, then SelectContent renders the actual
// native <select> with options as <option> children.
jest.mock("@/components/ui/select", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require("react");

  type MockTriggerMeta = {
    id?: string;
    ariaLabel?: string;
    ariaLabelledBy?: string;
  };

  type MockCtxValue = {
    value?: string;
    onValueChange?: (v: string) => void;
    registerTrigger?: (meta: MockTriggerMeta) => void;
    triggerMeta?: MockTriggerMeta;
  };

  const SelectCtx = React.createContext({} as MockCtxValue);

  function Select({
    children,
    value,
    onValueChange,
  }: {
    children: React.ReactNode;
    value?: string;
    onValueChange?: (v: string | null) => void;
  }) {
    const [triggerMeta, setTriggerMeta] = React.useState({} as MockTriggerMeta);
    const registerTrigger = React.useCallback((meta: MockTriggerMeta) => {
      setTriggerMeta(meta);
    }, []);

    return (
      <SelectCtx.Provider
        value={{
          value,
          onValueChange: (v: string) => onValueChange?.(v),
          registerTrigger,
          triggerMeta,
        }}
      >
        {children}
      </SelectCtx.Provider>
    );
  }

  // SelectTrigger registers its accessibility attributes with the parent Select.
  function SelectTrigger({
    id,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
  }: {
    id?: string;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    children?: React.ReactNode;
    size?: string;
    className?: string;
    "aria-invalid"?: boolean;
  }) {
    const { registerTrigger } = React.useContext(SelectCtx);
    React.useLayoutEffect(() => {
      registerTrigger?.({ id, ariaLabel, ariaLabelledBy });
    }, [id, ariaLabel, ariaLabelledBy, registerTrigger]);
    return null;
  }

  // SelectContent renders the actual native <select> with options.
  function SelectContent({ children }: { children: React.ReactNode }) {
    const { value, onValueChange, triggerMeta } = React.useContext(SelectCtx);
    return (
      <select
        id={triggerMeta?.id}
        aria-label={triggerMeta?.ariaLabel}
        aria-labelledby={triggerMeta?.ariaLabelledBy}
        role="combobox"
        value={value ?? ""}
        onChange={(e) => onValueChange?.(e.target.value)}
      >
        <option value="">Select…</option>
        {children}
      </select>
    );
  }

  function SelectItem({
    value,
    children,
  }: {
    value: string;
    children: React.ReactNode;
  }) {
    return <option value={value}>{children}</option>;
  }

  function SelectValue() {
    return null;
  }

  return {
    Select,
    SelectTrigger,
    SelectContent,
    SelectItem,
    SelectValue,
    SelectGroup: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    SelectLabel: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    SelectSeparator: () => null,
    SelectScrollUpButton: () => null,
    SelectScrollDownButton: () => null,
  };
});

const mockUseAuthStore = jest.mocked(useAuthStore);

const adminUser = {
  id: 1,
  first_name: "Test",
  last_name: "Admin",
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};

beforeEach(() => {
  mockPush.mockClear();
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: adminUser,
      activeBranch: { id: 1, name: "Main Branch", slug: "main-branch" },
      token: "test-token",
    } as AuthState),
  );
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function fillAndSubmitForm(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("button", { name: /submit enrollment/i });

  await user.click(screen.getByText("Subscription"));

  // Fill subscription period (required for subscription type)
  const startMonthSelect = await screen.findByLabelText(/start month/i);
  await userEvent.selectOptions(startMonthSelect, "june");
  const endMonthSelect = screen.getByLabelText(/end month/i);
  await userEvent.selectOptions(endMonthSelect, "march");

  await user.type(screen.getByLabelText(/first name/i), "Maria");
  await user.type(screen.getByLabelText(/last name/i), "Santos");
  await user.type(screen.getByLabelText(/student no/i), "TEST-001");
  await user.type(screen.getByLabelText(/birthday/i), "2015-03-14");

  const fullNameInputs = screen.getAllByLabelText(/full name/i);
  await user.type(fullNameInputs[0], "Ana Santos");
  await user.type(document.getElementById("contact-0-phone")!, "09171234567");
  await user.type(
    document.getElementById("contact-0-email")!,
    "ana@example.com",
  );
  await user.type(
    document.getElementById("contact-0-address")!,
    "123 Rizal St",
  );

  // Select relationship via native <select>
  const relCombo = screen.getAllByRole("combobox", {
    name: /relationship/i,
  })[0];
  await userEvent.selectOptions(relCombo, "Mother");

  // Select grade level via native <select>
  const gradeCombo = screen.getByRole("combobox", { name: /grade level/i });
  await userEvent.selectOptions(gradeCombo, "Grade 3");

  const checkboxes = screen.getAllByRole("checkbox");
  for (const cb of checkboxes) await user.click(cb);
  await user.type(screen.getByLabelText(/your signature/i), "Ana Santos");

  await user.click(screen.getByRole("button", { name: /submit enrollment/i }));
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("EnrollmentPage", () => {
  it("renders the enrollment form heading", async () => {
    render(<EnrollmentPage />);
    expect(
      await screen.findByText(/student enrollment form/i),
    ).toBeInTheDocument();
  });

  it("shows branch and enrollment type sections after data loads", async () => {
    render(<EnrollmentPage />);
    const submitBtn = await screen.findByRole("button", {
      name: /submit enrollment/i,
    });
    expect(submitBtn).toBeInTheDocument();
    expect(screen.getByText("Branch")).toBeInTheDocument();
    expect(screen.getByText("Subscription")).toBeInTheDocument();
    expectRenderFixture("loaded-admin");
  });

  it("shows grade levels from API in the select dropdown", async () => {
    render(<EnrollmentPage />);
    await screen.findByRole("button", { name: /submit enrollment/i });
    const gradeTrigger = screen.getByRole("combobox", {
      name: /grade level/i,
    });
    expect(gradeTrigger).toBeInTheDocument();
  });

  it("shows validation errors when submitting empty form", async () => {
    const user = userEvent.setup();
    render(<EnrollmentPage />);
    const submitBtn = await screen.findByRole("button", {
      name: /submit enrollment/i,
    });
    await user.click(submitBtn);

    expect(
      await screen.findByText(/first name is required/i),
    ).toBeInTheDocument();
    expectRenderFixture("validation-errors");
  });

  it("shows enrollment success state after successful submission", async () => {
    const user = userEvent.setup();
    render(<EnrollmentPage />);
    await fillAndSubmitForm(user);

    expect(
      await screen.findByText(/enrollment successful/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/ANT-2025-010/i)).toBeInTheDocument();
    expectRenderFixture("success-subscription");
  });

  it("shows QR code and print button after successful enrollment", async () => {
    const user = userEvent.setup();
    render(<EnrollmentPage />);
    await fillAndSubmitForm(user);

    await screen.findByText(/enrollment successful/i);
    expect(
      screen.getByRole("button", { name: /print qr code/i }),
    ).toBeInTheDocument();
  });

  it("resets form when Enroll Another Student is clicked", async () => {
    const user = userEvent.setup();
    render(<EnrollmentPage />);
    await fillAndSubmitForm(user);
    await screen.findByText(/enrollment successful/i);

    await user.click(
      screen.getByRole("button", { name: /enroll another student/i }),
    );
    expect(
      await screen.findByText(/student enrollment form/i),
    ).toBeInTheDocument();
  });

  it("shows an API error message when submission fails", async () => {
    server.use(
      http.post(`${API}/enrollment`, () =>
        HttpResponse.json(
          { message: "Student number already exists." } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<EnrollmentPage />);
    await fillAndSubmitForm(user);

    expect(
      await screen.findByText(/student number already exists/i),
    ).toBeInTheDocument();
  });

  it("allows adding an additional contact", async () => {
    const user = userEvent.setup();
    render(<EnrollmentPage />);
    await screen.findByRole("button", { name: /submit enrollment/i });

    const addBtn = screen.getByRole("button", {
      name: /add another contact/i,
    });
    await user.click(addBtn);

    const fullNameInputs = screen.getAllByLabelText(/full name/i);
    expect(fullNameInputs.length).toBeGreaterThan(1);
  });

  it("shows a loading skeleton while form data is fetching", () => {
    render(<EnrollmentPage />);
    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("renders a red print card header for subscription student after enrollment", async () => {
    const user = userEvent.setup();
    render(<EnrollmentPage />);
    await fillAndSubmitForm(user);
    await screen.findByText(/enrollment successful/i);

    const card = document.querySelector("[data-qr-card]") as HTMLElement;
    expect(card).not.toBeNull();
    const header = card.firstElementChild as HTMLElement;
    expect(header.style.backgroundColor).toBe("rgb(229, 50, 42)");
  });

  it("renders a yellow print card header for non-subscription student after enrollment", async () => {
    server.use(
      http.post(`${API}/enrollment`, () =>
        HttpResponse.json(
          {
            id: 11,
            full_name: "Carlo Mendoza",
            student_number: "ANT-2025-011",
            student_type: "non_subscription",
            enrollment_date: "2026-08-15",
            qr_code: "SB-TestQrCode456",
            subscription_period: null,
          },
          { status: 201 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<EnrollmentPage />);
    await screen.findByRole("button", { name: /submit enrollment/i });

    await user.click(screen.getByText("Non-Subscription"));
    await user.type(screen.getByLabelText(/first name/i), "Carlo");
    await user.type(screen.getByLabelText(/last name/i), "Mendoza");
    await user.type(screen.getByLabelText(/birthday/i), "2015-03-14");
    const fullNameInputs = screen.getAllByLabelText(/full name/i);
    await user.type(fullNameInputs[0], "Ana Mendoza");
    await user.type(document.getElementById("contact-0-phone")!, "09171234567");
    await user.type(
      document.getElementById("contact-0-address")!,
      "123 Rizal St",
    );
    const relCombo = screen.getAllByRole("combobox", {
      name: /relationship/i,
    })[0];
    await userEvent.selectOptions(relCombo, "Mother");
    const gradeCombo = screen.getByRole("combobox", { name: /grade level/i });
    await userEvent.selectOptions(gradeCombo, "Grade 3");
    const checkboxes = screen.getAllByRole("checkbox");
    for (const cb of checkboxes) await user.click(cb);
    await user.type(screen.getByLabelText(/your signature/i), "Ana Mendoza");
    await user.click(
      screen.getByRole("button", { name: /submit enrollment/i }),
    );

    await screen.findByText(/enrollment successful/i);
    const card = document.querySelector("[data-qr-card]") as HTMLElement;
    expect(card).not.toBeNull();
    const header = card.firstElementChild as HTMLElement;
    expect(header.style.backgroundColor).toBe("rgb(244, 180, 0)");
    expect(screen.queryByText(/subscription period/i)).not.toBeInTheDocument();
    expectRenderFixture("success-non-subscription");
  });

  // ---------------------------------------------------------------------------
  // Failed state (H28-adjacent: no distinct error copy, degrades silently)
  // ---------------------------------------------------------------------------

  describe("failed state", () => {
    it("degrades to an empty form with no error message when the form-data query fails", async () => {
      server.use(
        http.get(`${API}/enrollment`, () =>
          HttpResponse.json({ message: "Server error" } satisfies ApiError, {
            status: 500,
          }),
        ),
      );

      render(<EnrollmentPage />);
      const submitBtn = await screen.findByRole("button", {
        name: /submit enrollment/i,
      });
      expect(submitBtn).toBeInTheDocument();
      // No error text anywhere — the page never reads isError from the query.
      expect(screen.queryByText(/failed to load/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/error/i)).not.toBeInTheDocument();
      // Branch grid renders with zero buttons (admin, empty branches list).
      expect(
        screen.queryByRole("button", { name: /main branch/i }),
      ).not.toBeInTheDocument();
      // Grade level select has no options beyond the placeholder.
      const gradeCombo = screen.getByRole("combobox", {
        name: /grade level/i,
      });
      expect(within(gradeCombo).getAllByRole("option")).toHaveLength(1);
      expectRenderFixture("failed-degrades-to-empty-form");
    });
  });

  // ---------------------------------------------------------------------------
  // Roles (§4.7 / Appendix B.3: enrollment.pick-branch, admin only)
  // ---------------------------------------------------------------------------

  describe("roles — enrollment.pick-branch", () => {
    it("shows the active branch as read-only text for a non-admin user, and submits it unchanged", async () => {
      mockUseAuthStore.mockImplementation((selector) =>
        (selector as (state: AuthState) => unknown)({
          user: { ...adminUser, roles: ["manager"] },
          activeBranch: { id: 1, name: "Main Branch", slug: "main-branch" },
          token: "test-token",
        } as AuthState),
      );

      const captured: { body: Record<string, unknown> | null } = {
        body: null,
      };
      server.use(
        http.post(`${API}/enrollment`, async ({ request }) => {
          captured.body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json(
            {
              id: 10,
              full_name: "Maria Santos",
              student_number: "ANT-2025-010",
              student_type: "subscription",
              enrollment_date: "2026-08-15",
              qr_code: "SB-TestQrCode123",
              subscription_period: "June 2026 – March 2027",
            },
            { status: 201 },
          );
        }),
      );

      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await screen.findByRole("button", { name: /submit enrollment/i });

      // No branch picker buttons — read-only text instead.
      expect(
        screen.queryByRole("button", { name: /^main branch$/i }),
      ).not.toBeInTheDocument();
      expect(screen.getByText("Main Branch")).toBeInTheDocument();

      await fillAndSubmitForm(user);
      await screen.findByText(/enrollment successful/i);
      expect(captured.body?.branch_id).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // Requests (§6.1: method, path, body for every mutation)
  // ---------------------------------------------------------------------------

  describe("POST /enrollment request body", () => {
    it("omits unfilled optional fields and sends every filled field for a subscription enrollment", async () => {
      const captured: { body: Record<string, unknown> | null } = {
        body: null,
      };
      server.use(
        http.post(`${API}/enrollment`, async ({ request }) => {
          captured.body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json(
            {
              id: 10,
              full_name: "Maria Santos",
              student_number: "ANT-2025-010",
              student_type: "subscription",
              enrollment_date: "2026-08-15",
              qr_code: "SB-TestQrCode123",
              subscription_period: "June 2026 – March 2027",
            },
            { status: 201 },
          );
        }),
      );

      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await fillAndSubmitForm(user);
      await screen.findByText(/enrollment successful/i);

      expect(captured.body).toMatchObject({
        branch_id: 1,
        first_name: "Maria",
        last_name: "Santos",
        student_number: "TEST-001",
        grade_level: "Grade 3",
        birthday: "2015-03-14",
        student_type: "subscription",
        signature: "Ana Santos",
        permission_meals: true,
        permission_dietary: true,
        subscription_start_month: "june",
        subscription_end_month: "march",
      });
      // Left-blank optional fields are omitted entirely, not sent as "" or null.
      expect(captured.body).not.toHaveProperty("section");
      expect(captured.body).not.toHaveProperty("allergies");
      expect(captured.body).not.toHaveProperty("notes");
      expect(
        (captured.body?.contacts as Array<Record<string, unknown>>)[0],
      ).toMatchObject({
        full_name: "Ana Santos",
        relationship: "Mother",
        phone: "09171234567",
        email: "ana@example.com",
        address: "123 Rizal St",
      });
    });

    it("omits subscription fields entirely for a non-subscription enrollment", async () => {
      const captured: { body: Record<string, unknown> | null } = {
        body: null,
      };
      server.use(
        http.post(`${API}/enrollment`, async ({ request }) => {
          captured.body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json(
            {
              id: 11,
              full_name: "Carlo Mendoza",
              student_number: null,
              student_type: "non_subscription",
              enrollment_date: "2026-08-15",
              qr_code: "SB-TestQrCode456",
              subscription_period: null,
            },
            { status: 201 },
          );
        }),
      );

      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await screen.findByRole("button", { name: /submit enrollment/i });

      await user.click(screen.getByText("Non-Subscription"));
      // Subscription Period section never renders for this type.
      expect(
        screen.queryByRole("heading", { name: "Subscription Period" }),
      ).not.toBeInTheDocument();

      await user.type(screen.getByLabelText(/first name/i), "Carlo");
      await user.type(screen.getByLabelText(/last name/i), "Mendoza");
      await user.type(screen.getByLabelText(/birthday/i), "2015-03-14");
      const fullNameInputs = screen.getAllByLabelText(/full name/i);
      await user.type(fullNameInputs[0], "Ana Mendoza");
      await user.type(
        document.getElementById("contact-0-phone")!,
        "09171234567",
      );
      await user.type(
        document.getElementById("contact-0-address")!,
        "123 Rizal St",
      );
      const relCombo = screen.getAllByRole("combobox", {
        name: /relationship/i,
      })[0];
      await userEvent.selectOptions(relCombo, "Mother");
      const gradeCombo = screen.getByRole("combobox", {
        name: /grade level/i,
      });
      await userEvent.selectOptions(gradeCombo, "Grade 3");
      const checkboxes = screen.getAllByRole("checkbox");
      for (const cb of checkboxes) await user.click(cb);
      await user.type(screen.getByLabelText(/your signature/i), "Ana Mendoza");
      await user.click(
        screen.getByRole("button", { name: /submit enrollment/i }),
      );

      await screen.findByText(/enrollment successful/i);
      expect(captured.body?.student_type).toBe("non_subscription");
      expect(captured.body).not.toHaveProperty("subscription_start_month");
      expect(captured.body).not.toHaveProperty("subscription_start_year");
      expect(captured.body).not.toHaveProperty("subscription_end_month");
      expect(captured.body).not.toHaveProperty("subscription_end_year");
    });

    it("never refetches the form data after a submission attempt", async () => {
      let getEnrollmentCalls = 0;
      server.use(
        http.get(`${API}/enrollment`, () => {
          getEnrollmentCalls += 1;
          return HttpResponse.json({
            branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
            grade_levels: ["Grade 3"],
            school_month_defaults: {},
          });
        }),
      );

      const user = userEvent.setup();
      render(<EnrollmentPage />);
      const submitBtn = await screen.findByRole("button", {
        name: /submit enrollment/i,
      });
      await user.click(submitBtn);
      await screen.findByText(/first name is required/i);

      expect(getEnrollmentCalls).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  describe("actions", () => {
    it("requires a start and end month before submitting a subscription enrollment, without calling the API", async () => {
      let postCalls = 0;
      server.use(
        http.post(`${API}/enrollment`, () => {
          postCalls += 1;
          return HttpResponse.json({}, { status: 201 });
        }),
      );

      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await screen.findByRole("button", { name: /submit enrollment/i });
      await user.click(screen.getByText("Subscription"));

      await user.type(screen.getByLabelText(/first name/i), "Maria");
      await user.type(screen.getByLabelText(/last name/i), "Santos");
      await user.click(
        screen.getByRole("button", { name: /submit enrollment/i }),
      );

      expect(
        await screen.findByText(
          /start month is required for subscription students/i,
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/end month is required for subscription students/i),
      ).toBeInTheDocument();
      expect(postCalls).toBe(0);
    });

    it("shows the backend's end-before-start message on the End Month field", async () => {
      server.use(
        http.post(`${API}/enrollment`, () =>
          HttpResponse.json(
            {
              errors: {
                subscription_end_month: [
                  "End month must be after start month.",
                ],
              },
            },
            { status: 422 },
          ),
        ),
      );

      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await screen.findByRole("button", { name: /submit enrollment/i });
      await user.click(screen.getByText("Subscription"));

      const startMonthSelect = await screen.findByLabelText(/start month/i);
      await userEvent.selectOptions(startMonthSelect, "december");
      const endMonthSelect = screen.getByLabelText(/end month/i);
      await userEvent.selectOptions(endMonthSelect, "june");

      // The client's own inline preview already flags this range as invalid…
      expect(
        screen.getByText(/end date must be on or after start date/i),
      ).toBeInTheDocument();

      // …but the client doesn't block submission; the backend 422 does the rest.
      await user.type(screen.getByLabelText(/first name/i), "Maria");
      await user.type(screen.getByLabelText(/last name/i), "Santos");
      await user.type(screen.getByLabelText(/birthday/i), "2015-03-14");
      const fullNameInputs = screen.getAllByLabelText(/full name/i);
      await user.type(fullNameInputs[0], "Ana Santos");
      await user.type(
        document.getElementById("contact-0-phone")!,
        "09171234567",
      );
      await user.type(
        document.getElementById("contact-0-address")!,
        "123 Rizal St",
      );
      const relCombo = screen.getAllByRole("combobox", {
        name: /relationship/i,
      })[0];
      await userEvent.selectOptions(relCombo, "Mother");
      const gradeCombo = screen.getByRole("combobox", {
        name: /grade level/i,
      });
      await userEvent.selectOptions(gradeCombo, "Grade 3");
      const checkboxes = screen.getAllByRole("checkbox");
      for (const cb of checkboxes) await user.click(cb);
      await user.type(screen.getByLabelText(/your signature/i), "Ana Santos");
      await user.click(
        screen.getByRole("button", { name: /submit enrollment/i }),
      );

      expect(
        await screen.findByText(/end month must be after start month/i),
      ).toBeInTheDocument();
      // The generic error paragraph is suppressed once field errors exist.
      expect(
        screen.queryByText(/an error occurred\. please try again\./i),
      ).not.toBeInTheDocument();
    });

    it("rejects a malformed PH mobile number", async () => {
      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await screen.findByRole("button", { name: /submit enrollment/i });

      await user.type(screen.getByLabelText(/first name/i), "Maria");
      await user.type(screen.getByLabelText(/last name/i), "Santos");
      await user.type(screen.getByLabelText(/birthday/i), "2015-03-14");
      const fullNameInputs = screen.getAllByLabelText(/full name/i);
      await user.type(fullNameInputs[0], "Ana Santos");
      await user.type(document.getElementById("contact-0-phone")!, "12345");
      await user.type(
        document.getElementById("contact-0-address")!,
        "123 Rizal St",
      );
      await user.click(
        screen.getByRole("button", { name: /submit enrollment/i }),
      );

      expect(
        await screen.findByText(/enter a valid ph mobile number/i),
      ).toBeInTheDocument();
    });

    it("rejects a birthday outside the 2–20 year age range, pinned to a fixed clock (H10)", async () => {
      jest.useFakeTimers({
        now: new Date("2026-08-15T04:00:00Z"),
        doNotFake: DO_NOT_FAKE,
      });
      try {
        const user = userEvent.setup();
        render(<EnrollmentPage />);
        await screen.findByRole("button", { name: /submit enrollment/i });

        await user.type(screen.getByLabelText(/first name/i), "Maria");
        await user.type(screen.getByLabelText(/last name/i), "Santos");
        // Born 2026-07-01: under 2 years old at the pinned clock.
        await user.type(screen.getByLabelText(/birthday/i), "2026-07-01");
        await user.click(
          screen.getByRole("button", { name: /submit enrollment/i }),
        );

        expect(
          await screen.findByText(
            /please enter a valid birthday \(student must be 2–20 years old\)/i,
          ),
        ).toBeInTheDocument();
      } finally {
        jest.useRealTimers();
      }
    });

    it("adds up to three contacts, hides the add button at the limit, and removes a non-primary contact", async () => {
      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await screen.findByRole("button", { name: /submit enrollment/i });

      const addBtn = screen.getByRole("button", {
        name: /add another contact/i,
      });
      await user.click(addBtn);
      await user.click(
        screen.getByRole("button", { name: /add another contact/i }),
      );

      expect(screen.getAllByLabelText(/^full name/i)).toHaveLength(3);
      expect(
        screen.queryByRole("button", { name: /add another contact/i }),
      ).not.toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: /remove contact 3/i }),
      );
      expect(screen.getAllByLabelText(/^full name/i)).toHaveLength(2);
      expect(
        screen.getByRole("button", { name: /add another contact/i }),
      ).toBeInTheDocument();
    });

    it("calls window.print when Print QR Code is clicked on the success screen", async () => {
      const printSpy = jest
        .spyOn(window, "print")
        .mockImplementation(() => undefined);
      try {
        const user = userEvent.setup();
        render(<EnrollmentPage />);
        await fillAndSubmitForm(user);
        await screen.findByText(/enrollment successful/i);

        await user.click(
          screen.getByRole("button", { name: /print qr code/i }),
        );
        expect(printSpy).toHaveBeenCalledTimes(1);
      } finally {
        printSpy.mockRestore();
      }
    });
  });

  // ---------------------------------------------------------------------------
  // Enum values (H28): every SchoolMonth-driven range the page computes
  // ---------------------------------------------------------------------------

  describe("subscription month range (SchoolMonth, H28)", () => {
    it("counts a single-month subscription as singular", async () => {
      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await screen.findByRole("button", { name: /submit enrollment/i });
      await user.click(screen.getByText("Subscription"));

      const startMonthSelect = await screen.findByLabelText(/start month/i);
      await userEvent.selectOptions(startMonthSelect, "june");
      const endMonthSelect = screen.getByLabelText(/end month/i);
      await userEvent.selectOptions(endMonthSelect, "june");

      expect(screen.getByText("1")).toBeInTheDocument();
      expect(screen.getByText(/month from/i)).toBeInTheDocument();
      expect(screen.queryByText(/months from/i)).not.toBeInTheDocument();
    });

    it("counts a range that wraps across the academic year boundary (Jan–Mar belong to the prior school year)", async () => {
      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await screen.findByRole("button", { name: /submit enrollment/i });
      await user.click(screen.getByText("Subscription"));

      const startMonthSelect = await screen.findByLabelText(/start month/i);
      await userEvent.selectOptions(startMonthSelect, "october");
      const startYearInput = screen.getByLabelText(/start year/i);
      await user.clear(startYearInput);
      await user.type(startYearInput, "2026");

      const endMonthSelect = screen.getByLabelText(/end month/i);
      await userEvent.selectOptions(endMonthSelect, "february");
      const endYearInput = screen.getByLabelText(/end year/i);
      await user.clear(endYearInput);
      await user.type(endYearInput, "2027");

      expect(screen.getByText("5")).toBeInTheDocument();
      expect(screen.getByText(/months from/i)).toBeInTheDocument();
      expectRenderFixture("subscription-period-wrap");
    });

    it("shows a negative-range warning instead of a count when the end precedes the start", async () => {
      const user = userEvent.setup();
      render(<EnrollmentPage />);
      await screen.findByRole("button", { name: /submit enrollment/i });
      await user.click(screen.getByText("Subscription"));

      const startMonthSelect = await screen.findByLabelText(/start month/i);
      await userEvent.selectOptions(startMonthSelect, "december");
      const endMonthSelect = screen.getByLabelText(/end month/i);
      await userEvent.selectOptions(endMonthSelect, "june");

      expect(
        screen.getByText(/end date must be on or after start date/i),
      ).toBeInTheDocument();
      expect(screen.queryByText(/months from/i)).not.toBeInTheDocument();
    });
  });

  // ---------------------------------------------------------------------------
  // Appendix A: loading.tsx (no other test loads this file)
  // ---------------------------------------------------------------------------

  describe("loading.tsx", () => {
    it("renders the route-level loading skeleton without throwing", () => {
      render(<EnrollmentLoading />);
      expect(document.querySelector(".animate-pulse")).not.toBeNull();
    });
  });
});
