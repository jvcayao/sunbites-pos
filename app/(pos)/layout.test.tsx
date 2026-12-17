import { render, screen, cleanup, waitFor } from "@/__tests__/test-utils";

import { useAuthStore, type AuthState } from "@/lib/store/auth";
import PosGroupLayout from "./layout";

import { expectRenderFixture } from "@/__tests__/render-fixture";

const mockReplace = jest.fn();
const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => "/pos",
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

const mockUseAuthStore = jest.mocked(useAuthStore);

const cashierUser = {
  id: 2,
  first_name: "Test",
  last_name: "Cashier",
  email: "cashier@test.com",
  roles: ["cashier"] as string[],
  branches: [{ id: 1, name: "Main Branch", slug: "main-branch" }],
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

describe("(pos) group layout", () => {
  it("renders nothing and redirects to /login when there is no token", async () => {
    setAuthState({ token: null, user: cashierUser, activeBranch: branch });

    const { container } = render(
      <PosGroupLayout>
        <div data-testid="pos-child">pos content</div>
      </PosGroupLayout>,
    );

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/login"));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("pos-child")).not.toBeInTheDocument();
    expect(container.textContent).toBe("");

    expectRenderFixture("pos-layout-no-token-renders-null");
  });

  it("renders nothing and redirects to /branch when there is a token but no active branch", async () => {
    setAuthState({
      token: "test-token",
      user: cashierUser,
      activeBranch: null,
    });

    const { container } = render(
      <PosGroupLayout>
        <div data-testid="pos-child">pos content</div>
      </PosGroupLayout>,
    );

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/branch"));
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("pos-child")).not.toBeInTheDocument();
    expect(container.textContent).toBe("");

    expectRenderFixture("pos-layout-no-branch-renders-null");
  });

  it("renders the children directly (no EchoProvider/KitchenLayout wrapping) for a cashier with a token and branch", async () => {
    setAuthState({
      token: "test-token",
      user: cashierUser,
      activeBranch: branch,
    });

    render(
      <PosGroupLayout>
        <div data-testid="pos-child">pos content</div>
      </PosGroupLayout>,
    );

    expect(await screen.findByTestId("pos-child")).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();

    expectRenderFixture("pos-layout-renders-children");
  });

  it("has no third redirect case for a cashier role (unlike the (kitchen) layout): a cashier with a token and branch is never redirected away from /pos", async () => {
    setAuthState({
      token: "test-token",
      user: cashierUser,
      activeBranch: branch,
    });

    render(
      <PosGroupLayout>
        <div data-testid="pos-child">pos content</div>
      </PosGroupLayout>,
    );

    await screen.findByTestId("pos-child");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("only fires the redirect once mounted: with a missing token, replace is called exactly once, never on every render", async () => {
    setAuthState({ token: null, user: null, activeBranch: null });

    render(
      <PosGroupLayout>
        <div data-testid="pos-child">pos content</div>
      </PosGroupLayout>,
    );

    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });
});
