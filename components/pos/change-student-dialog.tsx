import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { PosStudent } from "@/types/order";

interface ChangeStudentDialogProps {
  currentStudent: PosStudent;
  newStudent: PosStudent;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ChangeStudentDialog({
  currentStudent,
  newStudent,
  onConfirm,
  onCancel,
}: ChangeStudentDialogProps) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Switch Student?</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2 text-sm">
          <p className="text-muted-foreground">A new QR code was scanned.</p>
          <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
            <div>
              <p className="text-xs text-muted-foreground">Current</p>
              <p className="font-medium">{currentStudent.full_name}</p>
              <p className="text-xs text-muted-foreground">
                {currentStudent.grade_level}
              </p>
            </div>
            <div className="border-t border-border pt-2">
              <p className="text-xs text-muted-foreground">New</p>
              <p className="font-medium">{newStudent.full_name}</p>
              <p className="text-xs text-muted-foreground">
                {newStudent.grade_level}
              </p>
              <span className="mt-1 inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                Enrolled
              </span>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onCancel}>
            No, Keep Current
          </Button>
          <Button onClick={onConfirm}>Yes, Switch</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
