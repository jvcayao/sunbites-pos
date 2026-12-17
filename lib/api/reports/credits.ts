import { apiClient } from "../client";
import type { PaginatedMeta } from "./shared";

import type { CreditSettlementMethod } from "@/types/student";

export interface CreditRow {
  id: number;
  created_at: string;
  student: {
    id: number;
    full_name: string;
    student_number: string;
    grade_level: string;
  };
  type: "charged" | "settled" | "waived" | "voided";
  amount: number;
  payment_method: CreditSettlementMethod | null;
  payment_method_label: string | null;
  reference_number: string | null;
  notes: string | null;
  /** The API returns a formatted name string, never an object. */
  performed_by: string | null;
}

export interface CreditSummary {
  total_charged: number;
  total_settled: number;
  total_waived: number;
  total_voided: number;
  net_outstanding: number;
  settled_by_method: Record<CreditSettlementMethod, number>;
  /** Settlements that brought physical money in — excludes wallet-funded ones. */
  settled_bringing_in_cash: number;
}

export const credits = (params: Record<string, string | number | undefined>) =>
  apiClient.get<{
    data: CreditRow[];
    meta: PaginatedMeta;
    summary: CreditSummary;
  }>("/reports/credits", {
    params: params as Record<string, string | number | boolean | undefined>,
  });
