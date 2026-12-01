import { queryOptions } from "@tanstack/react-query";

import { studentApi } from "@/lib/api/students";

export const enrollmentKeys = {
  formData: ["enrollment-form-data"] as const,
};

export const enrollmentQueries = {
  formData: () =>
    queryOptions({
      queryKey: enrollmentKeys.formData,
      queryFn: () => studentApi.enrollmentFormData(),
    }),
};
