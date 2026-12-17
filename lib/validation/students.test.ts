import {
  settleCreditSchema,
  studentContactFormSchema,
  voidTopUpSchema,
  waiveCreditSchema,
  walletTopUpSchema,
} from "./students";

function issuesOf(result: { success: boolean; error?: { issues: unknown[] } }) {
  if (result.success) return [];
  return (
    result.error!.issues as Array<{ path: unknown[]; message: string }>
  ).map((issue) => ({ path: issue.path, message: issue.message }));
}

describe("studentContactFormSchema", () => {
  const base = {
    full_name: "Maria Santos",
    relationship: "Mother",
    phone: "09171234567",
    address: "123 Main St",
  };

  it("accepts a minimal contact", () => {
    expect(studentContactFormSchema.safeParse(base).success).toBe(true);
  });

  it("rejects a malformed PH mobile number", () => {
    expect(
      studentContactFormSchema.safeParse({ ...base, phone: "12345" }).error
        ?.issues[0].message,
    ).toBe("Enter a valid PH mobile number (e.g. 09171234567)");
  });

  it("accepts a valid email or an empty string", () => {
    expect(
      studentContactFormSchema.safeParse({ ...base, email: "a@b.com" }).success,
    ).toBe(true);
    expect(
      studentContactFormSchema.safeParse({ ...base, email: "" }).success,
    ).toBe(true);
  });

  it("rejects a malformed, non-empty email", () => {
    expect(
      studentContactFormSchema.safeParse({ ...base, email: "not-an-email" })
        .error?.issues[0].message,
    ).toBe("Valid email required");
  });

  it("bounds a well-formed email at 255 characters with its own message", () => {
    const longEmail = `${"a".repeat(250)}@b.com`;
    expect(longEmail).toHaveLength(256);
    expect(
      studentContactFormSchema.safeParse({ ...base, email: longEmail }).error
        ?.issues[0].message,
    ).toBe("Too big: expected string to have <=255 characters");
  });
});

describe("voidTopUpSchema", () => {
  it("requires a non-empty reason, max 500 characters", () => {
    expect(issuesOf(voidTopUpSchema.safeParse({ reason: "" }))).toEqual([
      { path: ["reason"], message: "A reason is required" },
    ]);
    expect(voidTopUpSchema.safeParse({ reason: "Mistake" }).success).toBe(true);
    expect(
      issuesOf(voidTopUpSchema.safeParse({ reason: "a".repeat(501) })),
    ).toEqual([
      {
        path: ["reason"],
        message: "Reason must be 500 characters or fewer",
      },
    ]);
  });
});

describe("waiveCreditSchema", () => {
  const schema = waiveCreditSchema(500);

  it("accepts a valid amount and reason", () => {
    expect(
      schema.safeParse({ amount: 100, reason: "Family hardship case" }).success,
    ).toBe(true);
  });

  it("caps the amount at the outstanding balance", () => {
    expect(
      issuesOf(schema.safeParse({ amount: 501, reason: "Family hardship" })),
    ).toEqual([
      {
        path: ["amount"],
        message: "Amount exceeds outstanding credit of ₱500.00",
      },
    ]);
  });

  it("requires the reason to be at least 5 characters", () => {
    expect(issuesOf(schema.safeParse({ amount: 100, reason: "Hi" }))).toEqual([
      {
        path: ["reason"],
        message:
          "The reason must explain the write-off in at least 5 characters",
      },
    ]);
  });
});

describe("settleCreditSchema", () => {
  const schema = settleCreditSchema(500);

  it("accepts cash payment without a reference number", () => {
    expect(
      schema.safeParse({ amount: 100, payment_method: "cash" }).success,
    ).toBe(true);
  });

  it("requires a reference number for gcash and bank_transfer", () => {
    expect(
      issuesOf(schema.safeParse({ amount: 100, payment_method: "gcash" })),
    ).toEqual([
      {
        path: ["reference_number"],
        message:
          "A reference number is required for GCash and bank transfer payments.",
      },
    ]);
    expect(
      schema.safeParse({
        amount: 100,
        payment_method: "gcash",
        reference_number: "REF123",
      }).success,
    ).toBe(true);
  });
});

describe("walletTopUpSchema", () => {
  it("accepts a valid top-up", () => {
    expect(
      walletTopUpSchema.safeParse({ amount: 500, payment_method: "cash" })
        .success,
    ).toBe(true);
  });

  it("requires at least ₱1 and caps at ₱100,000", () => {
    expect(
      issuesOf(
        walletTopUpSchema.safeParse({ amount: 0, payment_method: "cash" }),
      ),
    ).toEqual([{ path: ["amount"], message: "Amount must be at least ₱1" }]);
    expect(
      issuesOf(
        walletTopUpSchema.safeParse({
          amount: 100_001,
          payment_method: "cash",
        }),
      ),
    ).toEqual([{ path: ["amount"], message: "Amount cannot exceed ₱100,000" }]);
  });
});
