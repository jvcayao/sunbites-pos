import { render, screen, cleanup } from "@/__tests__/test-utils";

import { useAuthStore, type AuthState } from "@/lib/store/auth";
import { EchoProvider, useEcho } from "./echo-provider";

// This constructs a real laravel-echo `Echo` backed by pusher-js, which would
// try to open a real WebSocket in jsdom. Mock both as constructors so no
// network connection is attempted; each instance needs a no-op `disconnect`
// because the component calls it on cleanup.
const mockDisconnect = jest.fn();
const MockEcho = jest.fn();

// The factory's own top-level object is built immediately when "laravel-echo"
// is first required (by the "./echo-provider" import above), before this
// file's own `const MockEcho = jest.fn()` statement below it has run. A
// direct `default: MockEcho` reference would therefore throw "cannot access
// before initialization". Wrapping it in a plain function defers the actual
// read of `MockEcho` until the real component calls `new Echo(...)`, by
// which time it exists.
jest.mock("laravel-echo", () => ({
  __esModule: true,
  default: function MockEchoConstructor(...args: unknown[]) {
    return MockEcho(...args);
  },
}));
jest.mock("pusher-js", () => ({
  __esModule: true,
  default: jest.fn(),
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

function setToken(token: string | null) {
  mockUseAuthStore.mockImplementation((selector) =>
    (selector as (state: AuthState) => unknown)({
      token,
      user: null,
      activeBranch: null,
    } as AuthState),
  );
}

/** Tiny consumer so useEcho()'s return value is observable from outside the provider. */
function EchoConsumer() {
  const echo = useEcho();
  return <div data-testid="echo-consumer">{echo ? "has-echo" : "no-echo"}</div>;
}

beforeEach(() => {
  MockEcho.mockClear();
  mockDisconnect.mockClear();
  MockEcho.mockImplementation(() => ({ disconnect: mockDisconnect }));
});

afterEach(() => {
  cleanup();
});

describe("EchoProvider", () => {
  it("never constructs an Echo instance and exposes a null context value when there is no token", () => {
    setToken(null);

    render(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );

    expect(MockEcho).not.toHaveBeenCalled();
    expect(screen.getByTestId("echo-consumer")).toHaveTextContent("no-echo");
  });

  it("constructs exactly one Echo instance with the reverb/pusher config and auth header when a token is present", async () => {
    setToken("test-token-123");

    render(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );

    expect(await screen.findByText("has-echo")).toBeInTheDocument();
    expect(MockEcho).toHaveBeenCalledTimes(1);
    expect(MockEcho).toHaveBeenCalledWith(
      expect.objectContaining({
        broadcaster: "reverb",
        enabledTransports: ["ws", "wss"],
        authEndpoint: `${process.env.NEXT_PUBLIC_API_URL}/broadcasting/auth`,
        auth: {
          headers: {
            Authorization: "Bearer test-token-123",
            Accept: "application/json",
          },
        },
      }),
    );
  });

  it("disconnects the old instance and constructs a new one when the token changes", async () => {
    setToken("token-a");

    const { rerender } = render(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );

    expect(await screen.findByText("has-echo")).toBeInTheDocument();
    expect(MockEcho).toHaveBeenCalledTimes(1);
    expect(mockDisconnect).not.toHaveBeenCalled();

    setToken("token-b");
    rerender(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );

    expect(mockDisconnect).toHaveBeenCalledTimes(1);
    expect(MockEcho).toHaveBeenCalledTimes(2);
    expect(MockEcho).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        auth: {
          headers: {
            Authorization: "Bearer token-b",
            Accept: "application/json",
          },
        },
      }),
    );
  });

  it("disconnects the instance on unmount while a token is present", async () => {
    setToken("test-token-123");

    const { unmount } = render(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );

    expect(await screen.findByText("has-echo")).toBeInTheDocument();
    expect(mockDisconnect).not.toHaveBeenCalled();

    unmount();

    expect(mockDisconnect).toHaveBeenCalledTimes(1);
  });

  it("does not disconnect anything on unmount when there was never a token", () => {
    setToken(null);

    const { unmount } = render(
      <EchoProvider>
        <EchoConsumer />
      </EchoProvider>,
    );

    unmount();

    expect(mockDisconnect).not.toHaveBeenCalled();
  });
});
