/**
 * Timers a test must keep real when it fixes the date (H10), so that only `Date` is faked.
 * Faking them hangs user-event, waitFor and MSW. Use it as
 * `jest.useFakeTimers({ now: new Date("2026-08-15T04:00:00Z"), doNotFake: DO_NOT_FAKE })`.
 * jest.config.ts repeats this list as a literal, because it can't import a TypeScript file.
 */
export const DO_NOT_FAKE: FakeableAPI[] = [
  "hrtime",
  "nextTick",
  "performance",
  "queueMicrotask",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "requestIdleCallback",
  "cancelIdleCallback",
  "setImmediate",
  "clearImmediate",
  "setInterval",
  "clearInterval",
  "setTimeout",
  "clearTimeout",
];
