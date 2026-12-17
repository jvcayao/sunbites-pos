import { z } from "zod";

export const menuItemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  price: z
    .string()
    .min(1, "Price is required")
    .refine(
      (v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0,
      "Must be a valid price",
    ),
  category: z.enum(["meal", "snack", "drink", "extra"] as const, {
    error: "Category is required",
  }),
});

export type MenuItemForm = z.infer<typeof menuItemSchema>;
