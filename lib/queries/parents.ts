import { queryOptions, skipToken } from "@tanstack/react-query";

import { parentApi } from "@/lib/api/parents";

import type { ParentListParams } from "@/lib/api/parents";

export const parentKeys = {
  all: ["parents"] as const,
  list: (params: ParentListParams) => ["parents", params] as const,
  detail: (id: number | null) => ["parent", id] as const,
  /** Separate key root from `list` -- used only by the announcement recipient picker. */
  pickerList: ["parents-list"] as const,
};

export const parentQueries = {
  list: (params: ParentListParams) =>
    queryOptions({
      queryKey: parentKeys.list(params),
      queryFn: () => parentApi.list(params),
    }),
  detail: (id: number | null) =>
    queryOptions({
      queryKey: parentKeys.detail(id),
      queryFn: id === null ? skipToken : () => parentApi.show(id),
    }),
  pickerList: () =>
    queryOptions({
      queryKey: parentKeys.pickerList,
      queryFn: () => parentApi.list({ per_page: 100 }),
    }),
};
