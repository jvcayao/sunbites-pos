"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

import { cn } from "@/lib/utils";
import { orderApi } from "@/lib/api/orders";
import { transactionKeys } from "@/lib/queries/transactions";
import { useAuthStore } from "@/lib/store/auth";
import { useCartStore } from "@/lib/store/cart";
import { can } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CartItemRow } from "@/components/pos/cart-item-row";
import { ConfirmPurchaseDialog } from "@/components/pos/confirm-purchase-dialog";
import { InsufficientFundsModal } from "@/components/pos/insufficient-funds-modal";

import type { ApiError } from "@/types/auth";
import type { Order, OrderPaymentMethod } from "@/types/order";

type DiscountType = "percent" | "fixed";

const PAYMENT_METHOD_CONFIG: Record<
  OrderPaymentMethod,
  { label: string; icon: string }
> = {
  cash: { label: "Cash", icon: "💵" },
  gcash: { label: "GCash", icon: "📱" },
  wallet: { label: "Wallet", icon: "👛" },
  subscription: { label: "Subscription", icon: "📋" },
};

const discountAmountSchema = z
  .string()
  .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, "Invalid amount");

interface Props {
  onOrderComplete: (order: Order) => void;
  className?: string;
}

export function CartPanel({ onOrderComplete, className }: Props) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const items = useCartStore((s) => s.items);
  const student = useCartStore((s) => s.student);
  const isWalkIn = useCartStore((s) => s.isWalkIn);
  const paymentMethod = useCartStore((s) => s.paymentMethod);
  const notes = useCartStore((s) => s.notes);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);
  const setPaymentMethod = useCartStore((s) => s.setPaymentMethod);
  const setNotes = useCartStore((s) => s.setNotes);

  const [amountTendered, setAmountTendered] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("fixed");
  const [discountInput, setDiscountInput] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [showInsufficientFunds, setShowInsufficientFunds] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [useCredit, setUseCredit] = useState(false);

  const canApplyDiscount = can(user, "pos.discount");

  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  const discountValue = parseFloat(discountInput) || 0;
  const discountAmount =
    discountType === "percent"
      ? (subtotal * discountValue) / 100
      : discountValue;
  const total = Math.max(0, subtotal - discountAmount);

  const walletBalance = Number(student?.wallet_balance ?? 0);
  const walletAfter = walletBalance - total;
  const isWalletInsufficient = paymentMethod === "wallet" && walletAfter < 0;

  const tendered = parseFloat(amountTendered) || 0;
  const change = tendered - total;

  const subscriptionLimitError = (() => {
    if (paymentMethod !== "subscription" || !student?.subscription_daily_status)
      return null;
    const usageByCategory = items.reduce<Record<string, number>>(
      (acc, item) => {
        acc[item.category] = (acc[item.category] ?? 0) + item.quantity;
        return acc;
      },
      {},
    );
    for (const [cat, qty] of Object.entries(usageByCategory)) {
      const status =
        student.subscription_daily_status[
          cat as keyof typeof student.subscription_daily_status
        ];
      if (status && qty > status.remaining) {
        return `Daily ${cat} limit reached. Only ${status.remaining} remaining today.`;
      }
    }
    return null;
  })();

  const isCheckoutValid = (() => {
    if (items.length === 0) return false;
    if (paymentMethod === "cash" && tendered < total) return false;
    if (
      paymentMethod === "subscription" &&
      (!student || student.student_type !== "subscription")
    )
      return false;
    if (subscriptionLimitError) return false;
    return true;
  })();

  const checkoutMutation = useMutation({
    mutationFn: orderApi.checkout,
    onSuccess: ({ order }) => {
      queryClient.invalidateQueries({ queryKey: transactionKeys.all });
      clearCart();
      setAmountTendered("");
      setReferenceNumber("");
      setDiscountInput("");
      setDiscountReason("");
      setUseCredit(false);
      onOrderComplete(order);
    },
    onError: (err: ApiError) => {
      if (err.message?.toLowerCase().includes("insufficient")) {
        setShowInsufficientFunds(true);
        return;
      }
      toast.error(err.message ?? "Checkout failed.");
    },
  });

  function validateDiscount(): boolean {
    if (!discountInput) return true;
    const result = discountAmountSchema.safeParse(discountInput);
    if (!result.success) {
      setDiscountError("Enter a valid discount amount.");
      return false;
    }
    if (discountType === "percent" && discountValue > 100) {
      setDiscountError("Percent discount cannot exceed 100.");
      return false;
    }
    if (discountAmount > 0 && !discountReason.trim()) {
      setDiscountError("A reason is required when applying a discount.");
      return false;
    }
    return true;
  }

  function handleCheckout(overrideUseCredit = false) {
    if (!validateDiscount()) return;

    checkoutMutation.mutate({
      student_id: student?.id,
      payment_method: paymentMethod,
      items: items.map((item) => ({
        pos_menu_item_id: item.id,
        quantity: item.quantity,
      })),
      notes: notes || undefined,
      // The API recomputes the discount from type + value; sending a derived
      // amount would be ignored and the customer charged the full subtotal.
      discount_type: discountAmount > 0 ? discountType : undefined,
      discount_value: discountAmount > 0 ? discountValue : undefined,
      discount_reason: discountAmount > 0 ? discountReason : undefined,
      amount_tendered: paymentMethod === "cash" ? tendered : undefined,
      reference_number:
        paymentMethod === "gcash" ? referenceNumber || undefined : undefined,
      use_credit: overrideUseCredit || useCredit || undefined,
    });
  }

  function handleReload() {
    setShowInsufficientFunds(false);
    handleCheckout();
  }

  function handleCredit() {
    setUseCredit(true);
    setShowInsufficientFunds(false);
    handleCheckout(true);
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-0 rounded-xl border border-border bg-card",
        className,
      )}
    >
      {/* Header */}
      <div className="border-b border-border px-4 py-3">
        <h2 className="font-semibold text-foreground">Order Summary</h2>
      </div>

      {/* Items list */}
      <div className="flex-1 overflow-y-auto px-4">
        {items.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Add items from the menu.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {items.map((item) => (
              <CartItemRow
                key={item.id}
                id={item.id}
                name={item.name}
                price={item.price}
                quantity={item.quantity}
                onDecrement={() => updateQuantity(item.id, item.quantity - 1)}
                onIncrement={() => updateQuantity(item.id, item.quantity + 1)}
                onRemove={() => removeItem(item.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Order notes */}
      <div className="border-t border-border px-4 py-3">
        <Textarea
          placeholder="Order notes (optional)…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="resize-none text-xs"
          rows={2}
        />
      </div>

      {/* Discount block — admin/manager only; hidden for subscription payments */}
      {canApplyDiscount && paymentMethod !== "subscription" && (
        <div className="border-t border-border px-4 py-3 space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase">
            Discount
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDiscountType("percent")}
              className={cn(
                "flex-1 rounded-lg border py-1.5 text-xs font-medium transition-colors",
                discountType === "percent"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background text-foreground hover:bg-muted",
              )}
            >
              % Percent
            </button>
            <button
              type="button"
              onClick={() => setDiscountType("fixed")}
              className={cn(
                "flex-1 rounded-lg border py-1.5 text-xs font-medium transition-colors",
                discountType === "fixed"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background text-foreground hover:bg-muted",
              )}
            >
              ₱ Fixed
            </button>
          </div>
          <input
            type="number"
            min="0"
            step="0.01"
            aria-label="Discount amount"
            placeholder={discountType === "percent" ? "0%" : "₱0.00"}
            value={discountInput}
            onChange={(e) => {
              setDiscountInput(e.target.value);
              setDiscountError(null);
            }}
            className="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
          />
          {discountAmount > 0 && (
            <input
              type="text"
              aria-label="Discount reason"
              placeholder="Discount reason (required)"
              value={discountReason}
              onChange={(e) => {
                setDiscountReason(e.target.value);
                setDiscountError(null);
              }}
              className="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
          )}
          {discountError && (
            <p role="alert" className="text-xs text-destructive">
              {discountError}
            </p>
          )}
        </div>
      )}

      {/* Totals */}
      <div className="border-t border-border px-4 py-3 space-y-1">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Subtotal</span>
          <span>₱{subtotal.toFixed(2)}</span>
        </div>
        {discountAmount > 0 && (
          <div className="flex justify-between text-sm text-green-700">
            <span>Discount</span>
            <span>−₱{discountAmount.toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between text-base font-bold">
          <span>Total</span>
          <span>₱{total.toFixed(2)}</span>
        </div>
      </div>

      {/* Payment method */}
      <div className="border-t border-border px-4 py-3 space-y-2">
        <p className="text-xs font-semibold text-muted-foreground uppercase">
          Payment Method
        </p>
        <div className="flex gap-2">
          {(
            Object.entries(PAYMENT_METHOD_CONFIG) as [
              OrderPaymentMethod,
              { label: string; icon: string },
            ][]
          ).map(([method, config]) => {
            const isDisabled =
              (method === "wallet" && (isWalkIn || !student)) ||
              (method === "subscription" &&
                (isWalkIn ||
                  !student ||
                  student.student_type !== "subscription"));
            return (
              <button
                key={method}
                type="button"
                disabled={isDisabled}
                onClick={() => {
                  setPaymentMethod(method);
                  setUseCredit(false);
                }}
                className={cn(
                  "flex-1 rounded-xl border py-2 text-xs font-medium transition-colors",
                  paymentMethod === method
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:border-primary/50",
                  isDisabled && "cursor-not-allowed opacity-40",
                )}
              >
                <span className="block text-base leading-tight">
                  {config.icon}
                </span>
                {config.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Payment-specific inputs */}
      <div className="px-4 pt-2 space-y-2">
        {paymentMethod === "cash" && (
          <>
            <div>
              <label
                htmlFor="cash-tendered"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Amount Tendered
              </label>
              <input
                id="cash-tendered"
                type="number"
                min="0"
                step="0.01"
                placeholder="₱0.00"
                value={amountTendered}
                onChange={(e) => setAmountTendered(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
              />
            </div>
            {tendered > 0 && (
              <div
                className={cn(
                  "flex justify-between rounded-lg p-2 text-sm font-medium",
                  change >= 0
                    ? "bg-green-50 text-green-700"
                    : "bg-destructive/10 text-destructive",
                )}
              >
                <span>Change</span>
                <span>₱{change.toFixed(2)}</span>
              </div>
            )}
          </>
        )}

        {paymentMethod === "gcash" && (
          <div>
            <label
              htmlFor="gcash-ref"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Reference Number (optional)
            </label>
            <input
              id="gcash-ref"
              type="text"
              placeholder="GCash reference no."
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
          </div>
        )}

        {paymentMethod === "wallet" && student && (
          <div className="rounded-lg border border-border bg-muted/40 p-2.5 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Wallet Balance</span>
              <span>₱{walletBalance.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-medium">
              <span className="text-muted-foreground">After Purchase</span>
              <span
                className={cn(
                  walletAfter < 0 ? "text-destructive" : "text-foreground",
                )}
              >
                ₱{walletAfter.toFixed(2)}
              </span>
            </div>
            {isWalletInsufficient && (
              <p className="text-xs text-destructive">
                Insufficient balance. Reload or use a different payment method.
              </p>
            )}
          </div>
        )}

        {paymentMethod === "subscription" &&
          student?.subscription_daily_status && (
            <div className="rounded-lg border border-border bg-muted/40 p-2.5 space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground uppercase">
                Daily Usage
              </p>
              <div className="grid grid-cols-2 gap-1">
                {Object.entries(student.subscription_daily_status).map(
                  ([cat, s]) => (
                    <div
                      key={cat}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="capitalize text-muted-foreground">
                        {cat}
                      </span>
                      <span
                        className={cn(
                          "font-medium",
                          s.used >= s.limit && s.limit > 0
                            ? "text-destructive"
                            : "text-foreground",
                        )}
                      >
                        {s.used}/{s.limit}
                      </span>
                    </div>
                  ),
                )}
              </div>
            </div>
          )}
        {paymentMethod === "subscription" &&
          !student?.subscription_daily_status && (
            <div className="rounded-lg border border-border bg-muted/40 p-2.5 text-sm text-muted-foreground">
              Covered by monthly subscription
            </div>
          )}

        {paymentMethod === "subscription" &&
          student?.subscription_monthly_status && (
            <div className="rounded-lg border border-border bg-muted/40 p-2.5 space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Monthly Usage (
                {(() => {
                  const m = student.subscription_monthly_status.month;
                  return m.charAt(0).toUpperCase() + m.slice(1);
                })()}
                )
              </p>
              <div className="space-y-1">
                {Object.entries(student.subscription_monthly_status.categories)
                  .filter(([, s]) => s.allocated > 0)
                  .map(([cat, s]) => (
                    <div
                      key={cat}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="capitalize text-muted-foreground w-12">
                        {cat}
                      </span>
                      <span className="text-muted-foreground tabular-nums">
                        {s.used} / {s.allocated}
                      </span>
                      <span
                        className={cn(
                          "font-medium tabular-nums w-14 text-right",
                          s.remaining === 0
                            ? "text-destructive"
                            : s.remaining <= 5
                              ? "text-amber-600"
                              : "text-foreground",
                        )}
                      >
                        {s.remaining} left
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
      </div>

      {/* Checkout button */}
      <div className="px-4 pb-4 pt-3 space-y-2">
        {subscriptionLimitError && (
          <p role="alert" className="text-xs text-destructive text-center">
            {subscriptionLimitError}
          </p>
        )}
        <Button
          data-pos-checkout
          className="w-full"
          size="lg"
          disabled={!isCheckoutValid || checkoutMutation.isPending}
          onClick={() => setShowConfirm(true)}
        >
          {checkoutMutation.isPending ? "Processing…" : "Confirm Purchase →"}
        </Button>
      </div>

      {/* Confirm Purchase Dialog */}
      <ConfirmPurchaseDialog
        open={showConfirm}
        isWalkIn={isWalkIn}
        student={student}
        items={items}
        discountAmount={discountAmount}
        total={total}
        paymentMethod={paymentMethod}
        tendered={tendered}
        isPending={checkoutMutation.isPending}
        onConfirm={() => {
          setShowConfirm(false);
          handleCheckout();
        }}
        onCancel={() => setShowConfirm(false)}
      />

      {/* Insufficient Funds Modal */}
      {showInsufficientFunds && student && (
        <InsufficientFundsModal
          open={showInsufficientFunds}
          student={student}
          orderTotal={total}
          onReload={handleReload}
          onCredit={handleCredit}
          onCancel={() => setShowInsufficientFunds(false)}
        />
      )}
    </div>
  );
}
