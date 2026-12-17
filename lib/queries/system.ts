import { queryOptions } from "@tanstack/react-query";

import { systemConfigApi } from "@/lib/api/system-configurations";

export const systemKeys = {
  all: ["system-configurations"] as const,
};

export const systemQueries = {
  configurations: () =>
    queryOptions({
      queryKey: systemKeys.all,
      queryFn: systemConfigApi.list,
    }),
};
