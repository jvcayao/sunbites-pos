import { queryOptions } from "@tanstack/react-query";

import { inventoryApi } from "@/lib/api/inventory";
import { posMenuItemApi } from "@/lib/api/pos-menu-items";
import { subscriptionConfigApi } from "@/lib/api/pos-subscription-config";

export const menuKeys = {
  all: ["pos-menu-items"] as const,
  ingredients: (menuItemId: number) =>
    ["menu-item-ingredients", menuItemId] as const,
  subscriptionConfig: ["pos-subscription-config"] as const,
};

export const menuQueries = {
  list: () =>
    queryOptions({
      queryKey: menuKeys.all,
      queryFn: posMenuItemApi.list,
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
