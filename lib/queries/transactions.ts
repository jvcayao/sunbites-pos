import { queryOptions } from "@tanstack/react-query";

import { orderApi } from "@/lib/api/orders";

import type { TransactionListParams } from "@/types/order";

export const transactionKeys = {
  all: ["pos-transactions"] as const,
  list: (params: TransactionListParams) =>
    ["pos-transactions", params] as const,
};

export const transactionQueries = {
  list: (params: TransactionListParams) =>
    queryOptions({
      queryKey: transactionKeys.list(params),
      queryFn: () => orderApi.transactions(params),
    }),
};
