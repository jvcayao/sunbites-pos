import { DO_NOT_FAKE } from "@/__tests__/clock";
import {
  formatPeso,
  formatDate,
  formatDateOrDash,
  formatDateTime,
  formatDateTimeWithYear,
  formatTime,
  getDateRange,
  getSchoolYear,
  getDefaultSchoolYear,
  getDefaultSchoolMonth,
  getDefaultSchoolMonthOrNull,
  parsePositiveInt,
  historyRowClass,
} from "./format";

describe("formatPeso", () => {
  it("formats a positive number with thousands separators and 2 decimals", () => {
    expect(formatPeso(1500)).toBe("₱1,500.00");
  });

  it("formats zero", () => {
    expect(formatPeso(0)).toBe("₱0.00");
  });

  it("formats a negative number", () => {
    expect(formatPeso(-150)).toBe("₱-150.00");
  });

  it("treats null as 0 (callers that accept null/undefined)", () => {
    expect(formatPeso(null)).toBe("₱0.00");
  });

  it("treats undefined as 0", () => {
    expect(formatPeso(undefined)).toBe("₱0.00");
  });

  it("formats a definite number the same way whether or not the caller used to accept null (number-only callers)", () => {
    expect(formatPeso(42.5)).toBe("₱42.50");
  });
});

describe("formatDate", () => {
  it("formats an ISO string without a null fallback", () => {
    expect(formatDate("2026-08-15T00:00:00Z")).toBe("Aug 15, 2026");
  });
});

describe("formatDateOrDash", () => {
  it("formats an ISO string the same way as formatDate", () => {
    expect(formatDateOrDash("2026-08-15T00:00:00Z")).toBe("Aug 15, 2026");
  });

  it("returns a dash for null", () => {
    expect(formatDateOrDash(null)).toBe("—");
  });
});

describe("formatDateTime", () => {
  it("formats without a year", () => {
    const result = formatDateTime("2026-08-15T06:30:00Z");
    expect(result).not.toContain("2026");
  });
});

describe("formatDateTimeWithYear", () => {
  it("formats with a year", () => {
    const result = formatDateTimeWithYear("2026-08-15T06:30:00Z");
    expect(result).toContain("2026");
  });
});

describe("formatTime", () => {
  it("formats hour and minute only", () => {
    const result = formatTime("2026-08-15T06:30:00Z");
    expect(result).not.toMatch(/2026|Aug|15/);
    expect(result).toMatch(/\d{1,2}:\d{2}/);
  });
});

describe("getDateRange", () => {
  const WEDNESDAY = new Date("2026-08-19T04:00:00Z");
  const SUNDAY = new Date("2026-08-16T04:00:00Z");

  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns the same day for today", () => {
    jest.useFakeTimers({ now: WEDNESDAY, doNotFake: DO_NOT_FAKE });
    expect(getDateRange("today")).toEqual({
      from: "2026-08-19",
      to: "2026-08-19",
    });
  });

  it("returns Monday through today for this_week on a weekday", () => {
    jest.useFakeTimers({ now: WEDNESDAY, doNotFake: DO_NOT_FAKE });
    expect(getDateRange("this_week")).toEqual({
      from: "2026-08-17",
      to: "2026-08-19",
    });
  });

  it("goes back to the previous Monday on a Sunday, not forward (the inventory copy's bug)", () => {
    jest.useFakeTimers({ now: SUNDAY, doNotFake: DO_NOT_FAKE });
    expect(getDateRange("this_week")).toEqual({
      from: "2026-08-10",
      to: "2026-08-16",
    });
  });

  it("returns the 1st of the month through today for this_month", () => {
    jest.useFakeTimers({ now: WEDNESDAY, doNotFake: DO_NOT_FAKE });
    expect(getDateRange("this_month")).toEqual({
      from: "2026-08-01",
      to: "2026-08-19",
    });
  });

  it("returns the full previous calendar month for last_month", () => {
    jest.useFakeTimers({ now: WEDNESDAY, doNotFake: DO_NOT_FAKE });
    expect(getDateRange("last_month")).toEqual({
      from: "2026-07-01",
      to: "2026-07-31",
    });
  });

  it("returns today for custom/unknown presets", () => {
    jest.useFakeTimers({ now: WEDNESDAY, doNotFake: DO_NOT_FAKE });
    expect(getDateRange("custom")).toEqual({
      from: "2026-08-19",
      to: "2026-08-19",
    });
  });
});

describe("getSchoolYear", () => {
  it("returns year-to-next-year for an enrollment month of June or later", () => {
    expect(getSchoolYear("2026-06-15")).toBe("2026–2027");
    expect(getSchoolYear("2026-12-01")).toBe("2026–2027");
  });

  it("returns previous-year-to-year for an enrollment month before June", () => {
    expect(getSchoolYear("2026-01-10")).toBe("2025–2026");
    expect(getSchoolYear("2026-05-31")).toBe("2025–2026");
  });
});

describe("getDefaultSchoolYear", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns the current year from June onward", () => {
    jest.useFakeTimers({
      now: new Date("2026-08-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    expect(getDefaultSchoolYear()).toBe(2026);
  });

  it("returns the previous year before June", () => {
    jest.useFakeTimers({
      now: new Date("2026-03-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    expect(getDefaultSchoolYear()).toBe(2025);
  });
});

describe("getDefaultSchoolMonth", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns the mapped school month name", () => {
    jest.useFakeTimers({
      now: new Date("2026-08-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    expect(getDefaultSchoolMonth("all")).toBe("August");
  });

  it("uses the caller's fallback for April/May, the gap in the map", () => {
    jest.useFakeTimers({
      now: new Date("2026-04-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    expect(getDefaultSchoolMonth("all")).toBe("all");
    expect(getDefaultSchoolMonth("June")).toBe("June");
  });
});

describe("getDefaultSchoolMonthOrNull", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns the mapped school month name", () => {
    jest.useFakeTimers({
      now: new Date("2026-08-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    expect(getDefaultSchoolMonthOrNull()).toBe("August");
  });

  it("returns null for April/May (F-21): there is no valid month to default to", () => {
    jest.useFakeTimers({
      now: new Date("2026-04-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    expect(getDefaultSchoolMonthOrNull()).toBeNull();

    jest.useFakeTimers({
      now: new Date("2026-05-15T04:00:00Z"),
      doNotFake: DO_NOT_FAKE,
    });
    expect(getDefaultSchoolMonthOrNull()).toBeNull();
  });
});

describe("parsePositiveInt", () => {
  it("parses a positive integer string", () => {
    expect(parsePositiveInt("42")).toBe(42);
  });

  it("returns null for null, undefined, and empty string", () => {
    expect(parsePositiveInt(null)).toBeNull();
    expect(parsePositiveInt(undefined)).toBeNull();
    expect(parsePositiveInt("")).toBeNull();
  });

  it("returns null for zero and negative-looking or non-digit strings", () => {
    expect(parsePositiveInt("0")).toBeNull();
    expect(parsePositiveInt("-5")).toBeNull();
    expect(parsePositiveInt("3.5")).toBeNull();
    expect(parsePositiveInt("abc")).toBeNull();
  });
});

describe("historyRowClass", () => {
  it("returns green for restock", () => {
    expect(historyRowClass("restock")).toBe("bg-green-50");
  });

  it("returns red for sale and waste", () => {
    expect(historyRowClass("sale")).toBe("bg-red-50");
    expect(historyRowClass("waste")).toBe("bg-red-50");
  });

  it("returns a neutral class for any other type", () => {
    expect(historyRowClass("adjustment")).toBe("bg-muted/30");
  });
});
