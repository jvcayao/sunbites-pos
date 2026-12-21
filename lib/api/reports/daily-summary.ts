import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

export interface DailySummaryData {
  date: string;
  total_orders: number;
  total_discounts: number;
  total_revenue: number;
  payment_breakdown: Array<{ method: string; count: number; amount: number }>;
  cashier_breakdown: Array<{
    cashier_name: string;
    orders: number;
    amount: number;
  }>;
  items_sold: {
    data: Array<{ name: string; quantity_sold: number }>;
    meta: PaginatedMeta;
  };
  /**
   * Credit collected today. Deliberately NOT part of total_revenue — that revenue was
   * already booked on the original order date, so adding it again would double-count.
   * `from_wallet` moves an existing balance and brings no cash into the drawer.
   */
  credit_collections: {
    total: number;
    count: number;
    cash: number;
    gcash: number;
    bank_transfer: number;
    from_wallet: number;
    expected_in_drawer: number;
  };
}

export const dailySummary = (date?: string, page?: number) =>
  apiClient.get<DailySummaryData>("/reports/daily-summary", {
    params: { date, page },
  });
