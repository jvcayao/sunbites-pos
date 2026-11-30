import { cn } from "@/lib/utils";

import { formatDateTime, formatPeso } from "./credits-report-screen";

import type { CreditRow } from "@/lib/api/reports";

interface Props {
  row: CreditRow;
}

function TypeBadge({
  type,
}: {
  type: "charged" | "settled" | "waived" | "voided";
}) {
  const map = {
    charged: "bg-red-100 text-red-700 border-red-300",
    settled: "bg-green-100 text-green-700 border-green-300",
    // Amber, deliberately distinct from settled: a waive collects no money.
    waived: "bg-amber-100 text-amber-800 border-amber-300",
    voided: "bg-muted text-muted-foreground border-border",
  };
  return (
    <span
      className={cn(
        "text-[11px] font-bold px-2 py-0.5 rounded-full border capitalize",
        map[type],
      )}
    >
      {type}
    </span>
  );
}

export function CreditTableRow({ row }: Props) {
  return (
    <tr className="hover:bg-muted/20">
      <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
        {formatDateTime(row.created_at)}
      </td>
      <td className="px-4 py-2.5">
        <p className="font-medium text-foreground">{row.student.full_name}</p>
        <p className="text-xs font-mono text-muted-foreground">
          {row.student.student_number}
        </p>
      </td>
      <td className="px-4 py-2.5 text-muted-foreground">
        {row.student.grade_level}
      </td>
      <td className="px-4 py-2.5">
        <TypeBadge type={row.type} />
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-right font-semibold",
          row.type === "charged" && "text-red-600",
          row.type === "settled" && "text-green-700",
        )}
      >
        {formatPeso(row.amount)}
      </td>
      <td className="px-4 py-2.5 max-w-[160px] truncate text-muted-foreground">
        {row.notes ?? "—"}
      </td>
      <td className="px-4 py-2.5 text-muted-foreground">
        {row.performed_by ?? "—"}
      </td>
    </tr>
  );
}
