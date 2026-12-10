import { DO_NOT_FAKE } from "@/__tests__/clock";
import { getPresetDates } from "./date-preset";

describe("getPresetDates", () => {
  const WEDNESDAY = new Date("2026-08-19T04:00:00Z");
  const SUNDAY = new Date("2026-08-16T04:00:00Z");

  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns the same day for today", () => {
    jest.useFakeTimers({ now: WEDNESDAY, doNotFake: DO_NOT_FAKE });
    expect(getPresetDates("today")).toEqual({
      from: "2026-08-19",
      to: "2026-08-19",
    });
  });

  it("returns Monday through today for week on a weekday", () => {
    jest.useFakeTimers({ now: WEDNESDAY, doNotFake: DO_NOT_FAKE });
    expect(getPresetDates("week")).toEqual({
      from: "2026-08-17",
      to: "2026-08-19",
    });
  });

  it("goes back to the previous Monday on a Sunday, not forward (F-38)", () => {
    jest.useFakeTimers({ now: SUNDAY, doNotFake: DO_NOT_FAKE });
    expect(getPresetDates("week")).toEqual({
      from: "2026-08-10",
      to: "2026-08-16",
    });
  });

  it("returns the 1st of the month through today for month", () => {
    jest.useFakeTimers({ now: WEDNESDAY, doNotFake: DO_NOT_FAKE });
    expect(getPresetDates("month")).toEqual({
      from: "2026-08-01",
      to: "2026-08-19",
    });
  });
});
