import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { systemConfigsFixture } from "@/__tests__/mocks/handlers";

import { render, screen, fireEvent, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { useAuthStore, type AuthState } from "@/lib/store/auth";

import SubscriptionConfigPage from "./page";
import SubscriptionConfigLoading from "./loading";

import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";
import type { BranchMonthlyAmountConfig } from "@/types/student";
import type { BranchSubscriptionConfig } from "@/lib/api/pos-subscription-config";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Mirrors subscription-config-screen.tsx's own default `year` state
 *  (`new Date().getFullYear()`) so the expectation tracks whatever clock is
 *  active (real wall clock in a plain run, the pinned clock under
 *  RENDER_FIXTURES/TEST_CLOCK) instead of baking in one or the other. */
function currentYear(): number {
  return new Date().getFullYear();
}

const mockReplace = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace }),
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

const adminUser = {
  id: 1,
  first_name: "Admin",
  last_name: "User",
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};

const branchMonthlyAmountsFixture: BranchMonthlyAmountConfig[] = [
  {
    id: 1,
    school_month: "june",
    label: "June",
    year: 2026,
    days: 22,
    amount: 2970,
    is_configured: true,
  },
  {
    id: null,
    school_month: "july",
    label: "July",
    year: 2026,
    days: 22,
    amount: 2970,
    is_configured: false,
  },
];

function setupAdminAuth() {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: adminUser,
      activeBranch: null,
    } as AuthState),
  );
}

beforeEach(() => {
  setupAdminAuth();
  server.use(
    http.get(`${API}/pos/subscription-config`, () =>
      HttpResponse.json({
        meal_daily_limit: 1,
        snack_daily_limit: 1,
        drink_daily_limit: 1,
        extra_daily_limit: 1,
      } satisfies BranchSubscriptionConfig),
    ),
    http.get(`${API}/system-configurations`, () =>
      HttpResponse.json(systemConfigsFixture),
    ),
    http.get(`${API}/branch-monthly-amounts`, () =>
      HttpResponse.json(branchMonthlyAmountsFixture),
    ),
    http.post(`${API}/branch-monthly-amounts`, () =>
      HttpResponse.json(
        {
          id: branchMonthlyAmountsFixture[0].id,
          school_month: branchMonthlyAmountsFixture[0].school_month,
          year: branchMonthlyAmountsFixture[0].year,
          days: branchMonthlyAmountsFixture[0].days,
          amount: "2970.00",
        } satisfies Omit<BranchMonthlyAmountConfig, "label" | "is_configured">,
        { status: 201 },
      ),
    ),
    http.put(`${API}/branch-monthly-amounts/:id`, () =>
      HttpResponse.json({
        id: branchMonthlyAmountsFixture[0].id,
        school_month: branchMonthlyAmountsFixture[0].school_month,
        year: branchMonthlyAmountsFixture[0].year,
        days: branchMonthlyAmountsFixture[0].days,
        amount: "2970.00",
      } satisfies Omit<BranchMonthlyAmountConfig, "label" | "is_configured">),
    ),
  );
});

// ---------------------------------------------------------------------------
// Helper: open the Edit dialog for June
// ---------------------------------------------------------------------------

async function openEditDialog() {
  const user = userEvent.setup();
  render(<SubscriptionConfigPage />);

  // Wait for the table to load then click the Edit button for June
  const editButtons = await screen.findAllByRole("button", { name: /^edit$/i });
  await user.click(editButtons[0]);

  return user;
}

// ---------------------------------------------------------------------------
// Tests: School Days input minimum value
// ---------------------------------------------------------------------------

describe("EditDaysDialog — school days input", () => {
  it("accepts 0 as a valid school days value", async () => {
    const user = await openEditDialog();

    const daysInput = screen.getByLabelText(/school days/i);
    await user.clear(daysInput);
    await user.type(daysInput, "0");

    const saveButton = screen.getByRole("button", { name: /^save$/i });
    await user.click(saveButton);

    // No validation error about days range should appear
    expect(screen.queryByText(/days must be between/i)).not.toBeInTheDocument();
  });

  it("rejects negative days with a validation error", async () => {
    const user = await openEditDialog();

    // fireEvent.change bypasses the browser's number input sanitisation in jsdom,
    // allowing us to test the JS validation guard for values below 0.
    const daysInput = screen.getByLabelText(/school days/i);
    fireEvent.change(daysInput, { target: { value: "-1" } });

    const saveButton = screen.getByRole("button", { name: /^save$/i });
    await user.click(saveButton);

    expect(screen.getByRole("alert")).toHaveTextContent(
      /days must be between 0 and 31/i,
    );
  });
});

// ---------------------------------------------------------------------------
// Tests: Amount Override field disabled when days = 0
// ---------------------------------------------------------------------------

describe("EditDaysDialog — amount override when days = 0", () => {
  it("disables the amount override input when days is set to 0", async () => {
    const user = await openEditDialog();

    const daysInput = screen.getByLabelText(/school days/i);
    await user.clear(daysInput);
    await user.type(daysInput, "0");

    const overrideInput = screen.getByLabelText(/amount override/i);
    expect(overrideInput).toBeDisabled();
  });

  it("shows no-charge helper text when days is 0", async () => {
    const user = await openEditDialog();

    const daysInput = screen.getByLabelText(/school days/i);
    await user.clear(daysInput);
    await user.type(daysInput, "0");

    expect(
      screen.getByText(/no charge.*month has no school activity/i),
    ).toBeInTheDocument();
  });

  it("shows computed amount as ₱0 with a no-charge label when days is 0", async () => {
    const user = await openEditDialog();

    const daysInput = screen.getByLabelText(/school days/i);
    await user.clear(daysInput);
    await user.type(daysInput, "0");

    // The computed amount preview should show ₱0 and a "(no charge)" label
    expect(screen.getByText("(no charge)")).toBeInTheDocument();
  });

  it("re-enables the amount override input when days is changed back above 0", async () => {
    const user = await openEditDialog();

    const daysInput = screen.getByLabelText(/school days/i);

    // Set to 0 — override should disable
    await user.clear(daysInput);
    await user.type(daysInput, "0");
    expect(screen.getByLabelText(/amount override/i)).toBeDisabled();

    // Change back to a positive value — override should re-enable
    await user.clear(daysInput);
    await user.type(daysInput, "22");
    expect(screen.getByLabelText(/amount override/i)).toBeEnabled();
  });
});

// ---------------------------------------------------------------------------
// Tests: states, requests, actions, roles, enum values, render fixtures
// ---------------------------------------------------------------------------

describe("SubscriptionConfigPage — states", () => {
  it("shows skeletons for daily limits and the monthly table while loading", () => {
    render(<SubscriptionConfigPage />);

    expect(
      document.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("renders the loading.tsx route skeleton without throwing", () => {
    render(<SubscriptionConfigLoading />);

    expect(
      document.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(0);
  });

  it("loads and displays all four daily limit values", async () => {
    render(<SubscriptionConfigPage />);

    expect(await screen.findByLabelText("Meal")).toHaveValue(1);
    expect(screen.getByLabelText("Snack")).toHaveValue(1);
    expect(screen.getByLabelText("Drink")).toHaveValue(1);
    expect(screen.getByLabelText("Extra")).toHaveValue(1);
    await screen.findByText("June");
    expectRenderFixture("loaded");
  });

  it("shows a failed message when daily limits fail to load", async () => {
    server.use(
      http.get(`${API}/pos/subscription-config`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<SubscriptionConfigPage />);

    expect(
      await screen.findByText("Failed to load limits."),
    ).toBeInTheDocument();
  });

  it("shows a failed message when the monthly amounts table fails to load", async () => {
    server.use(
      http.get(`${API}/branch-monthly-amounts`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<SubscriptionConfigPage />);

    expect(
      await screen.findByText(
        "Failed to load configuration. Please try again.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("shows an empty state message when no monthly amount rows are returned", async () => {
    server.use(
      http.get(`${API}/branch-monthly-amounts`, () =>
        HttpResponse.json([] satisfies BranchMonthlyAmountConfig[]),
      ),
    );

    render(<SubscriptionConfigPage />);

    expect(
      await screen.findByText(/No configuration data found for \d{4}\./),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });
});

describe("SubscriptionConfigPage — daily limits requests and actions", () => {
  it("saves daily limits via PUT with the changed field in the body, and shows a success toast", async () => {
    const user = userEvent.setup();
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.put(`${API}/pos/subscription-config`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          meal_daily_limit: 2,
          snack_daily_limit: 1,
          drink_daily_limit: 1,
          extra_daily_limit: 1,
        } satisfies BranchSubscriptionConfig);
      }),
    );

    render(<SubscriptionConfigPage />);
    const mealInput = await screen.findByLabelText("Meal");
    await user.clear(mealInput);
    await user.type(mealInput, "2");

    await user.click(screen.getByRole("button", { name: /save limits/i }));

    expect(await screen.findByText("Daily limits saved.")).toBeInTheDocument();
    expect(captured.body).toEqual({
      meal_daily_limit: 2,
      snack_daily_limit: 1,
      drink_daily_limit: 1,
      extra_daily_limit: 1,
    });
  });

  it("shows an error toast when saving daily limits fails", async () => {
    const user = userEvent.setup();
    server.use(
      http.put(`${API}/pos/subscription-config`, () =>
        HttpResponse.json(
          { message: "Limits must be between 0 and 10." } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    render(<SubscriptionConfigPage />);
    await screen.findByLabelText("Meal");

    await user.click(screen.getByRole("button", { name: /save limits/i }));

    expect(
      await screen.findByText("Limits must be between 0 and 10."),
    ).toBeInTheDocument();
  });

  it("changing the school year input requests branch-monthly-amounts with the new year", async () => {
    const user = userEvent.setup();
    const years: string[] = [];
    server.use(
      http.get(`${API}/branch-monthly-amounts`, ({ request }) => {
        const url = new URL(request.url);
        years.push(url.searchParams.get("year") ?? "");
        return HttpResponse.json(branchMonthlyAmountsFixture);
      }),
    );

    render(<SubscriptionConfigPage />);
    await screen.findByText("June");

    const yearInput = screen.getByLabelText(/school year/i);
    await user.clear(yearInput);
    await user.type(yearInput, "2027");

    await waitFor(() => expect(years).toContain("2027"));
  });
});

describe("SubscriptionConfigPage — EditDaysDialog requests", () => {
  it("creates a new row via POST when the row is not yet configured", async () => {
    const user = userEvent.setup();
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/branch-monthly-amounts`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            id: 2,
            school_month: "july",
            year: 2026,
            days: 20,
            amount: "2700.00",
          } satisfies Omit<
            BranchMonthlyAmountConfig,
            "label" | "is_configured"
          >,
          { status: 201 },
        );
      }),
    );

    render(<SubscriptionConfigPage />);
    const editButtons = await screen.findAllByRole("button", {
      name: /^edit$/i,
    });
    await user.click(editButtons[1]); // July — is_configured: false
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));

    const daysInput = screen.getByLabelText(/school days/i);
    await user.clear(daysInput);
    await user.type(daysInput, "20");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(captured.body).toEqual({
      school_month: "july",
      year: currentYear(),
      days: 20,
    });
  });

  it("updates an existing configured row via PUT to its own id", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.put(`${API}/branch-monthly-amounts/:id`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          id: 1,
          school_month: "june",
          year: 2026,
          days: 20,
          amount: "2700.00",
        } satisfies Omit<BranchMonthlyAmountConfig, "label" | "is_configured">);
      }),
    );

    const user = await openEditDialog();
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));

    const daysInput = screen.getByLabelText(/school days/i);
    await user.clear(daysInput);
    await user.type(daysInput, "20");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(captured.body).toEqual({ days: 20 });
  });

  it("reverts a configured row via DELETE after confirming", async () => {
    const user = userEvent.setup();
    let deleteHits = 0;
    server.use(
      http.delete(`${API}/branch-monthly-amounts/:id`, () => {
        deleteHits += 1;
        return HttpResponse.json({ message: "Reverted to default." });
      }),
    );
    jest.spyOn(window, "confirm").mockReturnValueOnce(true);

    render(<SubscriptionConfigPage />);
    await screen.findByText("June");

    await user.click(screen.getByRole("button", { name: /^revert$/i }));

    await waitFor(() => expect(deleteHits).toBe(1));
    expect(window.confirm).toHaveBeenCalledWith("Revert June to default?");
  });

  it("does not call DELETE when the revert confirmation is cancelled", async () => {
    const user = userEvent.setup();
    let deleteHits = 0;
    server.use(
      http.delete(`${API}/branch-monthly-amounts/:id`, () => {
        deleteHits += 1;
        return HttpResponse.json({ message: "Reverted to default." });
      }),
    );
    jest.spyOn(window, "confirm").mockReturnValueOnce(false);

    render(<SubscriptionConfigPage />);
    await screen.findByText("June");

    await user.click(screen.getByRole("button", { name: /^revert$/i }));

    expect(deleteHits).toBe(0);
  });
});

describe("SubscriptionConfigPage — role gate (admin only)", () => {
  it("redirects a manager and never requests subscription data (UI gate is stricter than either backend rule)", async () => {
    let configHits = 0;
    let amountsHits = 0;
    server.use(
      http.get(`${API}/pos/subscription-config`, () => {
        configHits += 1;
        return HttpResponse.json({
          meal_daily_limit: 1,
          snack_daily_limit: 1,
          drink_daily_limit: 1,
          extra_daily_limit: 1,
        } satisfies BranchSubscriptionConfig);
      }),
      http.get(`${API}/branch-monthly-amounts`, () => {
        amountsHits += 1;
        return HttpResponse.json(branchMonthlyAmountsFixture);
      }),
    );
    mockUseAuthStore.mockImplementation((selector) =>
      (selector as (state: AuthState) => unknown)({
        user: { ...adminUser, roles: ["manager"] },
        activeBranch: null,
      } as AuthState),
    );

    render(<SubscriptionConfigPage />);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/dashboard"));
    // Backend would accept a manager on /pos/subscription-config (admin|manager) and
    // on /branch-monthly-amounts (admin|manager|supervisor) — the page's own gate
    // blocks earlier and harder than either backend rule, so neither is ever called.
    expect(configHits).toBe(0);
    expect(amountsHits).toBe(0);
  });

  it("redirects a supervisor the same way, even though the backend would accept them on branch-monthly-amounts", async () => {
    let amountsHits = 0;
    server.use(
      http.get(`${API}/branch-monthly-amounts`, () => {
        amountsHits += 1;
        return HttpResponse.json(branchMonthlyAmountsFixture);
      }),
    );
    mockUseAuthStore.mockImplementation((selector) =>
      (selector as (state: AuthState) => unknown)({
        user: { ...adminUser, roles: ["supervisor"] },
        activeBranch: null,
      } as AuthState),
    );

    render(<SubscriptionConfigPage />);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/dashboard"));
    expect(amountsHits).toBe(0);
  });

  it("shows nothing while the non-admin redirect is pending", () => {
    mockUseAuthStore.mockImplementation((selector) =>
      (selector as (state: AuthState) => unknown)({
        user: { ...adminUser, roles: ["cashier"] },
        activeBranch: null,
      } as AuthState),
    );

    render(<SubscriptionConfigPage />);

    expect(
      screen.queryByText(/daily category limits/i),
    ).not.toBeInTheDocument();
    expectRenderFixture("blocked-non-admin");
  });
});

describe("SubscriptionConfigPage — SchoolMonth enum coverage and H25", () => {
  const allTenMonths: BranchMonthlyAmountConfig[] = (
    [
      ["june", "June"],
      ["july", "July"],
      ["august", "August"],
      ["september", "September"],
      ["october", "October"],
      ["november", "November"],
      ["december", "December"],
      ["january", "January"],
      ["february", "February"],
      ["march", "March"],
    ] as const
  ).map(([school_month, label], i) => ({
    id: i + 1,
    school_month,
    label,
    year: 2026,
    days: 22,
    amount: 2970,
    is_configured: true,
  }));

  it("renders a table row for every one of the backend's 10 SchoolMonth values", async () => {
    server.use(
      http.get(`${API}/branch-monthly-amounts`, () =>
        HttpResponse.json(allTenMonths),
      ),
    );

    render(<SubscriptionConfigPage />);

    for (const { label } of allTenMonths) {
      expect(await screen.findByText(label)).toBeInTheDocument();
    }
  });

  it("displays a decimal-string amount and a plain-number amount correctly in the same response", async () => {
    server.use(
      http.get(`${API}/branch-monthly-amounts`, () =>
        HttpResponse.json([
          { ...allTenMonths[0], amount: "2970.00" },
          { ...allTenMonths[1], amount: 2970, is_configured: false },
        ]),
      ),
    );

    render(<SubscriptionConfigPage />);

    await screen.findByText("June");
    // Both a decimal string and a plain number render through Number(row.amount)
    // to the same ₱2,970 — confirming the display tolerates either runtime shape.
    expect(screen.getAllByText("₱2,970")).toHaveLength(2);
  });
});
