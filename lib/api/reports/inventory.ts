import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

import type { InventoryStatus } from "@/types/inventory";

export type InventoryReportStatus = InventoryStatus;

export interface InventoryReportRow {
  id: number;
  name: string;
  unit: string;
  quantity: number;
  restock_threshold: number;
  overstock_threshold: number | null;
  cost_per_unit: number | null;
  status: InventoryReportStatus;
  updated_at: string;
}

export interface InventoryReportLog {
  id: number;
  item_name_snapshot: string;
  type: string;
  type_label: string;
  quantity_change: string;
  stock_after: string;
  reason: string;
  adjusted_by: string | null;
  created_at: string;
  order_id: number | null;
}

export interface InventoryDiscrepancyRow {
  inventory_item_id: number;
  item_name: string;
  adjustment_count: number;
  net_change: number;
  last_adjusted_at: string;
}

export interface InventoryReportFilters {
  from?: string;
  to?: string;
  type?: string;
  item_id?: number;
  status?: string;
  page?: number;
  per_page?: number;
  discrepancy_page?: number;
  include_logs?: boolean;
  include_discrepancy?: boolean;
}

export interface InventoryHistoryState {
  from: string;
  to: string;
  type: string;
  item_id?: number;
}

export const inventory = (params?: InventoryReportFilters) =>
  apiClient.get<{
    items: { data: InventoryReportRow[]; meta: PaginatedMeta };
    summary: {
      total_items: number;
      out_of_stock: number;
      below_threshold: number;
      over_stock: number;
    };
    logs?: { data: InventoryReportLog[]; meta: PaginatedMeta };
    discrepancy?: { data: InventoryDiscrepancyRow[]; meta: PaginatedMeta };
  }>("/reports/inventory", {
    params: params as Record<string, string | number | boolean | undefined>,
  });
