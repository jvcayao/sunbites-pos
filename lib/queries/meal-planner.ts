import { queryOptions } from "@tanstack/react-query";

import { mealPlannerApi } from "@/lib/api/meal-planner";

import type { SchoolMonthKey } from "@/types/meal-planner";

export const mealPlannerKeys = {
  week: (month: SchoolMonthKey, week: number) =>
    ["meal-planner", month, week] as const,
};

export const mealPlannerQueries = {
  week: (month: SchoolMonthKey, week: number) =>
    queryOptions({
      queryKey: mealPlannerKeys.week(month, week),
      queryFn: () => mealPlannerApi.show(month, week),
    }),
};
