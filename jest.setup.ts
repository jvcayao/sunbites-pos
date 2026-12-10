import "@testing-library/jest-dom";
import { server } from "./__tests__/mocks/server";
import "./__tests__/contract/capture";
import { DO_NOT_FAKE } from "./__tests__/clock";

process.env.NEXT_PUBLIC_API_URL = "http://localhost:8000";

// Polyfill PointerEvent for @base-ui components in jsdom
if (
  typeof window !== "undefined" &&
  typeof window.PointerEvent === "undefined"
) {
  class PointerEvent extends MouseEvent {
    pointerId?: number;
    width?: number;
    height?: number;
    pressure?: number;
    pointerType?: string;
    isPrimary?: boolean;

    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId;
      this.width = init.width;
      this.height = init.height;
      this.pressure = init.pressure;
      this.pointerType = init.pointerType;
      this.isPrimary = init.isPrimary;
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  window.PointerEvent = PointerEvent as any;
}

// jsdom doesn't implement these; needed by any code that turns a fetched
// blob into an <img src> (e.g. the shared photo-fetch hook, F-50/F-51).
if (typeof URL.createObjectURL !== "function") {
  URL.createObjectURL = jest.fn(() => "blob:mock-url");
}
if (typeof URL.revokeObjectURL !== "function") {
  URL.revokeObjectURL = jest.fn();
}

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// jest.config.ts's `fakeTimers.enableGlobally` pins Date once per test file (design §6.2, D-10).
// A test that calls jest.useRealTimers() in its own cleanup — even inside a try/finally — permanently
// reverts to the real wall clock for every test that runs after it in the same file, because Jest only
// auto-installs the config's fake timers once, not before each individual test. Re-arm the pinned clock
// after every test so one test's local jest.useFakeTimers()/useRealTimers() can never leak into the next.
afterEach(() => {
  if (process.env.RENDER_FIXTURES || process.env.TEST_CLOCK) {
    jest.useFakeTimers({
      now: Date.parse(process.env.TEST_CLOCK ?? "2026-08-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
  }
});
