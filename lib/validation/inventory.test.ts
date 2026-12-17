import {
  adjustStockSchema,
  createItemSchema,
  editItemSchema,
} from "./inventory";

function issuesOf(result: { success: boolean; error?: { issues: unknown[] } }) {
  if (result.success) return [];
  return (
    result.error!.issues as Array<{ path: unknown[]; message: string }>
  ).map((issue) => ({ path: issue.path, message: issue.message }));
}

describe("createItemSchema", () => {
  const base = {
    name: "Rice",
    quantity: "10",
    unit: "kg",
    restock_threshold: "2",
  };

  it("accepts a minimal valid payload", () => {
    expect(createItemSchema.safeParse(base).success).toBe(true);
  });

  it("requires name, quantity, unit and restock_threshold", () => {
    expect(issuesOf(createItemSchema.safeParse({ ...base, name: "" }))).toEqual(
      [{ path: ["name"], message: "Name is required" }],
    );
    expect(
      issuesOf(createItemSchema.safeParse({ ...base, quantity: "" })),
    ).toEqual([
      { path: ["quantity"], message: "Quantity is required" },
      { path: ["quantity"], message: "Must be a valid number" },
    ]);
    expect(issuesOf(createItemSchema.safeParse({ ...base, unit: "" }))).toEqual(
      [{ path: ["unit"], message: "Unit is required" }],
    );
    expect(
      issuesOf(createItemSchema.safeParse({ ...base, restock_threshold: "" })),
    ).toEqual([
      {
        path: ["restock_threshold"],
        message: "Low alert quantity is required",
      },
      { path: ["restock_threshold"], message: "Must be a valid number" },
    ]);
  });

  it("rejects a non-numeric quantity", () => {
    expect(
      issuesOf(createItemSchema.safeParse({ ...base, quantity: "abc" })),
    ).toEqual([{ path: ["quantity"], message: "Must be a valid number" }]);
  });

  it("accepts omitted overstock_threshold and cost_per_unit", () => {
    expect(createItemSchema.safeParse(base).success).toBe(true);
    expect(
      createItemSchema.safeParse({
        ...base,
        overstock_threshold: "",
        cost_per_unit: "",
      }).success,
    ).toBe(true);
  });

  it("rejects a non-numeric cost_per_unit when provided", () => {
    expect(
      issuesOf(createItemSchema.safeParse({ ...base, cost_per_unit: "abc" })),
    ).toEqual([{ path: ["cost_per_unit"], message: "Must be a valid number" }]);
  });
});

describe("editItemSchema", () => {
  const base = { name: "Rice", unit: "kg", restock_threshold: "2" };

  it("accepts a minimal valid payload", () => {
    expect(editItemSchema.safeParse(base).success).toBe(true);
  });

  it("requires name, unit and restock_threshold", () => {
    expect(issuesOf(editItemSchema.safeParse({ ...base, name: "" }))).toEqual([
      { path: ["name"], message: "Name is required" },
    ]);
  });
});

describe("adjustStockSchema", () => {
  const base = {
    direction: "add" as const,
    type: "restock" as const,
    quantity: "5",
    reason: "Delivery",
  };

  it("accepts a valid payload", () => {
    expect(adjustStockSchema.safeParse(base).success).toBe(true);
  });

  it("requires quantity to be greater than 0", () => {
    expect(
      issuesOf(adjustStockSchema.safeParse({ ...base, quantity: "0" })),
    ).toEqual([{ path: ["quantity"], message: "Must be greater than 0" }]);
  });

  it("requires a non-empty reason", () => {
    expect(
      issuesOf(adjustStockSchema.safeParse({ ...base, reason: "" })),
    ).toEqual([{ path: ["reason"], message: "Reason is required" }]);
  });

  it("rejects a direction or type outside their enums", () => {
    expect(
      adjustStockSchema.safeParse({ ...base, direction: "bogus" }).success,
    ).toBe(false);
    expect(
      adjustStockSchema.safeParse({ ...base, type: "bogus" }).success,
    ).toBe(false);
  });
});
