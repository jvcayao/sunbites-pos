"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { studentApi } from "@/lib/api/students";
import { studentKeys } from "@/lib/queries/students";

import type { Student } from "@/types/student";

// ---------------------------------------------------------------------------
// RemoveStudentDialog
// ---------------------------------------------------------------------------

interface RemoveStudentDialogProps {
  open: boolean;
  onClose: () => void;
  student: Student | null;
}

export function RemoveStudentDialog({
  open,
  onClose,
  student,
}: RemoveStudentDialogProps) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => studentApi.destroy(student!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studentKeys.listAll });
      onClose();
    },
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove {student?.full_name}?</DialogTitle>
          <DialogDescription>
            This action cannot be undone. The student record will be deleted.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Removing…" : "Remove Student"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
