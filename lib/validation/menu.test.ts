import { menuItemSchema } from "./menu";

function issuesOf(result: { success: boolean; error?: { issues: unknown[] } }) {
  if (result.success) return [];
  return (
    result.error!.issues as Array<{ path: unknown[]; message: string }>
  ).map((issue) => ({ path: issue.path, message: issue.message }));
}

const base = { name: "Fried Rice", price: "50", category: "meal" as const };

describe("menuItemSchema", () => {
  it("accepts a valid menu item", () => {
    expect(menuItemSchema.safeParse(base).success).toBe(true);
  });

  it("requires a non-empty name", () => {
    expect(issuesOf(menuItemSchema.safeParse({ ...base, name: "" }))).toEqual([
      { path: ["name"], message: "Name is required" },
    ]);
  });

  it("requires a non-empty, numeric price", () => {
    expect(issuesOf(menuItemSchema.safeParse({ ...base, price: "" }))).toEqual([
      { path: ["price"], message: "Price is required" },
      { path: ["price"], message: "Must be a valid price" },
    ]);
    expect(
      issuesOf(menuItemSchema.safeParse({ ...base, price: "abc" })),
    ).toEqual([{ path: ["price"], message: "Must be a valid price" }]);
  });

  it("requires a category from the enum", () => {
    expect(
      issuesOf(menuItemSchema.safeParse({ ...base, category: "bogus" })),
    ).toEqual([{ path: ["category"], message: "Category is required" }]);
  });
});
