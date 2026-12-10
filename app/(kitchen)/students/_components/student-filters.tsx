import type { Dispatch, SetStateAction } from "react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { cn } from "@/lib/utils";

import type { SchoolMonth } from "@/types/student";

import type { ActiveTab } from "./students-screen";

interface StudentFiltersProps {
  search: string;
  setSearch: (value: string) => void;
  gradeFilter: string;
  setGradeFilter: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  monthFilter: string;
  setMonthFilter: (value: string) => void;
  yearFilter: string;
  setYearFilter: (value: string) => void;
  paymentStatusFilter: string;
  setPaymentStatusFilter: (value: string) => void;
  showDeleted: boolean;
  setShowDeleted: Dispatch<SetStateAction<boolean>>;
  activeTab: ActiveTab;
  schoolMonths: { value: SchoolMonth; label: string; short: string }[];
}

export function StudentFilters({
  search,
  setSearch,
  gradeFilter,
  setGradeFilter,
  statusFilter,
  setStatusFilter,
  monthFilter,
  setMonthFilter,
  yearFilter,
  setYearFilter,
  paymentStatusFilter,
  setPaymentStatusFilter,
  showDeleted,
  setShowDeleted,
  activeTab,
  schoolMonths,
}: StudentFiltersProps) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row no-print">
      <Input
        placeholder="Search students…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="sm:max-w-xs"
        aria-label="Search students"
      />
      <Select
        value={gradeFilter}
        onValueChange={(v) => setGradeFilter(v === "all" ? "" : (v ?? ""))}
      >
        <SelectTrigger className="w-full sm:w-40" aria-label="Filter by grade">
          <SelectValue placeholder="Grade" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Grades</SelectItem>
          {[
            "Nursery",
            "Kinder 1",
            "Kinder 2",
            "Grade 1",
            "Grade 2",
            "Grade 3",
            "Grade 4",
            "Grade 5",
            "Grade 6",
          ].map((g) => (
            <SelectItem key={g} value={g}>
              {g}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {!showDeleted && (
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v === "all" ? "" : (v ?? ""))}
        >
          <SelectTrigger
            className="w-full sm:w-44"
            aria-label="Filter by status"
          >
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="enrolled">Enrolled</SelectItem>
            <SelectItem value="paused">Paused</SelectItem>
            <SelectItem value="unenrolled">Unenrolled</SelectItem>
            <SelectItem value="banned">Banned</SelectItem>
            <SelectItem value="graduated">Graduated</SelectItem>
          </SelectContent>
        </Select>
      )}

      {!showDeleted && activeTab === "subscription" && (
        <>
          <Select
            value={monthFilter}
            onValueChange={(v) => setMonthFilter(v === "all" ? "" : (v ?? ""))}
          >
            <SelectTrigger
              className="w-full sm:w-40"
              aria-label="Filter by month"
            >
              <SelectValue placeholder="Month" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Months</SelectItem>
              {schoolMonths.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={yearFilter}
            onValueChange={(v) => setYearFilter(v === "all" ? "" : (v ?? ""))}
          >
            <SelectTrigger
              className="w-full sm:w-32"
              aria-label="Filter by year"
            >
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {Array.from(
                { length: 5 },
                (_, i) => new Date().getFullYear() - 2 + i,
              ).map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={paymentStatusFilter}
            onValueChange={(v) =>
              setPaymentStatusFilter(v === "all" ? "" : (v ?? ""))
            }
          >
            <SelectTrigger
              className="w-full sm:w-40"
              aria-label="Filter by payment status"
            >
              <SelectValue placeholder="Payment" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payments</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="unpaid">Unpaid</SelectItem>
            </SelectContent>
          </Select>
        </>
      )}

      <button
        type="button"
        onClick={() => setShowDeleted((prev) => !prev)}
        className={cn(
          "rounded-lg border px-4 py-2 text-sm font-medium transition-colors sm:ml-auto",
          showDeleted
            ? "border-destructive bg-destructive text-destructive-foreground"
            : "border-border hover:bg-muted/40 text-muted-foreground",
        )}
      >
        {showDeleted ? "Hide Deleted" : "Show Deleted"}
      </button>
    </div>
  );
}
