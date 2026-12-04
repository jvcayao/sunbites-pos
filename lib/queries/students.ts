import { queryOptions, skipToken } from "@tanstack/react-query";

import { contactApi } from "@/lib/api/contacts";
import { studentApi } from "@/lib/api/students";

import type { WalletHistoryParams } from "@/lib/api/reports";
import type { LedgerEntryFilter, SchoolMonth } from "@/types/student";

export const studentKeys = {
  detail: <T extends number | null>(id: T) => ["student", id] as const,

  /** Bare root -- broadest invalidation, matches all 3 list variants below. */
  listAll: ["students"] as const,
  /** 2-element prefix of listSubscription/listNonSubscription -- type only, no filters. */
  listByType: (type: "subscription" | "non_subscription") =>
    ["students", type] as const,
  listSubscription: (filters: {
    subPage: number;
    search: string;
    gradeFilter: string;
    statusFilter: string;
    monthFilter: string;
    yearFilter: string;
    paymentStatusFilter: string;
  }) => ["students", "subscription", filters] as const,
  listNonSubscription: (filters: {
    nonSubPage: number;
    search: string;
    gradeFilter: string;
    statusFilter: string;
  }) => ["students", "non_subscription", filters] as const,
  listDeleted: (filters: { search: string; gradeFilter: string }) =>
    ["students", "deleted", filters] as const,

  payments: (id: number) => ["student-payments", id] as const,

  /** 2-element prefix of ledgerPage -- student only, no entryType/page. */
  ledgerByStudent: (id: number) => ["student-ledger", id] as const,
  ledgerPage: (id: number, entryType: LedgerEntryFilter, page: number) =>
    ["student-ledger", id, entryType, page] as const,

  orders: (id: number, page: number) => ["student-orders", id, page] as const,

  downgradePreview: (id: number) => ["student-downgrade-preview", id] as const,

  walletHistory: (
    id: number,
    type: WalletHistoryParams["type"],
    search: string,
  ) => ["wallet-history", id, type, search] as const,

  contacts: (id: number) => ["contacts", id] as const,
};

export const studentQueries = {
  detail: (id: number | null) =>
    queryOptions({
      queryKey: studentKeys.detail(id),
      queryFn: id === null ? skipToken : () => studentApi.show(id),
    }),
  listSubscription: (
    filters: Parameters<typeof studentKeys.listSubscription>[0],
  ) =>
    queryOptions({
      queryKey: studentKeys.listSubscription(filters),
      queryFn: () =>
        studentApi.list({
          type: "subscription",
          page: filters.subPage,
          search: filters.search || undefined,
          grade: filters.gradeFilter || undefined,
          status: filters.statusFilter || undefined,
          month: filters.monthFilter
            ? (filters.monthFilter as SchoolMonth)
            : undefined,
          year: filters.yearFilter ? Number(filters.yearFilter) : undefined,
          payment_status: filters.paymentStatusFilter || undefined,
        }),
    }),
  listNonSubscription: (
    filters: Parameters<typeof studentKeys.listNonSubscription>[0],
  ) =>
    queryOptions({
      queryKey: studentKeys.listNonSubscription(filters),
      queryFn: () =>
        studentApi.list({
          type: "non_subscription",
          page: filters.nonSubPage,
          search: filters.search || undefined,
          grade: filters.gradeFilter || undefined,
          status: filters.statusFilter || undefined,
        }),
    }),
  listDeleted: (filters: Parameters<typeof studentKeys.listDeleted>[0]) =>
    queryOptions({
      queryKey: studentKeys.listDeleted(filters),
      queryFn: () =>
        studentApi.list({
          deleted: 1,
          search: filters.search || undefined,
          grade: filters.gradeFilter || undefined,
        }),
    }),
  payments: (id: number) =>
    queryOptions({
      queryKey: studentKeys.payments(id),
      queryFn: () => studentApi.payments(id),
    }),
  orders: (id: number, page: number) =>
    queryOptions({
      queryKey: studentKeys.orders(id, page),
      queryFn: () => studentApi.orders(id, page),
    }),
  downgradePreview: (id: number) =>
    queryOptions({
      queryKey: studentKeys.downgradePreview(id),
      queryFn: () => studentApi.downgradeSubscriptionPreview(id),
    }),
  contacts: (id: number) =>
    queryOptions({
      queryKey: studentKeys.contacts(id),
      queryFn: () => contactApi.list(id),
    }),
};
