import { render, screen, cleanup, waitFor } from "@/__tests__/test-utils";

import { useAuthStore, type AuthState } from "@/lib/store/auth";
import KitchenGroupLayout from "./layout";

import { expectRenderFixture } from "@/__tests__/render-fixture";

const mockReplace = jest.fn();
const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => "/dashboard",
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
      persist: actual.useAuthStore.persist,
    }),
  };
});

// Isolates this layout's redirect-gating logic: EchoProvider and KitchenLayout
// are each characterized in their own dedicated test file.
jest.mock("@/components/providers/echo-provider", () => ({
  EchoProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
jest.mock("@/components/layouts/kitchen-layout", () => ({
  KitchenLayout: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

const mockUseAuthStore = jest.mocked(useAuthStore);

const adminUser = {
  id: 1,
  first_name: "Test",
  last_name: "Admin",
  email: "admin@test.com",
  roles: ["admin"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
};

const cashierUser = {
  ...adminUser,
  id: 2,
  roles: ["cashier"] as string[],
};

const branch = { id: 1, name: "Main Branch", slug: "main-branch" };

function setAuthState(state: Partial<AuthState>) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      token: null,
      user: null,
      activeBranch: null,
      ...state,
    } as AuthState),
  );
}

afterEach(() => {
  cleanup();
  mockReplace.mockClear();
  mockPush.mockClear();
});

describe("(kitchen) group layout", () => {
  it("renders nothing and redirects to /login when there is no token", async () => {
    setAuthState({ token: null, user: adminUser, activeBranch: branch });

    const { container } = render(
      <KitchenGroupLayout>
        <div data-testid="kitchen-child">kitchen content</div>
      </KitchenGroupLayout>,
    );

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login"));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("kitchen-child")).not.toBeInTheDocument();
    expect(container.textContent).toBe("");

    expectRenderFixture("kitchen-layout-no-token-renders-null");
  });

  it("renders nothing and redirects to /branch when there is a token but no active branch", async () => {
    setAuthState({ token: "test-token", user: adminUser, activeBranch: null });

    const { container } = render(
      <KitchenGroupLayout>
        <div data-testid="kitchen-child">kitchen content</div>
      </KitchenGroupLayout>,
    );

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/branch"));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("kitchen-child")).not.toBeInTheDocument();
    expect(container.textContent).toBe("");

    expectRenderFixture("kitchen-layout-no-branch-renders-null");
  });

  it("renders nothing and redirects to /pos when the user is a cashier, even with a token and branch", async () => {
    setAuthState({
      token: "test-token",
      user: cashierUser,
      activeBranch: branch,
    });

    const { container } = render(
      <KitchenGroupLayout>
        <div data-testid="kitchen-child">kitchen content</div>
      </KitchenGroupLayout>,
    );

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/pos"));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("kitchen-child")).not.toBeInTheDocument();
    expect(container.textContent).toBe("");

    expectRenderFixture("kitchen-layout-cashier-renders-null");
  });

  it("renders the children through EchoProvider and KitchenLayout for a non-cashier with a token and branch", async () => {
    setAuthState({
      token: "test-token",
      user: adminUser,
      activeBranch: branch,
    });

    render(
      <KitchenGroupLayout>
        <div data-testid="kitchen-child">kitchen content</div>
      </KitchenGroupLayout>,
    );

    expect(await screen.findByTestId("kitchen-child")).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();

    expectRenderFixture("kitchen-layout-renders-children");
  });

  it("mounts before evaluating the redirect: mounted flips true and the redirect effect runs after it", async () => {
    // The component's first synchronous render always has `mounted === false`
    // (useState(false)) and returns null before its mount effect has had a
    // chance to run, regardless of auth state. React Testing Library's
    // `render()` flushes effects (via `act`) before returning, so by the time
    // this assertion runs, `mounted` has already flipped to `true` and the
    // redirect effect has already evaluated once — there is no way to observe
    // the pre-mount frame from outside with this harness. What IS observable,
    // and is characterized here, is that the redirect only ever fires once
    // `mounted` is true: with a missing token, exactly one `replace("/login")`
    // call happens, never more (which would indicate the gate re-firing on
    // every render instead of once after mount).
    setAuthState({ token: null, user: null, activeBranch: null });

    render(
      <KitchenGroupLayout>
        <div data-testid="kitchen-child">kitchen content</div>
      </KitchenGroupLayout>,
    );

    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });
});
