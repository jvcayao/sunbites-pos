import { createUserSchema, updateUserSchema } from "./users";

function issuesOf(result: { success: boolean; error?: { issues: unknown[] } }) {
  if (result.success) return [];
  return (
    result.error!.issues as Array<{ path: unknown[]; message: string }>
  ).map((issue) => ({ path: issue.path, message: issue.message }));
}

const baseUpdate = {
  first_name: "Juan",
  last_name: "dela Cruz",
  email: "juan@example.com",
  role: "cashier",
};

describe("updateUserSchema", () => {
  it("accepts a minimal valid payload", () => {
    expect(updateUserSchema.safeParse(baseUpdate).success).toBe(true);
  });

  it("requires first_name, last_name and role", () => {
    expect(
      issuesOf(updateUserSchema.safeParse({ ...baseUpdate, first_name: "" })),
    ).toEqual([{ path: ["first_name"], message: "First name is required" }]);
    expect(
      issuesOf(updateUserSchema.safeParse({ ...baseUpdate, last_name: "" })),
    ).toEqual([{ path: ["last_name"], message: "Last name is required" }]);
    expect(
      issuesOf(updateUserSchema.safeParse({ ...baseUpdate, role: "" })),
    ).toEqual([{ path: ["role"], message: "Role is required" }]);
  });

  it("rejects a malformed email", () => {
    expect(
      issuesOf(
        updateUserSchema.safeParse({ ...baseUpdate, email: "not-an-email" }),
      ),
    ).toEqual([{ path: ["email"], message: "Enter a valid email address" }]);
  });
});

describe("createUserSchema", () => {
  const base = {
    ...baseUpdate,
    password: "Secret123!",
    password_confirmation: "Secret123!",
  };

  it("accepts a minimal valid payload", () => {
    expect(createUserSchema.safeParse(base).success).toBe(true);
  });

  it("requires a minimum 8-character password", () => {
    expect(
      issuesOf(
        createUserSchema.safeParse({
          ...base,
          password: "Ab1!",
          password_confirmation: "Ab1!",
        }),
      ),
    ).toEqual([{ path: ["password"], message: "Minimum 8 characters" }]);
  });

  it("requires a lowercase letter in the password", () => {
    expect(
      issuesOf(
        createUserSchema.safeParse({
          ...base,
          password: "UPPERCASE1!",
          password_confirmation: "UPPERCASE1!",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "Must contain a lowercase letter",
      },
    ]);
  });

  it("requires an uppercase letter in the password", () => {
    expect(
      issuesOf(
        createUserSchema.safeParse({
          ...base,
          password: "lowercase1!",
          password_confirmation: "lowercase1!",
        }),
      ),
    ).toEqual([
      {
        path: ["password"],
        message: "Must contain an uppercase letter",
      },
    ]);
  });

  it("requires a number in the password", () => {
    expect(
      issuesOf(
        createUserSchema.safeParse({
          ...base,
          password: "NoNumbers!",
          password_confirmation: "NoNumbers!",
        }),
      ),
    ).toEqual([{ path: ["password"], message: "Must contain a number" }]);
  });

  it("requires a symbol in the password", () => {
    expect(
      issuesOf(
        createUserSchema.safeParse({
          ...base,
          password: "Secret123",
          password_confirmation: "Secret123",
        }),
      ),
    ).toEqual([{ path: ["password"], message: "Must contain a symbol" }]);
  });

  it("rejects mismatched password confirmation", () => {
    expect(
      issuesOf(
        createUserSchema.safeParse({
          ...base,
          password_confirmation: "Different123",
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
