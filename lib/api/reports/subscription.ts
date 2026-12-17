import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

export interface SubscriptionReportRow {
  id: number;
  full_name: string;
  student_number: string | null;
  grade_level: string;
  section: string | null;
  payment_status: "paid" | "unpaid" | "not_recorded";
  subscription_monthly_status: {
    month: string;
    year: number;
    categories: {
      meal: { allocated: number; used: number; remaining: number };
      snack: { allocated: number; used: number; remaining: number };
      drink: { allocated: number; used: number; remaining: number };
      extra: { allocated: number; used: number; remaining: number };
    };
  };
}

export interface HistoricalSubscriberRow {
  id: number;
  full_name: string;
  student_number: string | null;
  grade_level: string;
  section: string | null;
  payment_amount: number;
}

export const subscriptionUsage = (params: {
  month: string;
  year: number;
  status?: string;
  grade_level?: string;
  search?: string;
  page?: number;
}) =>
  apiClient.get<{
    data: SubscriptionReportRow[];
    meta: PaginatedMeta;
    historical_data: HistoricalSubscriberRow[];
  }>("/reports/subscription", {
    params: params as Record<string, string | number | boolean | undefined>,
  });
