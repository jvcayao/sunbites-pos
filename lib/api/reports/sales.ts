import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

export interface SalesSummary {
  total_revenue: number;
  total_orders: number;
  avg_order_value: number;
  total_discounts: number;
  net_revenue: number;
}

export interface SalesOrder {
  id: number;
  receipt_number: string;
  created_at: string;
  student: { id: number; full_name: string } | null;
  cashier: { id: number; first_name: string; last_name: string };
  items: Array<{ name: string; quantity: number; price: string }>;
  payment_method: string;
  discount_amount: string;
  total: string;
}

export const sales = (
  params: Record<string, string | number | boolean | undefined>,
) =>
  apiClient.get<{
    data: SalesOrder[];
    meta: PaginatedMeta;
    summary: SalesSummary;
  }>("/reports/sales", { params });
