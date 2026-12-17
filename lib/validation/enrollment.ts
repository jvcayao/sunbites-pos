import { z } from "zod";

export const SCHOOL_MONTH_VALUES = [
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
  "january",
  "february",
  "march",
] as const;

export const YEAR_MIN = 2020;
export const YEAR_MAX = 2099;

// Philippine mobile: 09XXXXXXXXX or +639XXXXXXXXX (11 or 13 digits)
const PH_PHONE_RE = /^(\+639|09)\d{9}$/;

export const enrollmentContactSchema = z.object({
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
});

export const enrollSchema = z.object({
  branch_id: z.number({ error: "Branch is required" }),
  student_number: z
    .string()
    .max(50, "Student number is too long")
    .optional()
    .or(z.literal("")),
  first_name: z
    .string()
    .min(1, "First name is required")
    .max(100, "First name is too long"),
  last_name: z
    .string()
    .min(1, "Last name is required")
    .max(100, "Last name is too long"),
  grade_level: z.string().min(1, "Grade level is required"),
  section: z.string().max(100).optional(),
  birthday: z
    .string()
    .min(1, "Birthday is required")
    .refine((v) => {
      const d = new Date(v);
      if (isNaN(d.getTime())) return false;
      const now = new Date();
      const minAge = new Date(
        now.getFullYear() - 20,
        now.getMonth(),
        now.getDate(),
      );
      const maxAge = new Date(
        now.getFullYear() - 2,
        now.getMonth(),
        now.getDate(),
      );
      // Birthday must be between 2 and 20 years ago (school-age children)
      return d >= minAge && d <= maxAge;
    }, "Please enter a valid birthday (student must be 2–20 years old)"),
  student_type: z.enum(["subscription", "non_subscription"], {
    error: "Please select a type",
  }),
  allergies: z.string().max(1000, "Allergies field is too long").optional(),
  notes: z.string().max(1000, "Notes field is too long").optional(),
  contacts: z
    .array(enrollmentContactSchema)
    .min(1, "At least one contact is required"),
  signature: z.string().min(1, "Digital signature is required").max(255),
  permission_meals: z
    .boolean()
    .refine((v) => v === true, "This permission is required"),
  permission_dietary: z
    .boolean()
    .refine((v) => v === true, "This permission is required"),
  subscription_start_month: z.enum(SCHOOL_MONTH_VALUES).optional(),
  subscription_start_year: z
    .number()
    .int()
    .min(YEAR_MIN)
    .max(YEAR_MAX)
    .optional(),
  subscription_end_month: z.enum(SCHOOL_MONTH_VALUES).optional(),
  subscription_end_year: z
    .number()
    .int()
    .min(YEAR_MIN)
    .max(YEAR_MAX)
    .optional(),
});

export type EnrollFormData = z.infer<typeof enrollSchema>;
