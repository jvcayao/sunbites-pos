import { queryOptions, skipToken } from "@tanstack/react-query";

import { inventoryApi } from "@/lib/api/inventory";

import type { InventoryHistoryFilters } from "@/types/inventory";

export const inventoryKeys = {
  all: ["references-inventory"] as const,
  pos: ["pos-inventory"] as const,
  logs: (itemId: number | undefined) => ["inventory-logs", itemId] as const,
  history: (filters: InventoryHistoryFilters, page: number) =>
    ["inventory-history", filters, page] as const,
};

export const inventoryQueries = {
  list: () =>
    queryOptions({
      queryKey: inventoryKeys.all,
      queryFn: inventoryApi.list,
    }),
  pos: () =>
    queryOptions({
      queryKey: inventoryKeys.pos,
      queryFn: inventoryApi.listForPos,
    }),
  logs: (itemId: number | undefined) =>
    queryOptions({
      queryKey: inventoryKeys.logs(itemId),
      queryFn:
        itemId === undefined ? skipToken : () => inventoryApi.logs(itemId),
    }),
  history: (filters: InventoryHistoryFilters, page: number) =>
    queryOptions({
      queryKey: inventoryKeys.history(filters, page),
      queryFn: () => inventoryApi.history({ ...filters, page }),
    }),
};
