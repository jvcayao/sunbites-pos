"use client";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import type { CartItem } from "@/lib/store/cart";
import type { OrderPaymentMethod, PosStudent } from "@/types/order";

interface ConfirmPurchaseDialogProps {
  open: boolean;
  isWalkIn: boolean;
  student: PosStudent | null;
  items: CartItem[];
  discountAmount: number;
  total: number;
  paymentMethod: OrderPaymentMethod;
  tendered: number;
  isPending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmPurchaseDialog({
  open,
  isWalkIn,
  student,
  items,
  discountAmount,
  total,
  paymentMethod,
  tendered,
  isPending,
  onConfirm,
  onCancel,
}: ConfirmPurchaseDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Confirm Purchase</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Customer</span>
            <span className="font-medium">
              {isWalkIn || !student ? "Walk-In" : student.full_name}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Items</span>
            <span className="font-medium">
              {items.reduce((s, i) => s + i.quantity, 0)}
            </span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-destructive">
              <span>Discount</span>
              <span>−₱{discountAmount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
            <span>Total</span>
            <span>₱{total.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Payment</span>
            <span className="font-medium capitalize">{paymentMethod}</span>
          </div>
          {paymentMethod === "cash" && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Change</span>
              <span className="font-medium">
                ₱{Math.max(0, tendered - total).toFixed(2)}
              </span>
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={isPending}>
            Proceed
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
