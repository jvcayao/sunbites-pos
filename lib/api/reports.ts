export { exportReport } from "./reports/shared";
export type { PaginatedMeta } from "./reports/shared";

export { dashboard, updateStaffStatus } from "./reports/dashboard";
export type { DashboardData } from "./reports/dashboard";

export { sales } from "./reports/sales";
export type { SalesSummary, SalesOrder } from "./reports/sales";

export { students } from "./reports/students";
export type {
  PaymentHistoryEntry,
  StudentReportRow,
  StudentReportSummary,
} from "./reports/students";

export { wallet, walletHistory } from "./reports/wallet";
export type {
  WalletReportRow,
  WalletSummary,
  WalletHistoryItem,
  WalletHistoryParams,
} from "./reports/wallet";

export { inventory } from "./reports/inventory";
export type {
  InventoryReportStatus,
  InventoryReportRow,
  InventoryReportLog,
  InventoryDiscrepancyRow,
  InventoryReportFilters,
  InventoryHistoryState,
} from "./reports/inventory";

export { dailySummary } from "./reports/daily-summary";
export type { DailySummaryData } from "./reports/daily-summary";

export { activity } from "./reports/activity";
export type { ActivityLogRow } from "./reports/activity";

export { billing } from "./reports/billing";
export type { BillingSummary, BillingPayment } from "./reports/billing";

export { credits } from "./reports/credits";
export type { CreditRow, CreditSummary } from "./reports/credits";

export {
  creditsOutstanding,
  creditsOutstandingHistory,
} from "./reports/credits-outstanding";
export type {
  OutstandingCreditRow,
  OutstandingCreditSummary,
  OutstandingCreditParams,
  CreditHistoryItem,
  OutstandingCreditHistoryParams,
} from "./reports/credits-outstanding";

export { subscriptionUsage } from "./reports/subscription";
export type {
  SubscriptionReportRow,
  HistoricalSubscriberRow,
} from "./reports/subscription";

import { dashboard, updateStaffStatus } from "./reports/dashboard";
import { sales } from "./reports/sales";
import { students } from "./reports/students";
import { wallet, walletHistory } from "./reports/wallet";
import { inventory } from "./reports/inventory";
import { dailySummary } from "./reports/daily-summary";
import { activity } from "./reports/activity";
import { billing } from "./reports/billing";
import { credits } from "./reports/credits";
import {
  creditsOutstanding,
  creditsOutstandingHistory,
} from "./reports/credits-outstanding";
import { subscriptionUsage } from "./reports/subscription";

export const reportApi = {
  dashboard,
  updateStaffStatus,
  sales,
  students,
  wallet,
  walletHistory,
  inventory,
  dailySummary,
  activity,
  billing,
  credits,
  creditsOutstanding,
  creditsOutstandingHistory,
  subscriptionUsage,
};
