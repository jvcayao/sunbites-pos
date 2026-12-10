"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { reportApi } from "@/lib/api/reports";
import { reportKeys } from "@/lib/queries/reports";

import { StatusBadge } from "./status-badge";

import type { ApiError } from "@/types/auth";
import type { DashboardData } from "@/lib/api/reports";

// ---------------------------------------------------------------------------
// Staff Roster Widget
// ---------------------------------------------------------------------------

interface StaffRosterWidgetProps {
  roster: DashboardData["staff_roster"];
}

export function StaffRosterWidget({ roster }: StaffRosterWidgetProps) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ userId, status }: { userId: number; status: string }) =>
      reportApi.updateStaffStatus(userId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reportKeys.dashboard });
    },
    onError: (err: ApiError) => {
      toast.error(err.message ?? "Failed to update staff status.");
    },
  });

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="border-b border-border px-4 py-3">
        <h2 className="font-semibold text-foreground">Staff Roster</h2>
        <p className="text-xs text-muted-foreground">Update staff status</p>
      </div>
      <div className="divide-y divide-border">
        {roster.map((staff) => (
          <div key={staff.id} className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {staff.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {staff.full_name}
              </p>
              <p className="truncate text-xs capitalize text-muted-foreground">
                {staff.roles.join(", ")}
              </p>
            </div>
            <StatusBadge status={staff.status} />
            <Select
              value={staff.status}
              onValueChange={(val) => {
                if (val) mutation.mutate({ userId: staff.id, status: val });
              }}
            >
              <SelectTrigger
                className="w-[120px] h-8 text-xs"
                aria-label={`Status for ${staff.full_name}`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["Working", "Off", "OnLeave", "Emergency", "OnBreak"].map(
                  (s) => (
                    <SelectItem key={s} value={s} className="text-xs">
                      {s}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>
        ))}
        {roster.length === 0 && (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">
            No staff on roster.
          </p>
        )}
      </div>
    </div>
  );
}
