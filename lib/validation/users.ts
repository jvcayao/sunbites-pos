import { z } from "zod";

const staffCommonFields = {
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  middle_name: z.string().optional(),
  nickname: z.string().optional(),
  birthday: z.string().optional(),
  gender: z.enum(["male", "female", "other", ""]).optional(),
  civil_status: z
    .enum(["single", "married", "widowed", "separated", ""])
    .optional(),
  phone: z.string().optional(),
  emergency_contact_name: z.string().optional(),
  emergency_contact_phone: z.string().optional(),
  emergency_contact_relationship: z.string().optional(),
  address_line: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  zip_code: z.string().optional(),
  position: z.string().optional(),
  employment_type: z
    .enum(["full_time", "part_time", "contractual", ""])
    .optional(),
  date_hired: z.string().optional(),
  daily_rate: z.string().optional(),
  email: z.email("Enter a valid email address"),
  role: z.string().min(1, "Role is required"),
  branch_ids: z.array(z.number()).optional(),
  sss_number: z.string().optional(),
  pagibig_number: z.string().optional(),
  philhealth_number: z.string().optional(),
  tin_number: z.string().optional(),
};

export const updateUserSchema = z.object(staffCommonFields);

export type EditUserFormData = z.infer<typeof updateUserSchema>;

export const createUserSchema = z
  .object({
    ...staffCommonFields,
    password: z
      .string()
      .min(8, "Minimum 8 characters")
      .regex(/[a-z]/, "Must contain a lowercase letter")
      .regex(/[A-Z]/, "Must contain an uppercase letter")
      .regex(/[0-9]/, "Must contain a number")
      .regex(/[^a-zA-Z0-9]/, "Must contain a symbol"),
    password_confirmation: z.string().min(1, "Please confirm the password"),
  })
  .refine((d) => d.password === d.password_confirmation, {
    error: "Passwords do not match",
    path: ["password_confirmation"],
  });

export type CreateUserFormData = z.infer<typeof createUserSchema>;
