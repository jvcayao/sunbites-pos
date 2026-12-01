import { queryOptions } from "@tanstack/react-query";

import { reminderApi } from "@/lib/api/reminders";

import type { EligibleParentsParams } from "@/types/reminder";

export const reminderKeys = {
  bellCount: (branchId: number | undefined) =>
    ["reminder-bell-count", branchId] as const,
  /** Root of bellCount, no branch -- used only for its own broader invalidation. */
  bellCountAll: ["reminder-bell-count"] as const,
  eligibleParents: (
    branchId: number | undefined,
    params: EligibleParentsParams,
  ) => ["eligible-parents", branchId, params] as const,
  /** Prefix of eligibleParents (branch, no params) -- used only for its own broader invalidation. */
  eligibleParentsByBranch: (branchId: number | undefined) =>
    ["eligible-parents", branchId] as const,
  parent: (parentId: string) => ["reminder-parent", parentId] as const,
};

export const reminderQueries = {
  bellCount: (branchId: number | undefined) =>
    queryOptions({
      queryKey: reminderKeys.bellCount(branchId),
      queryFn: () => reminderApi.bellCount(),
    }),
  eligibleParents: (
    branchId: number | undefined,
    params: EligibleParentsParams,
  ) =>
    queryOptions({
      queryKey: reminderKeys.eligibleParents(branchId, params),
      queryFn: () => reminderApi.eligibleParents(params),
    }),
  parent: (parentId: string) =>
    queryOptions({
      queryKey: reminderKeys.parent(parentId),
      queryFn: () => reminderApi.parentDetail(Number(parentId)),
    }),
};
