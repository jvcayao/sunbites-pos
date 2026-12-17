import { queryOptions } from "@tanstack/react-query";

import { branchApi } from "@/lib/api/branches";
import { studentApi } from "@/lib/api/students";

export const branchKeys = {
  all: ["branches"] as const,
  admin: ["branches-admin"] as const,
  monthlyAmounts: (year: number) => ["branch-monthly-amounts", year] as const,
};

export const branchQueries = {
  list: () =>
    queryOptions({
      queryKey: branchKeys.all,
      queryFn: () => branchApi.list(),
    }),
  admin: () =>
    queryOptions({
      queryKey: branchKeys.admin,
      queryFn: () => branchApi.listForAdmin(),
    }),
  monthlyAmounts: (year: number) =>
    queryOptions({
      queryKey: branchKeys.monthlyAmounts(year),
      queryFn: () => studentApi.getBranchMonthlyAmounts(year),
    }),
};
