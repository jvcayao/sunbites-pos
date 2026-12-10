import { loginSchema, resetPasswordSchema } from "./auth";

function issuesOf(result: { success: boolean; error?: { issues: unknown[] } }) {
  if (result.success) return [];
  return (
    result.error!.issues as Array<{ path: unknown[]; message: string }>
  ).map((issue) => ({ path: issue.path, message: issue.message }));
}

describe("loginSchema", () => {
  it("accepts a valid email and non-empty password", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "secret" }).success,
    ).toBe(true);
  });

  it("rejects a malformed email", () => {
    expect(
      issuesOf(
        loginSchema.safeParse({ email: "not-an-email", password: "secret" }),
      ),
    ).toEqual([{ path: ["email"], message: "Enter a valid email address" }]);
  });

  it("requires a non-empty password", () => {
    expect(
      issuesOf(loginSchema.safeParse({ email: "a@b.com", password: "" })),
    ).toEqual([{ path: ["password"], message: "Password is required" }]);
  });
});

describe("resetPasswordSchema", () => {
  const base = {
    password: "Longenough1!",
    password_confirmation: "Longenough1!",
  };

  it("accepts matching passwords of at least 8 characters", () => {
    expect(resetPasswordSchema.safeParse(base).success).toBe(true);
  });

  it("requires the password to be at least 8 characters", () => {
    expect(
      issuesOf(
        resetPasswordSchema.safeParse({
          ...base,
          password: "Sh1!rt",
          password_confirmation: "Sh1!rt",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "Password must be at least 8 characters",
      },
    ]);
  });

  it("requires the password to contain a lowercase letter", () => {
    expect(
      issuesOf(
        resetPasswordSchema.safeParse({
          ...base,
          password: "LONGENOUGH1!",
          password_confirmation: "LONGENOUGH1!",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "Password must contain a lowercase letter",
      },
    ]);
  });

  it("requires the password to contain an uppercase letter", () => {
    expect(
      issuesOf(
        resetPasswordSchema.safeParse({
          ...base,
          password: "longenough1!",
          password_confirmation: "longenough1!",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "Password must contain an uppercase letter",
      },
    ]);
  });

  it("requires the password to contain a number", () => {
    expect(
      issuesOf(
        resetPasswordSchema.safeParse({
          ...base,
          password: "Longenoughx!",
          password_confirmation: "Longenoughx!",
        }),
      ),
    ).toEqual([
      { path: ["password"], message: "Password must contain a number" },
    ]);
  });

  it("requires the password to contain a symbol", () => {
    expect(
      issuesOf(
        resetPasswordSchema.safeParse({
          ...base,
          password: "Longenough1",
          password_confirmation: "Longenough1",
        }),
      ),
    ).toEqual([
      { path: ["password"], message: "Password must contain a symbol" },
    ]);
  });

  it("requires password_confirmation to be non-empty", () => {
    expect(
      issuesOf(
        resetPasswordSchema.safeParse({ ...base, password_confirmation: "" }),
      ),
    ).toEqual([
      {
        path: ["password_confirmation"],
        message: "Please confirm your password",
      },
      {
        path: ["password_confirmation"],
        message: "Passwords do not match",
      },
    ]);
  });

  it("rejects mismatched passwords", () => {
    expect(
      issuesOf(
        resetPasswordSchema.safeParse({
          ...base,
          password_confirmation: "differentpass1",
        }),
      ),
    ).toEqual([
      {
        path: ["password_confirmation"],
        message: "Passwords do not match",
      },
    ]);
  });
});
