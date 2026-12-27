import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

import type { CreditSettlementMethod } from "@/types/student";

export interface OutstandingCreditRow {
  id: number;
  student_name: string;
  student_number: string;
  grade_level: string;
  current_balance: number;
  outstanding_credit: number;
}

export interface OutstandingCreditSummary {
  students_with_credit: number;
  total_outstanding_credit: number;
}

export interface OutstandingCreditParams {
  search?: string;
  grade?: string;
  sort?: "name" | "credit";
  page?: number;
  per_page?: number;
}

export interface CreditHistoryItem {
  id: number;
  date: string;
  type: "charged" | "settled" | "waived";
  type_label: string;
  amount: number;
  payment_method: CreditSettlementMethod | null;
  payment_method_label: string | null;
  description: string | null;
  performed_by: string | null;
}

export interface OutstandingCreditHistoryParams {
  type: "charged" | "paid";
  page?: number;
  per_page?: number;
}

export const creditsOutstanding = (params: OutstandingCreditParams) =>
  apiClient.get<{
    data: OutstandingCreditRow[];
    meta: PaginatedMeta;
    summary: OutstandingCreditSummary;
  }>("/reports/credits/outstanding", {
    params: params as Record<string, string | number | boolean | undefined>,
  });

export const creditsOutstandingHistory = (
  studentId: number,
  params: OutstandingCreditHistoryParams,
) =>
  apiClient.get<{ data: CreditHistoryItem[]; meta: PaginatedMeta }>(
    `/reports/credits/outstanding/${studentId}/history`,
    {
      params: params as unknown as Record<
        string,
        string | number | boolean | undefined
      >,
    },
  );
