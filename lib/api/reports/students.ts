import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

export interface PaymentHistoryEntry {
  month: string;
  month_label: string;
  year: number;
  status: "paid" | "unpaid" | "voided" | "no_record";
}

export interface StudentReportRow {
  id: number;
  full_name: string;
  student_number: string;
  grade_level: string;
  section: string | null;
  status: string;
  wallet_balance: number;
  total_spent: number;
  notes: string | null;
  allergies: string | null;
  payment_history: PaymentHistoryEntry[] | null;
}

export interface StudentReportSummary {
  total: number;
  grade_breakdown: Record<string, number>;
  status_breakdown: Record<string, number>;
}

export const students = (params: Record<string, string | number | undefined>) =>
  apiClient.get<{
    data: StudentReportRow[];
    meta: PaginatedMeta;
    summary: StudentReportSummary;
  }>("/reports/students", {
    params: params as Record<string, string | number | boolean | undefined>,
  });
