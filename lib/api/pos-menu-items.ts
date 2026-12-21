import { apiClient } from "./client";

import type {
  CreateMenuItemPayload,
  ListMenuItemsParams,
  PosMenuItem,
  UpdateMenuItemPayload,
} from "@/types/pos-menu-item";
import type { PaginatedResponse } from "@/types/inventory";

export const posMenuItemApi = {
  list: (params?: ListMenuItemsParams) =>
    apiClient.get<PaginatedResponse<PosMenuItem>>("/pos/menu-items", {
      params: params as Record<string, string | number | boolean | undefined>,
    }),

  create: (payload: CreateMenuItemPayload) =>
    // is_available/sort_order's DB defaults aren't reflected on the model Eloquent just inserted.
    apiClient.post<
      Omit<PosMenuItem, "is_available" | "sort_order"> & {
        is_available: null;
        sort_order: null;
      }
    >("/pos/menu-items", payload),

  update: (id: number, payload: UpdateMenuItemPayload) =>
    apiClient.put<PosMenuItem>(`/pos/menu-items/${id}`, payload),

  toggle: (id: number) =>
    apiClient.post<{ is_available: boolean }>(`/pos/menu-items/${id}/toggle`),

  destroy: (id: number) =>
    apiClient.delete<{ message: string }>(`/pos/menu-items/${id}`),
};
