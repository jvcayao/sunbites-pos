"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  SCHOOL_MONTH_VALUES,
  YEAR_MAX,
  YEAR_MIN,
} from "@/lib/validation/enrollment";

import { SectionCard } from "@/components/shared/section-card";
import { FormField } from "./form-field";

import type { SchoolMonth } from "@/types/student";

// ---------------------------------------------------------------------------
// Subscription period helpers
// ---------------------------------------------------------------------------

const SCHOOL_MONTH_LABELS: Record<SchoolMonth, string> = {
  june: "June",
  july: "July",
  august: "August",
  september: "September",
  october: "October",
  november: "November",
  december: "December",
  january: "January",
  february: "February",
  march: "March",
};

const SCHOOL_MONTH_ORDER: Record<SchoolMonth, number> = {
  june: 0,
  july: 1,
  august: 2,
  september: 3,
  october: 4,
  november: 5,
  december: 6,
  january: 7,
  february: 8,
  march: 9,
};

/**
 * Counts how many school months fall inclusively between the start and end
 * (wrapping across the academic year boundary). Returns 0 if the range is
 * invalid (end is before start).
 */
function countSubscriptionMonths(
  startMonth: SchoolMonth,
  startYear: number,
  endMonth: SchoolMonth,
  endYear: number,
): number {
  const startIdx = SCHOOL_MONTH_ORDER[startMonth];
  const endIdx = SCHOOL_MONTH_ORDER[endMonth];

  // Jan–Mar (indices 7–9) belong to the previous calendar year's school year,
  // so normalise to school year before computing the absolute position.
  const startSchoolYear = startIdx >= 7 ? startYear - 1 : startYear;
  const endSchoolYear = endIdx >= 7 ? endYear - 1 : endYear;

  const startAbs = startSchoolYear * 10 + startIdx;
  const endAbs = endSchoolYear * 10 + endIdx;

  if (endAbs < startAbs) return 0;
  return endAbs - startAbs + 1;
}

// ---------------------------------------------------------------------------
// Subscription period section
// ---------------------------------------------------------------------------

interface SubscriptionPeriodSectionProps {
  startMonth: SchoolMonth | "";
  onStartMonthChange: (value: SchoolMonth | "") => void;
  startYear: number;
  onStartYearChange: (value: number) => void;
  endMonth: SchoolMonth | "";
  onEndMonthChange: (value: SchoolMonth | "") => void;
  endYear: number;
  onEndYearChange: (value: number) => void;
  startMonthError?: string[];
  startYearError?: string[];
  endMonthError?: string[];
  endYearError?: string[];
}

export function SubscriptionPeriodSection({
  startMonth,
  onStartMonthChange,
  startYear,
  onStartYearChange,
  endMonth,
  onEndMonthChange,
  endYear,
  onEndYearChange,
  startMonthError,
  startYearError,
  endMonthError,
  endYearError,
}: SubscriptionPeriodSectionProps) {
  return (
    <SectionCard title="Subscription Period">
      <p className="text-xs text-muted-foreground">
        Select the range of school months to create payment records for this
        student.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Start Month"
          htmlFor="sub-start-month"
          required
          error={startMonthError}
        >
          <Select
            value={startMonth}
            onValueChange={(v) => onStartMonthChange((v as SchoolMonth) ?? "")}
          >
            <SelectTrigger
              id="sub-start-month"
              aria-invalid={!!startMonthError?.length}
              className={cn(startMonthError?.length && "border-destructive")}
            >
              <SelectValue placeholder="Select month…" />
            </SelectTrigger>
            <SelectContent>
              {SCHOOL_MONTH_VALUES.map((m) => (
                <SelectItem key={m} value={m}>
                  {SCHOOL_MONTH_LABELS[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          label="Start Year"
          htmlFor="sub-start-year"
          required
          error={startYearError}
        >
          <Input
            id="sub-start-year"
            type="number"
            min={YEAR_MIN}
            max={YEAR_MAX}
            value={startYear}
            onChange={(e) => onStartYearChange(Number(e.target.value))}
            aria-invalid={!!startYearError?.length}
            className={cn(startYearError?.length && "border-destructive")}
          />
        </FormField>

        <FormField
          label="End Month"
          htmlFor="sub-end-month"
          required
          error={endMonthError}
        >
          <Select
            value={endMonth}
            onValueChange={(v) => onEndMonthChange((v as SchoolMonth) ?? "")}
          >
            <SelectTrigger
              id="sub-end-month"
              aria-invalid={!!endMonthError?.length}
              className={cn(endMonthError?.length && "border-destructive")}
            >
              <SelectValue placeholder="Select month…" />
            </SelectTrigger>
            <SelectContent>
              {SCHOOL_MONTH_VALUES.map((m) => (
                <SelectItem key={m} value={m}>
                  {SCHOOL_MONTH_LABELS[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          label="End Year"
          htmlFor="sub-end-year"
          required
          error={endYearError}
        >
          <Input
            id="sub-end-year"
            type="number"
            min={YEAR_MIN}
            max={YEAR_MAX}
            value={endYear}
            onChange={(e) => onEndYearChange(Number(e.target.value))}
            aria-invalid={!!endYearError?.length}
            className={cn(endYearError?.length && "border-destructive")}
          />
        </FormField>
      </div>

      {startMonth &&
        endMonth &&
        (() => {
          const count = countSubscriptionMonths(
            startMonth as SchoolMonth,
            startYear,
            endMonth as SchoolMonth,
            endYear,
          );
          if (count <= 0) {
            return (
              <p className="text-xs text-destructive">
                End date must be on or after start date.
              </p>
            );
          }
          return (
            <div className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm">
              This will create <span className="font-bold">{count}</span>{" "}
              {count === 1 ? "month" : "months"} from{" "}
              <span className="font-semibold">
                {SCHOOL_MONTH_LABELS[startMonth as SchoolMonth]} {startYear}
              </span>{" "}
              to{" "}
              <span className="font-semibold">
                {SCHOOL_MONTH_LABELS[endMonth as SchoolMonth]} {endYear}
              </span>
              .
            </div>
          );
        })()}
    </SectionCard>
  );
}
