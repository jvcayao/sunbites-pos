import { queryOptions } from "@tanstack/react-query";

import { inventoryApi } from "@/lib/api/inventory";
import { posMenuItemApi } from "@/lib/api/pos-menu-items";
import { subscriptionConfigApi } from "@/lib/api/pos-subscription-config";

import type { ListMenuItemsParams } from "@/types/pos-menu-item";

export const menuKeys = {
  all: ["pos-menu-items"] as const,
  list: (params?: ListMenuItemsParams) =>
    ["pos-menu-items", params] as const,
  ingredients: (menuItemId: number) =>
    ["menu-item-ingredients", menuItemId] as const,
  subscriptionConfig: ["pos-subscription-config"] as const,
};

export const menuQueries = {
  list: (params?: ListMenuItemsParams) =>
    queryOptions({
      queryKey: menuKeys.list(params),
      queryFn: () => posMenuItemApi.list(params),
    }),
  ingredients: (menuItemId: number) =>
    queryOptions({
      queryKey: menuKeys.ingredients(menuItemId),
      queryFn: () => inventoryApi.listIngredients(menuItemId),
    }),
  subscriptionConfig: () =>
    queryOptions({
      queryKey: menuKeys.subscriptionConfig,
      queryFn: subscriptionConfigApi.show,
    }),
};
