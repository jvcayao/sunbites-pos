import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

export interface WalletReportRow {
  id: number;
  student_name: string;
  grade_level: string;
  current_balance: number;
  outstanding_credit: number;
  total_credited: number;
  total_debited: number;
  last_transaction: string | null;
}

export interface WalletSummary {
  /** Wallet deposits. Labelled "Total Deposits" in the UI — "credits" here means money
   *  paid IN, which is the opposite of the Credit column's meaning (debt owed). */
  total_credits: number;
  total_debits: number;
  net_movement: number;
  students_below_100: number;
  /** Branch-wide outstanding credit; always agrees with the credit report's
   *  net_outstanding because both derive from students.credit_balance. */
  total_outstanding_credit: number;
  students_with_credit: number;
}

export interface WalletHistoryItem {
  id: number;
  date: string;
  description: string;
  amount: number;
  added_by?: string; // top-ups only
}

export interface WalletHistoryParams {
  type: "purchases" | "topups";
  search?: string;
  per_page?: number;
  page?: number;
}

export const wallet = (params: Record<string, string | undefined>) =>
  apiClient.get<{
    data: WalletReportRow[];
    meta: PaginatedMeta;
    summary: WalletSummary;
  }>("/reports/wallet", {
    params: params as Record<string, string | number | boolean | undefined>,
  });

export const walletHistory = (studentId: number, params: WalletHistoryParams) =>
  apiClient.get<{ data: WalletHistoryItem[]; meta: PaginatedMeta }>(
    `/reports/wallet/${studentId}/history`,
    {
      params: params as unknown as Record<
        string,
        string | number | boolean | undefined
      >,
    },
  );
