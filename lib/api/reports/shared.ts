import { apiClient } from "../client";

export async function exportReport(
  path: string,
  params?: Record<string, string | number | undefined>,
  filename?: string,
): Promise<void> {
  const filtered = params
    ? Object.fromEntries(
        Object.entries(params).filter(
          (entry): entry is [string, string | number] => entry[1] !== undefined,
        ),
      )
    : undefined;
  await apiClient.download(
    `/${path}/export`,
    filtered as Record<string, string | number | boolean | undefined>,
    filename,
  );
}

export interface PaginatedMeta {
  current_page: number;
  last_page: number;
  total: number;
  per_page: number;
}
