import { queryOptions, skipToken } from "@tanstack/react-query";

import { userApi } from "@/lib/api/users";

export const userKeys = {
  all: ["users"] as const,
  list: (filters: {
    search: string;
    role: string;
    status: string;
    page: number;
  }) => ["users", filters] as const,
  detail: (id: number | null) => ["user", id] as const,
  /** Separate key root from `list` -- used only by the announcement recipient picker. */
  pickerList: ["staff-list"] as const,
};

export const userQueries = {
  list: (filters: {
    search: string;
    role: string;
    status: string;
    page: number;
  }) =>
    queryOptions({
      queryKey: userKeys.list(filters),
      queryFn: () =>
        userApi.list({
          search: filters.search || undefined,
          role: filters.role || undefined,
          status: filters.status || undefined,
          page: filters.page,
        }),
    }),
  detail: (id: number | null) =>
    queryOptions({
      queryKey: userKeys.detail(id),
      queryFn: id === null ? skipToken : () => userApi.show(id),
    }),
  pickerList: () =>
    queryOptions({
      queryKey: userKeys.pickerList,
      queryFn: () => userApi.list({ per_page: 100 }),
    }),
};
