// This constructs a real laravel-echo `Echo` backed by pusher-js, which would
// try to open a real WebSocket in jsdom. Mock both as constructors so no
// network connection is attempted; each instance needs a no-op `disconnect`
// because the store calls it on cleanup.
const mockDisconnect = jest.fn();
const MockEcho = jest.fn();

// The factory's own top-level object is built immediately when "laravel-echo"
// is first required (by this file's own `import * as echoStore` below),
// before this file's `const MockEcho = jest.fn()` statement has run. A direct
// `default: MockEcho` reference would therefore throw "cannot access before
// initialization". Wrapping it in a plain function defers the actual read of
// `MockEcho` until the real code calls `new Echo(...)`, by which time it
// exists.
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

import * as echoStore from "./echo-store";

beforeEach(() => {
  echoStore.disconnect();
  MockEcho.mockClear();
  mockDisconnect.mockClear();
  MockEcho.mockImplementation(() => ({ disconnect: mockDisconnect }));
});

describe("echo-store", () => {
  it("getSnapshot returns null before connect is called", () => {
    expect(echoStore.getSnapshot()).toBeNull();
  });

  it("connect constructs an Echo instance with the reverb/pusher config and auth header", () => {
    const instance = echoStore.connect("test-token-123");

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
    expect(echoStore.getSnapshot()).toBe(instance);
  });

  it("returns the same instance on a repeat connect with the same token", () => {
    const first = echoStore.connect("same-token");
    const second = echoStore.connect("same-token");

    expect(MockEcho).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);
  });

  it("disconnects the old instance and constructs a new one when the token changes", () => {
    echoStore.connect("token-a");
    expect(MockEcho).toHaveBeenCalledTimes(1);
    expect(mockDisconnect).not.toHaveBeenCalled();

    echoStore.connect("token-b");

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

  it("disconnect tears down the instance and resets the snapshot to null", () => {
    echoStore.connect("test-token-123");

    echoStore.disconnect();

    expect(mockDisconnect).toHaveBeenCalledTimes(1);
    expect(echoStore.getSnapshot()).toBeNull();
  });

  it("disconnect is a no-op when nothing is connected", () => {
    echoStore.disconnect();

    expect(mockDisconnect).not.toHaveBeenCalled();
  });

  it("notifies subscribers on connect and disconnect", () => {
    const listener = jest.fn();
    const unsubscribe = echoStore.subscribe(listener);

    echoStore.connect("test-token-123");
    expect(listener).toHaveBeenCalledTimes(1);

    echoStore.disconnect();
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
  });

  it("stops notifying a listener after it unsubscribes", () => {
    const listener = jest.fn();
    const unsubscribe = echoStore.subscribe(listener);
    unsubscribe();

    echoStore.connect("test-token-123");

    expect(listener).not.toHaveBeenCalled();
  });
});
