import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

export interface ActivityLogRow {
  id: number;
  created_at: string;
  causer_name: string | null;
  description: string;
  log_name: string;
  subject_type: string | null;
  subject_id: number | null;
  /** An empty activitylog Collection serializes as `[]`, not `{}`. */
  properties: Record<string, unknown> | [];
}

export const activity = (params: Record<string, string | number | undefined>) =>
  apiClient.get<{ data: ActivityLogRow[]; meta: PaginatedMeta }>(
    "/reports/activity",
    {
      params: params as Record<string, string | number | boolean | undefined>,
    },
  );
