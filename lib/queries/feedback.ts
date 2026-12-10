import { queryOptions } from "@tanstack/react-query";

import { feedbackApi } from "@/lib/api/feedback";

export const feedbackKeys = {
  all: ["feedback"] as const,
  list: (filters: {
    search: string;
    is_read: boolean | undefined;
    page: number;
  }) => ["feedback", filters] as const,
};

export const feedbackQueries = {
  list: (filters: {
    search: string;
    is_read: boolean | undefined;
    page: number;
  }) =>
    queryOptions({
      queryKey: feedbackKeys.list(filters),
      queryFn: () =>
        feedbackApi.list({
          search: filters.search || undefined,
          is_read: filters.is_read,
          page: filters.page,
        }),
    }),
};
