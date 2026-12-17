"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { formatDateTime } from "@/lib/format";

import { CategoryBadge } from "./category-badge";

import type { ActivityLogRow } from "@/lib/api/reports";

interface ActivityRowProps {
  row: ActivityLogRow;
}

export function ActivityRow({ row }: ActivityRowProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <tr
        className="cursor-pointer hover:bg-muted/20"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
      >
        <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
          {formatDateTime(row.created_at)}
        </td>
        <td className="px-4 py-2.5 text-foreground">
          {row.causer_name ?? "System"}
        </td>
        <td className="px-4 py-2.5 text-muted-foreground max-w-[240px] truncate">
          {row.description}
        </td>
        <td className="px-4 py-2.5">
          <CategoryBadge category={row.log_name} />
        </td>
        <td className="px-4 py-2.5 text-xs text-muted-foreground">
          {row.subject_type
            ? `${row.subject_type.split("\\").pop()} #${row.subject_id}`
            : "—"}
        </td>
        <td className="px-4 py-2.5 text-muted-foreground">
          {expanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={6} className="bg-muted/10 px-4 py-3">
            <pre className="text-xs text-muted-foreground overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3">
              {JSON.stringify(row.properties, null, 2)}
            </pre>
          </td>
        </tr>
      )}
    </>
  );
}
