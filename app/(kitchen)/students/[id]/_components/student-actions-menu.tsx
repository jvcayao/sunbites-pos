import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface StudentActionsMenuProps {
  canManageStatus: boolean;
  canWaiveCredit: boolean;
  canDeleteStudent: boolean;
  hasCreditBalance: boolean;
  onStatusPicker: () => void;
  onTopUp: () => void;
  onPrint: () => void;
  onWaiveCredit: () => void;
  onDeleteConfirm: () => void;
}

export function StudentActionsMenu({
  canManageStatus,
  canWaiveCredit,
  canDeleteStudent,
  hasCreditBalance,
  onStatusPicker,
  onTopUp,
  onPrint,
  onWaiveCredit,
  onDeleteConfirm,
}: StudentActionsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="icon" aria-label="Student actions" />
        }
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canManageStatus && (
          <DropdownMenuItem onClick={onStatusPicker}>
            Change Enrollment Status
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={onTopUp}>Top Up Wallet</DropdownMenuItem>
        <DropdownMenuItem onClick={onPrint}>Print QR Code</DropdownMenuItem>
        {canWaiveCredit && hasCreditBalance && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onWaiveCredit}>
              Waive Credit
            </DropdownMenuItem>
          </>
        )}
        {canDeleteStudent && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onDeleteConfirm}>
              Remove Student
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
