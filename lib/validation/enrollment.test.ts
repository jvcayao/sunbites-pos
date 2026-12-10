import { enrollSchema, enrollmentContactSchema } from "./enrollment";

const baseContact = {
  full_name: "Maria Santos",
  relationship: "Mother",
  phone: "09171234567",
  address: "123 Main St",
};

const baseData = {
  branch_id: 1,
  first_name: "Juan",
  last_name: "dela Cruz",
  grade_level: "Grade 3",
  birthday: "2015-01-01",
  student_type: "non_subscription" as const,
  contacts: [baseContact],
  signature: "Juan dela Cruz",
  permission_meals: true,
  permission_dietary: true,
};

function issuesOf(result: ReturnType<typeof enrollSchema.safeParse>) {
  if (result.success) return [];
  return result.error.issues.map((issue) => ({
    path: issue.path,
    message: issue.message,
  }));
}

describe("enrollSchema", () => {
  it("accepts a minimal non-subscription payload", () => {
    expect(enrollSchema.safeParse(baseData).success).toBe(true);
  });

  it("requires branch_id", () => {
    expect(
      issuesOf(enrollSchema.safeParse({ ...baseData, branch_id: undefined })),
    ).toEqual([{ path: ["branch_id"], message: "Branch is required" }]);
  });

  it("requires first_name and last_name", () => {
    expect(
      issuesOf(enrollSchema.safeParse({ ...baseData, first_name: "" })),
    ).toEqual([{ path: ["first_name"], message: "First name is required" }]);
    expect(
      issuesOf(enrollSchema.safeParse({ ...baseData, last_name: "" })),
    ).toEqual([{ path: ["last_name"], message: "Last name is required" }]);
  });

  it("rejects a birthday outside the 2-20 year age range", () => {
    expect(
      issuesOf(enrollSchema.safeParse({ ...baseData, birthday: "1990-01-01" })),
    ).toEqual([
      {
        path: ["birthday"],
        message:
          "Please enter a valid birthday (student must be 2–20 years old)",
      },
    ]);
  });

  it("requires exactly one of the enum student types", () => {
    expect(
      issuesOf(enrollSchema.safeParse({ ...baseData, student_type: "bogus" })),
    ).toEqual([{ path: ["student_type"], message: "Please select a type" }]);
  });

  it("requires at least one contact", () => {
    expect(
      issuesOf(enrollSchema.safeParse({ ...baseData, contacts: [] })),
    ).toEqual([
      { path: ["contacts"], message: "At least one contact is required" },
    ]);
  });

  it("requires both permission checkboxes to be true", () => {
    expect(
      issuesOf(
        enrollSchema.safeParse({ ...baseData, permission_meals: false }),
      ),
    ).toEqual([
      {
        path: ["permission_meals"],
        message: "This permission is required",
      },
    ]);
    expect(
      issuesOf(
        enrollSchema.safeParse({ ...baseData, permission_dietary: false }),
      ),
    ).toEqual([
      {
        path: ["permission_dietary"],
        message: "This permission is required",
      },
    ]);
  });

  it("requires a non-empty digital signature", () => {
    expect(
      issuesOf(enrollSchema.safeParse({ ...baseData, signature: "" })),
    ).toEqual([
      { path: ["signature"], message: "Digital signature is required" },
    ]);
  });
});

describe("enrollmentContactSchema", () => {
  it("accepts a minimal contact", () => {
    expect(enrollmentContactSchema.safeParse(baseContact).success).toBe(true);
  });

  it("rejects a malformed PH mobile number", () => {
    expect(
      enrollmentContactSchema.safeParse({ ...baseContact, phone: "12345" })
        .error?.issues[0].message,
    ).toBe("Enter a valid PH mobile number (e.g. 09171234567)");
  });

  it("accepts a valid email or an empty string", () => {
    expect(
      enrollmentContactSchema.safeParse({ ...baseContact, email: "a@b.com" })
        .success,
    ).toBe(true);
    expect(
      enrollmentContactSchema.safeParse({ ...baseContact, email: "" }).success,
    ).toBe(true);
  });

  it("rejects a malformed, non-empty email", () => {
    expect(
      enrollmentContactSchema.safeParse({
        ...baseContact,
        email: "not-an-email",
      }).error?.issues[0].message,
    ).toBe("Valid email required");
  });

  it("bounds a well-formed email at 255 characters with its own message", () => {
    const longEmail = `${"a".repeat(250)}@b.com`;
    expect(longEmail).toHaveLength(256);
    expect(
      enrollmentContactSchema.safeParse({ ...baseContact, email: longEmail })
        .error?.issues[0].message,
    ).toBe("Too big: expected string to have <=255 characters");
  });
});
