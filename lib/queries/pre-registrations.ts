import { queryOptions } from "@tanstack/react-query";

import { preRegistrationApi } from "@/lib/api/pre-registrations";

import type { PreRegistrationListParams } from "@/types/pre-registration";

export const preRegistrationKeys = {
  all: ["pre-registrations"] as const,
  list: (params: PreRegistrationListParams) =>
    ["pre-registrations", params] as const,
  detail: (id: number) => ["pre-registration", id] as const,
  pendingCount: ["pre-registrations-pending-count"] as const,
};

export const preRegistrationQueries = {
  list: (params: PreRegistrationListParams) =>
    queryOptions({
      queryKey: preRegistrationKeys.list(params),
      queryFn: () => preRegistrationApi.list(params),
    }),
  detail: (id: number) =>
    queryOptions({
      queryKey: preRegistrationKeys.detail(id),
      queryFn: () => preRegistrationApi.show(id),
    }),
  pendingCount: () =>
    queryOptions({
      queryKey: preRegistrationKeys.pendingCount,
      queryFn: () => preRegistrationApi.list({ status: "pending", page: 1 }),
    }),
};
