import { isForbiddenError } from "./errors";

describe("isForbiddenError", () => {
  it("returns true for a 403 ApiError", () => {
    expect(isForbiddenError({ status: 403 })).toBe(true);
  });

  it("returns false for a different status", () => {
    expect(isForbiddenError({ status: 500 })).toBe(false);
  });

  it("returns false when no status is present", () => {
    expect(isForbiddenError({ message: "Oops" })).toBe(false);
  });

  it("returns false for undefined", () => {
    expect(isForbiddenError(undefined)).toBe(false);
  });

  it("returns false for non-object values", () => {
    expect(isForbiddenError("error")).toBe(false);
    expect(isForbiddenError(42)).toBe(false);
    expect(isForbiddenError(null)).toBe(false);
  });
});
