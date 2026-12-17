import { z } from "zod";

export const editBranchSchema = z.object({
  name: z.string().min(1, "Branch name is required"),
  gcash_number: z.string().max(20).nullable().optional(),
  address: z.string().max(255).nullable().optional(),
});

export type EditBranchForm = z.infer<typeof editBranchSchema>;
