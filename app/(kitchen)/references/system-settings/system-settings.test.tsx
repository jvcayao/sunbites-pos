import { http, HttpResponse } from "msw";
import userEvent from "@testing-library/user-event";

import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import { server } from "@/__tests__/mocks/server";
import { systemConfigsFixture } from "@/__tests__/mocks/handlers";
import { useAuthStore, type AuthState } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";

import SystemSettingsPage from "./page";

import type { ApiError } from "@/types/auth";
import type { SystemConfiguration } from "@/types/system-configuration";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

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

// Real seeded types (database/seeders/SystemConfigurationSeeder.php): 3 decimal
// currency keys, 2 integer non-currency keys, and 1 boolean toggle. No
// "string"-typed config is ever actually seeded, so this mock sticks to the
// real combinations.
const integerConfigFixture: SystemConfiguration = {
  key: "payment_reminder_days",
  value: "14",
  type: "integer",
  label: "Payment Reminder Days",
  description:
    "Number of days before a payment is due to send a reminder notification to parents.",
};

const booleanConfigFixture: SystemConfiguration = {
  key: "auto_downgrade_subscriptions_enabled",
  value: "0",
  type: "boolean",
  label: "Auto-Downgrade Unpaid Subscriptions",
  description:
    "When enabled, a scheduled job on the 1st of each month downgrades subscription students who have not paid for the new month to non-subscription (wallet-only).",
};

function setupAdminAuth() {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: adminUser,
      activeBranch: null,
    } as AuthState),
  );
}

beforeEach(() => {
  mockReplace.mockClear();
  setupAdminAuth();
  server.use(
    http.get(`${API}/system-configurations`, () =>
      HttpResponse.json(systemConfigsFixture),
    ),
    http.put(`${API}/system-configurations/:key`, () =>
      HttpResponse.json({
        ...systemConfigsFixture[0],
        value: "150",
      } satisfies SystemConfiguration),
    ),
  );
});

describe("SystemSettingsPage — states", () => {
  it("shows a loading skeleton before the configs arrive", () => {
    server.use(
      http.get(`${API}/system-configurations`, () => new Promise(() => {})),
    );
    render(<SystemSettingsPage />);
    expect(
      document.querySelectorAll('[class*="animate-pulse"]').length,
    ).toBeGreaterThan(0);
    expectRenderFixture("loading");
  });

  it("shows the empty state when no configs are returned", async () => {
    server.use(
      http.get(`${API}/system-configurations`, () =>
        HttpResponse.json([] satisfies SystemConfiguration[]),
      ),
    );
    render(<SystemSettingsPage />);
    expect(
      await screen.findByText("No system configurations found."),
    ).toBeInTheDocument();
    expectRenderFixture("empty");
  });

  it("shows the screen's own error text when the list request fails", async () => {
    server.use(
      http.get(`${API}/system-configurations`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    render(<SystemSettingsPage />);
    expect(
      await screen.findByText(
        "Failed to load system settings. Please try again.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("failed");
  });

  it("renders the loaded table", async () => {
    render(<SystemSettingsPage />);
    expect(await screen.findByText("Daily Meal Rate (₱)")).toBeInTheDocument();
    expectRenderFixture("loaded");
  });
});

describe("SystemSettingsPage — value formatting (decimal currency vs integer non-currency)", () => {
  it("formats a decimal currency config with a peso sign and two decimals", async () => {
    render(<SystemSettingsPage />);
    expect(await screen.findByText("₱135.00")).toBeInTheDocument();
  });

  it("formats an integer non-currency config as a plain localized number, no peso sign", async () => {
    server.use(
      http.get(`${API}/system-configurations`, () =>
        HttpResponse.json([
          integerConfigFixture,
        ] satisfies SystemConfiguration[]),
      ),
    );
    render(<SystemSettingsPage />);
    expect(await screen.findByText("14")).toBeInTheDocument();
    expect(screen.queryByText(/₱14/)).not.toBeInTheDocument();
  });

  it("shows an OFF badge for a disabled boolean config, not the raw '0'", async () => {
    server.use(
      http.get(`${API}/system-configurations`, () =>
        HttpResponse.json([
          booleanConfigFixture,
        ] satisfies SystemConfiguration[]),
      ),
    );
    render(<SystemSettingsPage />);
    expect(await screen.findByText("OFF")).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("shows an ON badge for an enabled boolean config, not the raw '1'", async () => {
    server.use(
      http.get(`${API}/system-configurations`, () =>
        HttpResponse.json([
          { ...booleanConfigFixture, value: "1" },
        ] satisfies SystemConfiguration[]),
      ),
    );
    render(<SystemSettingsPage />);
    expect(await screen.findByText("ON")).toBeInTheDocument();
    expect(screen.queryByText("1")).not.toBeInTheDocument();
  });
});

describe("SystemSettingsPage — edit dialog", () => {
  it("opens the edit dialog pre-filled with the current value", async () => {
    const user = userEvent.setup();
    render(<SystemSettingsPage />);
    await screen.findByText("Daily Meal Rate (₱)");

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);

    expect(
      screen.getByRole("heading", { name: "Edit: Daily Meal Rate (₱)" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    expect(screen.getByLabelText(/new value/i)).toHaveValue(135);
    expectRenderFixture("edit-dialog-open");
  });

  it("blocks an empty value without calling the API", async () => {
    let called = false;
    server.use(
      http.put(`${API}/system-configurations/:key`, () => {
        called = true;
        return HttpResponse.json(systemConfigsFixture[0]);
      }),
    );
    const user = userEvent.setup();
    render(<SystemSettingsPage />);
    await screen.findByText("Daily Meal Rate (₱)");
    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));

    const input = screen.getByLabelText(/new value/i);
    await user.clear(input);
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Value is required.",
    );
    expect(called).toBe(false);
  });

  it("blocks a negative value for a decimal/integer config without calling the API", async () => {
    let called = false;
    server.use(
      http.put(`${API}/system-configurations/:key`, () => {
        called = true;
        return HttpResponse.json(systemConfigsFixture[0]);
      }),
    );
    const user = userEvent.setup();
    render(<SystemSettingsPage />);
    await screen.findByText("Daily Meal Rate (₱)");
    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));

    const input = screen.getByLabelText(/new value/i);
    await user.clear(input);
    await user.type(input, "-5");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Value must be 0 or greater.",
    );
    expect(called).toBe(false);
  });

  it("sends the new value in the PUT body for the config's key", async () => {
    let capturedBody: { value: string } | null = null;
    let capturedKey = "";
    server.use(
      http.put(
        `${API}/system-configurations/:key`,
        async ({ request, params }) => {
          capturedKey = params.key as string;
          capturedBody = (await request.json()) as { value: string };
          return HttpResponse.json({
            ...systemConfigsFixture[0],
            value: "150",
          } satisfies SystemConfiguration);
        },
      ),
    );
    const user = userEvent.setup();
    render(<SystemSettingsPage />);
    await screen.findByText("Daily Meal Rate (₱)");
    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));

    const input = screen.getByLabelText(/new value/i);
    await user.clear(input);
    await user.type(input, "150");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedKey).toBe("daily_meal_rate");
    expect(capturedBody).toEqual({ value: "150" });
  });

  it("shows a Saved indicator and re-fires the list request after a successful save", async () => {
    let listHits = 0;
    server.use(
      http.get(`${API}/system-configurations`, () => {
        listHits += 1;
        return HttpResponse.json(systemConfigsFixture);
      }),
      http.put(`${API}/system-configurations/:key`, () =>
        HttpResponse.json({
          ...systemConfigsFixture[0],
          value: "150",
        } satisfies SystemConfiguration),
      ),
    );
    const user = userEvent.setup();
    render(<SystemSettingsPage />);
    await screen.findByText("Daily Meal Rate (₱)");
    const initialListHits = listHits;

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByText("Saved")).toBeInTheDocument();
    await waitFor(() => expect(listHits).toBeGreaterThan(initialListHits));
  });

  it("surfaces the API error message when the save fails", async () => {
    server.use(
      http.put(`${API}/system-configurations/:key`, () =>
        HttpResponse.json(
          { message: "The value must be a whole number." } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    render(<SystemSettingsPage />);
    await screen.findByText("Daily Meal Rate (₱)");
    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByText("The value must be a whole number."),
    ).toBeInTheDocument();
  });

  it("closes the dialog on Cancel without calling the API", async () => {
    let called = false;
    server.use(
      http.put(`${API}/system-configurations/:key`, () => {
        called = true;
        return HttpResponse.json(systemConfigsFixture[0]);
      }),
    );
    const user = userEvent.setup();
    render(<SystemSettingsPage />);
    await screen.findByText("Daily Meal Rate (₱)");
    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(
      screen.queryByRole("heading", { name: "Edit: Daily Meal Rate (₱)" }),
    ).not.toBeInTheDocument();
    expect(called).toBe(false);
  });
});

describe("SystemSettingsPage — edit dialog (boolean config)", () => {
  beforeEach(() => {
    server.use(
      http.get(`${API}/system-configurations`, () =>
        HttpResponse.json([
          booleanConfigFixture,
        ] satisfies SystemConfiguration[]),
      ),
    );
  });

  it("opens with a switch, not a text field, reflecting the current OFF state", async () => {
    const user = userEvent.setup();
    render(<SystemSettingsPage />);
    await screen.findByText("Auto-Downgrade Unpaid Subscriptions");

    await user.click(screen.getByRole("button", { name: "Edit" }));

    expect(
      screen.getByRole("heading", {
        name: "Edit: Auto-Downgrade Unpaid Subscriptions",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/new value/i)).not.toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    const toggle = within(dialog).getByRole("switch");
    expect(toggle).not.toBeChecked();
    expect(within(dialog).getByText("OFF")).toBeInTheDocument();
  });

  it("toggling the switch and saving sends '1' as the value", async () => {
    let capturedBody: { value: string } | null = null;
    server.use(
      http.put(
        `${API}/system-configurations/:key`,
        async ({ request }) => {
          capturedBody = (await request.json()) as { value: string };
          return HttpResponse.json({
            ...booleanConfigFixture,
            value: "1",
          } satisfies SystemConfiguration);
        },
      ),
    );
    const user = userEvent.setup();
    render(<SystemSettingsPage />);
    await screen.findByText("Auto-Downgrade Unpaid Subscriptions");
    await user.click(screen.getByRole("button", { name: "Edit" }));

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("switch"));
    expect(within(dialog).getByText("ON")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toEqual({ value: "1" });
  });
});

describe("SystemSettingsPage — role gate (admin only, matches the backend exactly)", () => {
  it("redirects a non-admin and never requests the config list (nav.system-settings)", async () => {
    let listHits = 0;
    server.use(
      http.get(`${API}/system-configurations`, () => {
        listHits += 1;
        return HttpResponse.json(systemConfigsFixture);
      }),
    );
    mockUseAuthStore.mockImplementation((selector) =>
      (selector as (state: AuthState) => unknown)({
        user: { ...adminUser, roles: ["manager"] },
        activeBranch: null,
      } as AuthState),
    );

    render(<SystemSettingsPage />);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/dashboard"));
    // Unlike subscription-config, the backend's own GET/PUT system-configurations
    // routes are role:admin too (routes/kitchen-api.php:122-128) — the UI gate here
    // matches the backend exactly, there's no stricter-than-the-API gap to prove.
    expect(listHits).toBe(0);
  });

  it("shows nothing while the non-admin redirect is pending", () => {
    mockUseAuthStore.mockImplementation((selector) =>
      (selector as (state: AuthState) => unknown)({
        user: { ...adminUser, roles: ["supervisor"] },
        activeBranch: null,
      } as AuthState),
    );

    render(<SystemSettingsPage />);

    expect(
      screen.queryByText(/configure system-wide business rules/i),
    ).not.toBeInTheDocument();
    expectRenderFixture("blocked-non-admin");
  });

  it("shows the full page for an admin", async () => {
    render(<SystemSettingsPage />);
    expect(
      await screen.findByText(
        "Configure system-wide business rules and rate constants.",
      ),
    ).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
