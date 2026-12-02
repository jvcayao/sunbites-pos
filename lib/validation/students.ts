import { z } from "zod";

import type { CreditSettlementMethod } from "@/types/student";

// Philippine mobile: 09XXXXXXXXX or +639XXXXXXXXX (11 or 13 digits)
const PH_PHONE_RE = /^(\+639|09)\d{9}$/;

export const studentContactFormSchema = z.object({
  full_name: z.string().min(1, "Full name is required").max(255),
  relationship: z.string().min(1, "Relationship is required"),
  phone: z
    .string()
    .min(1, "Phone is required")
    .regex(PH_PHONE_RE, "Enter a valid PH mobile number (e.g. 09171234567)"),
  address: z.string().min(1, "Address is required").max(500),
  email: z
    .string()
    .email("Valid email required")
    .max(255)
    .optional()
    .or(z.literal("")),
  is_primary: z.boolean().optional(),
});

export type StudentContactFormData = z.infer<typeof studentContactFormSchema>;

export const voidTopUpSchema = z.object({
  reason: z
    .string()
    .min(1, "A reason is required")
    .max(500, "Reason must be 500 characters or fewer"),
});

export function waiveCreditSchema(outstanding: number) {
  return z.object({
    amount: z
      .number({ error: "Amount is required" })
      .min(0.01, "Amount must be greater than ₱0")
      .max(
        outstanding,
        `Amount exceeds outstanding credit of ₱${outstanding.toFixed(2)}`,
      ),
    reason: z
      .string()
      .min(5, "The reason must explain the write-off in at least 5 characters")
      .max(1000, "Reason must be 1000 characters or fewer"),
  });
}

export const SETTLE_REFERENCE_REQUIRED: CreditSettlementMethod[] = [
  "gcash",
  "bank_transfer",
];

export function settleCreditSchema(outstanding: number) {
  return z
    .object({
      amount: z
        .number({ error: "Amount is required" })
        .min(0.01, "Amount must be greater than ₱0")
        .max(
          outstanding,
          `Amount exceeds outstanding credit of ₱${outstanding.toFixed(2)}`,
        ),
      payment_method: z.enum(["cash", "gcash", "bank_transfer", "wallet"]),
      reference_number: z.string().optional(),
      note: z
        .string()
        .max(255, "Note must be 255 characters or fewer")
        .optional(),
    })
    .refine(
      (data) =>
        !SETTLE_REFERENCE_REQUIRED.includes(data.payment_method) ||
        !!data.reference_number?.trim(),
      {
        path: ["reference_number"],
        error:
          "A reference number is required for GCash and bank transfer payments.",
      },
    );
}

export const walletTopUpSchema = z.object({
  amount: z
    .number({ error: "Amount is required" })
    .min(1, "Amount must be at least ₱1")
    .max(100_000, "Amount cannot exceed ₱100,000"),
  payment_method: z.enum(["cash", "gcash", "bank_transfer"]),
  reference_number: z.string().optional(),
  note: z.string().max(255, "Note must be 255 characters or fewer").optional(),
});
