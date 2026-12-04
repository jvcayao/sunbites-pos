import { formatPeso, formatDateOrDash as formatDate } from "@/lib/format";

import { StatusBadge } from "./status-badge";

import type { BillingPayment } from "@/lib/api/reports";

interface BillingRowProps {
  row: BillingPayment;
}

export function BillingRow({ row }: BillingRowProps) {
  return (
    <tr className="hover:bg-muted/20">
      <td className="px-4 py-2.5 font-medium text-foreground">
        {row.student.full_name}
      </td>
      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
        {row.student.student_number}
      </td>
      <td className="px-4 py-2.5 text-muted-foreground">
        {row.student.grade_level}
      </td>
      <td className="px-4 py-2.5 text-muted-foreground">
        {row.student.section ?? "—"}
      </td>
      <td className="px-4 py-2.5 text-muted-foreground capitalize">
        {row.school_month} {row.year}
      </td>
      <td className="px-4 py-2.5 text-right font-semibold">
        {formatPeso(Number(row.amount))}
      </td>
      <td className="px-4 py-2.5">
        <StatusBadge status={row.status} />
      </td>
      <td className="px-4 py-2.5 text-muted-foreground">
        {formatDate(row.recorded_at)}
      </td>
      <td className="px-4 py-2.5 text-muted-foreground">
        {row.recorder
          ? `${row.recorder.first_name} ${row.recorder.last_name}`
          : "—"}
      </td>
    </tr>
  );
}
