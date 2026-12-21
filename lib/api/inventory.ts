import { apiClient } from "./client";

import type {
  AdjustStockPayload,
  AttachIngredientPayload,
  CreateInventoryItemPayload,
  InventoryHistoryFilters,
  InventoryHistoryLog,
  InventoryIngredient,
  InventoryItem,
  InventoryLog,
  ListInventoryParams,
  PaginatedResponse,
  UpdateInventoryItemPayload,
} from "@/types/inventory";

export const inventoryApi = {
  list: (params?: ListInventoryParams) =>
    apiClient.get<PaginatedResponse<InventoryItem>>("/references/inventory", {
      params: params as Record<string, string | number | boolean | undefined>,
    }),

  listForPos: (params?: { page?: number; per_page?: number }) =>
    apiClient.get<PaginatedResponse<InventoryItem>>("/pos/inventory", {
      params: params as Record<string, string | number | boolean | undefined>,
    }),

  /** Complete, unpaginated list for pickers/dropdowns that need every item, not just one page. */
  options: () =>
    apiClient.get<{ data: InventoryItem[] }>("/references/inventory/options"),

  adjust: (id: number, payload: AdjustStockPayload) =>
    apiClient.post<{ message: string; item: InventoryItem }>(
      `/pos/inventory/${id}/adjust`,
      payload,
    ),

  create: (payload: CreateInventoryItemPayload) =>
    // is_archived's DB default isn't reflected on the model Eloquent just inserted.
    apiClient.post<Omit<InventoryItem, "is_archived"> & { is_archived: null }>(
      "/references/inventory",
      payload,
    ),

  update: (id: number, payload: UpdateInventoryItemPayload) =>
    apiClient.put<InventoryItem>(`/references/inventory/${id}`, payload),

  destroy: (id: number) =>
    apiClient.delete<{ message: string }>(`/references/inventory/${id}`),

  logs: (id: number, page?: number) =>
    apiClient.get<PaginatedResponse<InventoryLog>>(
      `/references/inventory/${id}/logs`,
      { params: page ? { page } : undefined },
    ),

  history: (filters?: InventoryHistoryFilters) =>
    apiClient.get<PaginatedResponse<InventoryHistoryLog>>(
      "/references/inventory/history",
      {
        params: filters as Record<
          string,
          string | number | boolean | undefined
        >,
      },
    ),

  archive: (id: number) =>
    apiClient.patch<{ message: string }>(`/references/inventory/${id}/archive`),

  unarchive: (id: number) =>
    apiClient.patch<{ message: string }>(
      `/references/inventory/${id}/unarchive`,
    ),

  listIngredients: (menuItemId: number) =>
    apiClient.get<InventoryIngredient[]>(
      `/references/menu-items/${menuItemId}/ingredients`,
    ),

  attachIngredient: (menuItemId: number, payload: AttachIngredientPayload) =>
    apiClient.post<InventoryIngredient[]>(
      `/references/menu-items/${menuItemId}/ingredients`,
      payload,
    ),

  detachIngredient: (menuItemId: number, inventoryItemId: number) =>
    apiClient.delete<{ message: string }>(
      `/references/menu-items/${menuItemId}/ingredients/${inventoryItemId}`,
    ),
};
