import { z } from "zod";

const optionalPositiveNumber = z
  .string()
  .optional()
  .transform((v) => (v === "" ? undefined : v))
  .refine(
    (v) => v === undefined || (!isNaN(parseFloat(v)) && parseFloat(v) >= 0),
    "Must be a valid number",
  );

export const createItemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  quantity: z
    .string()
    .min(1, "Quantity is required")
    .refine(
      (v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0,
      "Must be a valid number",
    ),
  unit: z.string().min(1, "Unit is required"),
  restock_threshold: z
    .string()
    .min(1, "Low alert quantity is required")
    .refine(
      (v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0,
      "Must be a valid number",
    ),
  overstock_threshold: optionalPositiveNumber,
  cost_per_unit: optionalPositiveNumber,
});

export const editItemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  unit: z.string().min(1, "Unit is required"),
  restock_threshold: z
    .string()
    .min(1, "Low alert quantity is required")
    .refine(
      (v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0,
      "Must be a valid number",
    ),
  overstock_threshold: optionalPositiveNumber,
  cost_per_unit: optionalPositiveNumber,
});

export const adjustStockSchema = z.object({
  direction: z.enum(["add", "deduct"] as const),
  type: z.enum(["restock", "waste", "manual"] as const),
  quantity: z
    .string()
    .min(1, "Quantity is required")
    .refine(
      (v) => !isNaN(parseFloat(v)) && parseFloat(v) > 0,
      "Must be greater than 0",
    ),
  reason: z.string().min(1, "Reason is required"),
});

export type AdjustStockForm = z.infer<typeof adjustStockSchema>;
