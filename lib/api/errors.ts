import type { ApiError } from "@/types/auth";

export function isForbiddenError(error: unknown): error is ApiError {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    (error as ApiError).status === 403
  );
}
