import { apiClient } from "../client";

export interface DashboardData {
  total_students: number;
  enrolled_count: number;
  meals_today: number;
  revenue_today: number;
  walk_in_orders: number;
  wallet_payment_orders: number;
  recent_orders: Array<{
    id: number;
    receipt_number: string;
    created_at: string;
    student: string | null;
    items: Array<{ name: string; quantity: number }>;
    payment_method: string | null;
    total: number;
  }>;
  low_stock: Array<{
    id: number;
    name: string;
    unit: string;
    quantity: number;
    restock_threshold: number;
    status: "out" | "low";
  }>;
  low_stock_total_count: number;
  credit_alerts: Array<{
    id: number;
    full_name: string;
    grade_level: string;
    credit_balance: number;
  }>;
  credit_alerts_total_count: number;
  top_items: Array<{ id: number; name: string; quantity_sold: number }>;
  staff_roster: Array<{
    id: number;
    full_name: string;
    roles: string[];
    status: "Working" | "Off" | "OnLeave" | "Emergency" | "OnBreak";
  }>;
}

export const dashboard = () => apiClient.get<DashboardData>("/dashboard");

export const updateStaffStatus = (userId: number, status: string) =>
  apiClient.post<{ id: number; user_id: number; status: string }>(
    "/dashboard/staff-status",
    { user_id: userId, status },
  );
