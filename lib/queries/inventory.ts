import { queryOptions, skipToken } from "@tanstack/react-query";

import { inventoryApi } from "@/lib/api/inventory";

import type { InventoryHistoryFilters, ListInventoryParams } from "@/types/inventory";

export const inventoryKeys = {
  all: ["references-inventory"] as const,
  list: (params?: ListInventoryParams) =>
    ["references-inventory", params] as const,
  options: ["references-inventory-options"] as const,
  pos: ["pos-inventory"] as const,
  posList: (page: number) => ["pos-inventory", page] as const,
  logs: (itemId: number | undefined, page: number) =>
    ["inventory-logs", itemId, page] as const,
  history: (filters: InventoryHistoryFilters, page: number) =>
    ["inventory-history", filters, page] as const,
};

export const inventoryQueries = {
  list: (params?: ListInventoryParams) =>
    queryOptions({
      queryKey: inventoryKeys.list(params),
      queryFn: () => inventoryApi.list(params),
    }),
  options: () =>
    queryOptions({
      queryKey: inventoryKeys.options,
      queryFn: inventoryApi.options,
    }),
  pos: (page = 1) =>
    queryOptions({
      queryKey: inventoryKeys.posList(page),
      queryFn: () => inventoryApi.listForPos({ page }),
    }),
  logs: (itemId: number | undefined, page = 1) =>
    queryOptions({
      queryKey: inventoryKeys.logs(itemId, page),
      queryFn:
        itemId === undefined
          ? skipToken
          : () => inventoryApi.logs(itemId, page),
    }),
  history: (filters: InventoryHistoryFilters, page: number) =>
    queryOptions({
      queryKey: inventoryKeys.history(filters, page),
      queryFn: () => inventoryApi.history({ ...filters, page }),
    }),
};
