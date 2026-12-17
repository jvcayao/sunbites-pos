import { queryOptions } from "@tanstack/react-query";

import { reportApi } from "@/lib/api/reports";

import type { InventoryHistoryState } from "@/lib/api/reports";

export const reportKeys = {
  dashboard: ["dashboard"] as const,
  activity: (params: Parameters<typeof reportApi.activity>[0]) =>
    ["reports-activity", params] as const,
  billing: (params: Parameters<typeof reportApi.billing>[0]) =>
    ["reports-billing", params] as const,
  credits: (params: Parameters<typeof reportApi.credits>[0]) =>
    ["reports-credits", params] as const,
  dailySummary: (date: Parameters<typeof reportApi.dailySummary>[0]) =>
    ["reports-daily-summary", date] as const,
  inventorySnapshot: ["reports-inventory"] as const,
  inventoryHistory: (filters: InventoryHistoryState, page: number) =>
    ["reports-inventory-history", filters, page] as const,
  sales: (params: Parameters<typeof reportApi.sales>[0]) =>
    ["reports-sales", params] as const,
  students: (params: Parameters<typeof reportApi.students>[0]) =>
    ["reports-students", params] as const,
  subscription: (params: Parameters<typeof reportApi.subscriptionUsage>[0]) =>
    ["reports-subscription", params] as const,
  wallet: (params: Parameters<typeof reportApi.wallet>[0]) =>
    ["reports-wallet", params] as const,
};

export const reportQueries = {
  dashboard: () =>
    queryOptions({
      queryKey: reportKeys.dashboard,
      queryFn: reportApi.dashboard,
    }),
  activity: (params: Parameters<typeof reportApi.activity>[0]) =>
    queryOptions({
      queryKey: reportKeys.activity(params),
      queryFn: () => reportApi.activity(params),
    }),
  billing: (params: Parameters<typeof reportApi.billing>[0]) =>
    queryOptions({
      queryKey: reportKeys.billing(params),
      queryFn: () => reportApi.billing(params),
    }),
  credits: (params: Parameters<typeof reportApi.credits>[0]) =>
    queryOptions({
      queryKey: reportKeys.credits(params),
      queryFn: () => reportApi.credits(params),
    }),
  dailySummary: (date: Parameters<typeof reportApi.dailySummary>[0]) =>
    queryOptions({
      queryKey: reportKeys.dailySummary(date),
      queryFn: () => reportApi.dailySummary(date),
    }),
  inventorySnapshot: () =>
    queryOptions({
      queryKey: reportKeys.inventorySnapshot,
      queryFn: () => reportApi.inventory(),
    }),
  inventoryHistory: (filters: InventoryHistoryState, page: number) =>
    queryOptions({
      queryKey: reportKeys.inventoryHistory(filters, page),
      queryFn: () =>
        reportApi.inventory({
          from: filters.from || undefined,
          to: filters.to || undefined,
          type: filters.type || undefined,
          item_id: filters.item_id,
          page,
          include_logs: true,
          include_discrepancy: true,
        }),
    }),
  sales: (params: Parameters<typeof reportApi.sales>[0]) =>
    queryOptions({
      queryKey: reportKeys.sales(params),
      queryFn: () => reportApi.sales(params),
    }),
  students: (params: Parameters<typeof reportApi.students>[0]) =>
    queryOptions({
      queryKey: reportKeys.students(params),
      queryFn: () => reportApi.students(params),
    }),
  subscription: (params: Parameters<typeof reportApi.subscriptionUsage>[0]) =>
    queryOptions({
      queryKey: reportKeys.subscription(params),
      queryFn: () => reportApi.subscriptionUsage(params),
    }),
  wallet: (params: Parameters<typeof reportApi.wallet>[0]) =>
    queryOptions({
      queryKey: reportKeys.wallet(params),
      queryFn: () => reportApi.wallet(params),
    }),
};
