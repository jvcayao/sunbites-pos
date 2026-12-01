import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { DetailField } from "./pre-registration-detail-screen";

const SCHOOL_MONTHS = [
  { value: "june", label: "June" },
  { value: "july", label: "July" },
  { value: "august", label: "August" },
  { value: "september", label: "September" },
  { value: "october", label: "October" },
  { value: "november", label: "November" },
  { value: "december", label: "December" },
  { value: "january", label: "January" },
  { value: "february", label: "February" },
  { value: "march", label: "March" },
];

interface SubscriptionPeriodSectionProps {
  startMonth: string | null;
  startYear: number | null;
  endMonth: string | null;
  endYear: number | null;
  isEditable: boolean;
  onStartMonthChange: (value: string | null) => void;
  onStartYearChange: (value: number | null) => void;
  onEndMonthChange: (value: string | null) => void;
  onEndYearChange: (value: number | null) => void;
}

export function SubscriptionPeriodSection({
  startMonth,
  startYear,
  endMonth,
  endYear,
  isEditable,
  onStartMonthChange,
  onStartYearChange,
  onEndMonthChange,
  onEndYearChange,
}: SubscriptionPeriodSectionProps) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h3 className="mb-4 text-sm font-semibold text-foreground">
        Subscription Period
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <DetailField label="Start Month">
          <Select
            value={startMonth ?? ""}
            onValueChange={(v) => onStartMonthChange(v || null)}
            disabled={!isEditable}
          >
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Select month" />
            </SelectTrigger>
            <SelectContent>
              {SCHOOL_MONTHS.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DetailField>
        <DetailField label="Start Year">
          <Input
            type="number"
            value={startYear ?? ""}
            onChange={(e) =>
              onStartYearChange(e.target.value ? Number(e.target.value) : null)
            }
            disabled={!isEditable}
            placeholder="e.g. 2025"
            className="h-9"
          />
        </DetailField>
        <DetailField label="End Month">
          <Select
            value={endMonth ?? ""}
            onValueChange={(v) => onEndMonthChange(v || null)}
            disabled={!isEditable}
          >
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Select month" />
            </SelectTrigger>
            <SelectContent>
              {SCHOOL_MONTHS.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DetailField>
        <DetailField label="End Year">
          <Input
            type="number"
            value={endYear ?? ""}
            onChange={(e) =>
              onEndYearChange(e.target.value ? Number(e.target.value) : null)
            }
            disabled={!isEditable}
            placeholder="e.g. 2026"
            className="h-9"
          />
        </DetailField>
      </div>
    </section>
  );
}
