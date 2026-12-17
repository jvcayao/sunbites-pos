import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { useAuthStore, type AuthState } from "@/lib/store/auth";

import BranchPage from "./page";

import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError, AuthUser, Branch } from "@/types/auth";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

// Preserve getState/setState so apiClient can read the store while mocking the hook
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
const mockSetActiveBranch = jest.fn();

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const assignedBranch: Branch = {
  id: 99,
  name: "Assigned Branch",
  slug: "assigned-branch",
};

const adminUser: AuthUser = {
  id: 1,
  first_name: "Admin",
  last_name: "User",
  email: "admin@sunbites.test",
  roles: ["admin"],
  branches: [assignedBranch],
};

function mockAuthState(overrides: Partial<AuthState>) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      user: adminUser,
      activeBranch: null,
      setActiveBranch: mockSetActiveBranch,
      ...overrides,
    } as AuthState),
  );
}

beforeEach(() => {
  mockPush.mockClear();
  mockSetActiveBranch.mockClear();
  mockAuthState({});
});

describe("BranchPage", () => {
  it("redirects to /login and renders nothing when there is no authenticated user", async () => {
    mockAuthState({ user: null });

    render(<BranchPage />);

    expect(screen.queryByText("Select a branch")).not.toBeInTheDocument();
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/login"));
    expectRenderFixture("no-user-redirect");
  });

  it("shows the admin's own assigned branch before the full /branches list resolves, then replaces it", async () => {
    render(<BranchPage />);

    // Before the admin-only GET /branches query resolves, the fallback is the
    // user's own assigned branch from the login payload, not the full list.
    expect(screen.getByText("Assigned Branch")).toBeInTheDocument();
    expect(screen.queryByText("South Branch")).not.toBeInTheDocument();
    expectRenderFixture("admin-prefetch-fallback");

    expect(await screen.findByText("Main Branch")).toBeInTheDocument();
    expect(screen.getByText("South Branch")).toBeInTheDocument();
    expect(screen.queryByText("Assigned Branch")).not.toBeInTheDocument();
    expectRenderFixture("admin-loaded-full-list");
  });

  it("does not request /branches for a non-admin user and shows only their assigned branches", async () => {
    let hits = 0;
    server.use(
      http.get(`${API}/branches`, () => {
        hits += 1;
        return HttpResponse.json([]);
      }),
    );
    mockAuthState({
      user: {
        ...adminUser,
        roles: ["manager"],
        branches: [
          { id: 10, name: "North Branch", slug: "north-branch" },
          { id: 11, name: "East Branch", slug: "east-branch" },
        ],
      },
    });

    render(<BranchPage />);

    expect(screen.getByText("North Branch")).toBeInTheDocument();
    expect(screen.getByText("East Branch")).toBeInTheDocument();
    expect(hits).toBe(0);
    expectRenderFixture("non-admin-assigned-branches");
  });

  it("renders an empty grid with no message when the user has no assigned branches", () => {
    mockAuthState({
      user: { ...adminUser, roles: ["cashier"], branches: [] },
    });

    render(<BranchPage />);

    expect(screen.getByText("Select a branch")).toBeInTheDocument();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expectRenderFixture("empty-no-assigned-branches");
  });

  it("silently keeps the fallback list when the admin-only /branches query fails", async () => {
    let hits = 0;
    server.use(
      http.get(`${API}/branches`, () => {
        hits += 1;
        return HttpResponse.json(
          { message: "Server error" } satisfies ApiError,
          { status: 500 },
        );
      }),
    );
    mockAuthState({
      user: {
        ...adminUser,
        branches: [{ id: 5, name: "Only Branch", slug: "only-branch" }],
      },
    });

    render(<BranchPage />);

    await waitFor(() => expect(hits).toBe(1));
    expect(screen.getByText("Only Branch")).toBeInTheDocument();
    expect(screen.queryByText(/error/i)).not.toBeInTheDocument();
    expect(screen.queryByText("South Branch")).not.toBeInTheDocument();
    expectRenderFixture("admin-query-error-silent-fallback");
  });

  it("selects a branch: sends branch_id and from_branch_id, stores it, and redirects a non-cashier role to /dashboard", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/auth/branch`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          id: 10,
          name: "North Branch",
          slug: "north-branch",
        });
      }),
    );
    mockAuthState({
      user: {
        ...adminUser,
        roles: ["manager"],
        branches: [{ id: 10, name: "North Branch", slug: "north-branch" }],
      },
      activeBranch: { id: 7, name: "Old Branch", slug: "old-branch" },
    });

    const user = userEvent.setup();
    render(<BranchPage />);

    await user.click(screen.getByRole("button", { name: /North Branch/ }));

    await waitFor(() =>
      expect(mockSetActiveBranch).toHaveBeenCalledWith({
        id: 10,
        name: "North Branch",
        slug: "north-branch",
      }),
    );
    expect(captured.body).toEqual({ branch_id: 10, from_branch_id: 7 });
    expect(mockPush).toHaveBeenCalledWith("/dashboard");
  });

  it("redirects a cashier to /pos after selecting a branch", async () => {
    server.use(
      http.post(`${API}/auth/branch`, () =>
        HttpResponse.json({
          id: 10,
          name: "North Branch",
          slug: "north-branch",
        }),
      ),
    );
    mockAuthState({
      user: {
        ...adminUser,
        roles: ["cashier"],
        branches: [{ id: 10, name: "North Branch", slug: "north-branch" }],
      },
    });

    const user = userEvent.setup();
    render(<BranchPage />);

    await user.click(screen.getByRole("button", { name: /North Branch/ }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/pos"));
  });

  it("still stores the branch and redirects even when POST /auth/branch fails", async () => {
    server.use(
      http.post(`${API}/auth/branch`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );
    mockAuthState({
      user: {
        ...adminUser,
        roles: ["manager"],
        branches: [{ id: 10, name: "North Branch", slug: "north-branch" }],
      },
    });

    const user = userEvent.setup();
    render(<BranchPage />);

    await user.click(screen.getByRole("button", { name: /North Branch/ }));

    await waitFor(() =>
      expect(mockSetActiveBranch).toHaveBeenCalledWith({
        id: 10,
        name: "North Branch",
        slug: "north-branch",
      }),
    );
    expect(mockPush).toHaveBeenCalledWith("/dashboard");
  });
});
