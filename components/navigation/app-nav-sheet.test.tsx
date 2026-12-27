import { render, screen, waitFor, within } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";

import { server } from "@/__tests__/mocks/server";
import { useAuthStore, type AuthState } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import { AppNavSheet } from "./app-nav-sheet";

import type { PaginatedPreRegistrations } from "@/types/pre-registration";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: mockPush }),
}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img {...props} />
  ),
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

const mockBranch = { id: 1, name: "Antipolo Branch", slug: "antipolo-branch" };

function makeAuthState(roles: string[]): AuthState {
  return {
    token: "test-token",
    user: {
      id: 1,
      first_name: "Jhersonn",
      last_name: "Cayao",
      email: "jhersonn@test.com",
      roles,
      branches: [{ id: 1, name: "Antipolo Branch", slug: "antipolo-branch" }],
    },
    activeBranch: mockBranch,
    login: jest.fn(),
    logout: jest.fn(),
    setActiveBranch: jest.fn(),
  };
}

beforeEach(() => {
  mockPush.mockClear();
  mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
    sel(makeAuthState(["admin"])),
  );

  server.use(
    http.get(`${API}/pre-registrations`, () =>
      HttpResponse.json({
        data: [],
        meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
      } satisfies PaginatedPreRegistrations),
    ),
    http.post(`${API}/auth/logout`, () => HttpResponse.json({})),
  );
});

describe("AppNavSheet", () => {
  it("renders nav sheet with brand header when open", () => {
    render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);
    expect(screen.getByText("Sunbites")).toBeInTheDocument();
    expect(screen.getByText("Your healthy kitchen")).toBeInTheDocument();
    expect(screen.getByText("Antipolo Branch")).toBeInTheDocument();
    expectRenderFixture("admin-open");
  });

  it("renders all main nav items", () => {
    render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);
    expect(
      screen.getByRole("link", { name: /dashboard/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /enrollment/i }),
    ).toBeInTheDocument();
    // Scope to the Main group to distinguish it from the Reports "Students" link
    const mainSection = screen.getByText("Main").closest("div");
    expect(
      within(mainSection!).getByRole("link", { name: /students/i }),
    ).toBeInTheDocument();
  });

  it("renders all reports nav items for admin", () => {
    render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);
    expect(screen.getByRole("link", { name: /sales/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /wallet/i })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /activity log/i }),
    ).toBeInTheDocument();
  });

  it("calls onOpenChange(false) when a nav link is clicked", async () => {
    const onOpenChange = jest.fn();
    render(<AppNavSheet open={true} onOpenChange={onOpenChange} />);
    await userEvent.click(screen.getByRole("link", { name: /dashboard/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("renders logout button", () => {
    render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);
    expect(
      screen.getByRole("button", { name: /log out/i }),
    ).toBeInTheDocument();
  });

  it("hides Credits and Activity Log from supervisor", () => {
    mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
      sel(makeAuthState(["supervisor"])),
    );

    render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

    expect(
      screen.queryByRole("link", { name: /credit history/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /credit outstanding/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /activity log/i }),
    ).not.toBeInTheDocument();
  });

  it("hides System Settings and Users from non-admin", () => {
    mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
      sel(makeAuthState(["manager"])),
    );

    render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

    expect(
      screen.queryByRole("link", { name: /system settings/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /users/i }),
    ).not.toBeInTheDocument();
  });

  it("treats a null user as having no roles (the `user?.roles... ?? false` fallback)", () => {
    mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
      sel({ ...makeAuthState([]), user: null }),
    );

    render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

    // every role-gated item is hidden, same as for an authenticated role with no matching gate
    expect(
      screen.queryByRole("link", { name: /reminders/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /announcements/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /pre-registrations/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^users$/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /system settings/i }),
    ).not.toBeInTheDocument();
  });

  describe("reportsNavFiltered (Appendix B.3 nav.reports-all / nav.reports-supervisor)", () => {
    const ALL_REPORT_LABELS = [
      "Analytics",
      "Sales",
      "Students",
      "Wallet",
      "Inventory",
      "Daily Summary",
      "Billing",
      "Credit Outstanding",
      "Credit History",
      "Subscription",
      "Activity Log",
    ];
    const SUPERVISOR_LABELS = [
      "Sales",
      "Students",
      "Inventory",
      "Billing",
      "Subscription",
    ];
    const ADMIN_MANAGER_ONLY_LABELS = [
      "Analytics",
      "Wallet",
      "Daily Summary",
      "Credit Outstanding",
      "Credit History",
      "Activity Log",
    ];

    it("shows the full reports nav to admin (today's default role in beforeEach)", () => {
      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      const reportsSection = screen.getByText("Reports").closest("div")!;
      ALL_REPORT_LABELS.forEach((label) => {
        expect(
          within(reportsSection).getByRole("link", {
            name: new RegExp(`^${label}$`, "i"),
          }),
        ).toBeInTheDocument();
      });
    });

    it("shows the full reports nav to manager, identical to admin", () => {
      mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
        sel(makeAuthState(["manager"])),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      const reportsSection = screen.getByText("Reports").closest("div")!;
      ALL_REPORT_LABELS.forEach((label) => {
        expect(
          within(reportsSection).getByRole("link", {
            name: new RegExp(`^${label}$`, "i"),
          }),
        ).toBeInTheDocument();
      });
      expectRenderFixture("manager-full-reports");
    });

    it("shows supervisor exactly the 5 SUPERVISOR_ALLOWED_REPORTS hrefs, not more and not fewer", () => {
      mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
        sel(makeAuthState(["supervisor"])),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      const reportsSection = screen.getByText("Reports").closest("div")!;
      SUPERVISOR_LABELS.forEach((label) => {
        expect(
          within(reportsSection).getByRole("link", {
            name: new RegExp(`^${label}$`, "i"),
          }),
        ).toBeInTheDocument();
      });
      ADMIN_MANAGER_ONLY_LABELS.forEach((label) => {
        expect(
          within(reportsSection).queryByRole("link", {
            name: new RegExp(`^${label}$`, "i"),
          }),
        ).not.toBeInTheDocument();
      });
      // exactly 5 links in the Reports group for supervisor, confirming the
      // filter doesn't let through anything beyond SUPERVISOR_ALLOWED_REPORTS
      expect(within(reportsSection).getAllByRole("link")).toHaveLength(5);
      expectRenderFixture("supervisor-reports");
    });

    it("shows a plain staff role (cashier) no reports at all (F-30: cashier isn't supervisor, so none of the backend-403'd report routes should appear)", () => {
      mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
        sel(makeAuthState(["cashier"])),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      const reportsSection = screen.getByText("Reports").closest("div")!;
      expect(within(reportsSection).queryAllByRole("link")).toHaveLength(0);
      expectRenderFixture("cashier-reports");
    });
  });

  describe("referencesNavFiltered (Appendix B.3 nav.users / nav.system-settings)", () => {
    it("shows System Settings and Users to admin", () => {
      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      expect(
        screen.getByRole("link", { name: /system settings/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: /^users$/i }),
      ).toBeInTheDocument();
    });

    it(
      "hides nav.users and Branches from a manager, who still sees Parents " +
        "(Appendix B.3 'nav.users' row is hidden from m; 'references.branches' " +
        "is admin-only; 'nav.parents'/F-10 is admin|manager, matching the " +
        "backend's GET references/parents role gate)",
      () => {
        mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
          sel(makeAuthState(["manager"])),
        );

        render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

        expect(
          screen.queryByRole("link", { name: /^users$/i }),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByRole("link", { name: /system settings/i }),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByRole("link", { name: /branches/i }),
        ).not.toBeInTheDocument();
        expect(
          screen.getByRole("link", { name: /parents/i }),
        ).toBeInTheDocument();
        expectRenderFixture("manager-no-users-no-system-settings");
      },
    );

    it("hides nav.users and System Settings together for supervisor too (same non-admin branch)", () => {
      mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
        sel(makeAuthState(["supervisor"])),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      expect(
        screen.queryByRole("link", { name: /^users$/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: /system settings/i }),
      ).not.toBeInTheDocument();
    });

    it("hides Parents, Branches and Subscription Config from a supervisor (F-10/F-14: none of these routes allow supervisor on the backend)", () => {
      mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
        sel(makeAuthState(["supervisor"])),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      expect(
        screen.queryByRole("link", { name: /parents/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: /branches/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: /subscription config/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe("pendingPreRegCount (Appendix B.3 nav.pre-registrations badge)", () => {
    it("never requests /pre-registrations and hides the nav link for a role without pre-registration access", () => {
      let hits = 0;
      server.use(
        http.get(`${API}/pre-registrations`, () => {
          hits += 1;
          return HttpResponse.json({
            data: [],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
          } satisfies PaginatedPreRegistrations);
        }),
      );
      mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
        sel(makeAuthState(["cashier"])),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      expect(
        screen.queryByRole("link", { name: /pre-registrations/i }),
      ).not.toBeInTheDocument();
      expect(hits).toBe(0);
    });

    it("requests /pre-registrations exactly once for a role with access and shows the badge", async () => {
      let hits = 0;
      server.use(
        http.get(`${API}/pre-registrations`, () => {
          hits += 1;
          return HttpResponse.json({
            data: [],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 7 },
          } satisfies PaginatedPreRegistrations);
        }),
      );
      mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
        sel(makeAuthState(["supervisor"])),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      expect(await screen.findByText("7")).toBeInTheDocument();
      expect(hits).toBe(1);
    });

    it("caps the badge at 99+ when the pending total exceeds 99", async () => {
      server.use(
        http.get(`${API}/pre-registrations`, () =>
          HttpResponse.json({
            data: [],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 150 },
          } satisfies PaginatedPreRegistrations),
        ),
      );
      mockUseAuthStore.mockImplementation((sel: (s: AuthState) => unknown) =>
        sel(makeAuthState(["supervisor"])),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);

      expect(await screen.findByText("99+")).toBeInTheDocument();
      expectRenderFixture("pre-registrations-badge-99-plus");
    });
  });

  describe("handleLogout (lines 140-147: previously never invoked by any test)", () => {
    it("calls authApi.logout, then clears the session locally and redirects to /login when the API call succeeds", async () => {
      let logoutHits = 0;
      server.use(
        http.post(`${API}/auth/logout`, () => {
          logoutHits += 1;
          return HttpResponse.json({});
        }),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);
      await userEvent.click(screen.getByRole("button", { name: /log out/i }));

      await waitFor(() => expect(logoutHits).toBe(1));
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/login"));
    });

    it("still clears the session locally and redirects to /login when the logout API call fails (the catch block)", async () => {
      let logoutHits = 0;
      server.use(
        http.post(`${API}/auth/logout`, () => {
          logoutHits += 1;
          return HttpResponse.json(
            { message: "Server error" },
            { status: 500 },
          );
        }),
      );

      render(<AppNavSheet open={true} onOpenChange={jest.fn()} />);
      await userEvent.click(screen.getByRole("button", { name: /log out/i }));

      await waitFor(() => expect(logoutHits).toBe(1));
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/login"));
    });
  });
});
