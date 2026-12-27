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
  creditsOutstanding: (
    params: Parameters<typeof reportApi.creditsOutstanding>[0],
  ) => ["reports-credits-outstanding", params] as const,
  creditsOutstandingHistory: (studentId: number, type: "charged" | "paid") =>
    ["reports-credits-outstanding-history", studentId, type] as const,
  dailySummary: (date: Parameters<typeof reportApi.dailySummary>[0], page: number) =>
    ["reports-daily-summary", date, page] as const,
  inventorySnapshot: (statusFilter: string, page: number) =>
    ["reports-inventory", statusFilter, page] as const,
  inventoryHistory: (
    filters: InventoryHistoryState,
    page: number,
    discrepancyPage: number,
  ) => ["reports-inventory-history", filters, page, discrepancyPage] as const,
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
  creditsOutstanding: (
    params: Parameters<typeof reportApi.creditsOutstanding>[0],
  ) =>
    queryOptions({
      queryKey: reportKeys.creditsOutstanding(params),
      queryFn: () => reportApi.creditsOutstanding(params),
    }),
  dailySummary: (
    date: Parameters<typeof reportApi.dailySummary>[0],
    page = 1,
  ) =>
    queryOptions({
      queryKey: reportKeys.dailySummary(date, page),
      queryFn: () => reportApi.dailySummary(date, page),
    }),
  inventorySnapshot: (statusFilter = "", page = 1) =>
    queryOptions({
      queryKey: reportKeys.inventorySnapshot(statusFilter, page),
      queryFn: () =>
        reportApi.inventory({
          status: statusFilter || undefined,
          page,
        }),
    }),
  inventoryHistory: (
    filters: InventoryHistoryState,
    page: number,
    discrepancyPage = 1,
  ) =>
    queryOptions({
      queryKey: reportKeys.inventoryHistory(filters, page, discrepancyPage),
      queryFn: () =>
        reportApi.inventory({
          from: filters.from || undefined,
          to: filters.to || undefined,
          type: filters.type || undefined,
          item_id: filters.item_id,
          page,
          discrepancy_page: discrepancyPage,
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
