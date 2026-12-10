import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

export interface BillingSummary {
  total_subscribers: number;
  total_collected: number;
  total_outstanding: number;
  collection_rate: number;
}

export interface BillingPayment {
  id: number;
  school_month: string;
  year: number;
  status: "paid" | "unpaid" | "voided";
  amount: string;
  recorded_at: string | null;
  student: {
    id: number;
    first_name: string;
    last_name: string;
    full_name: string;
    grade_level: string;
    section: string | null;
    student_number: string;
  };
  recorder: { id: number; first_name: string; last_name: string } | null;
}

export const billing = (params: Record<string, string | number | undefined>) =>
  apiClient.get<{
    data: BillingPayment[];
    meta: PaginatedMeta;
    summary: BillingSummary;
  }>("/reports/billing", {
    params: params as Record<string, string | number | boolean | undefined>,
  });
