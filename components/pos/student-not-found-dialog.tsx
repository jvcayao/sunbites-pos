import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface StudentNotFoundDialogProps {
  open: boolean;
  onClose: () => void;
}

export function StudentNotFoundDialog({
  open,
  onClose,
}: StudentNotFoundDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Student Not Found</DialogTitle>
        </DialogHeader>
        <p className="py-2 text-sm text-muted-foreground">
          No student was found matching this QR code. Please try scanning again
          or search by name.
        </p>
        <div className="flex justify-end pt-1">
          <Button onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
