"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { studentApi } from "@/lib/api/students";
import { studentKeys } from "@/lib/queries/students";

import type { Student } from "@/types/student";

// ---------------------------------------------------------------------------
// DeletedStudentCard
// ---------------------------------------------------------------------------

interface DeletedStudentCardProps {
  student: Student;
}

export function DeletedStudentCard({ student }: DeletedStudentCardProps) {
  const queryClient = useQueryClient();

  const restoreMutation = useMutation({
    mutationFn: () => studentApi.restore(student.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.listAll });
      toast.success("Student restored.");
    },
  });

  const removedDate = student.deleted_at
    ? new Date(student.deleted_at).toLocaleDateString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <div className="rounded-xl border border-destructive/30 bg-card p-4 opacity-75">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground">
          {student.first_name.charAt(0).toUpperCase()}
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-foreground truncate line-through text-muted-foreground">
            {student.full_name}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {student.grade_level}
            {student.section ? ` · ${student.section}` : ""}
          </p>
          {removedDate && (
            <p className="text-xs text-destructive mt-0.5">
              Removed: {removedDate}
            </p>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => restoreMutation.mutate()}
          disabled={restoreMutation.isPending}
          className="shrink-0"
        >
          {restoreMutation.isPending ? "Restoring…" : "Restore"}
        </Button>
      </div>
    </div>
  );
}
