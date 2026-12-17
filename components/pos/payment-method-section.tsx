import { cn } from "@/lib/utils";

import type { OrderPaymentMethod, PosStudent } from "@/types/order";

const PAYMENT_METHOD_CONFIG: Record<
  OrderPaymentMethod,
  { label: string; icon: string }
> = {
  cash: { label: "Cash", icon: "💵" },
  gcash: { label: "GCash", icon: "📱" },
  wallet: { label: "Wallet", icon: "👛" },
  subscription: { label: "Subscription", icon: "📋" },
};

interface PaymentMethodSectionProps {
  paymentMethod: OrderPaymentMethod;
  setPaymentMethod: (method: OrderPaymentMethod) => void;
  setUseCredit: (value: boolean) => void;
  isWalkIn: boolean;
  student: PosStudent | null;
  amountTendered: string;
  setAmountTendered: (value: string) => void;
  tendered: number;
  change: number;
  referenceNumber: string;
  setReferenceNumber: (value: string) => void;
  walletBalance: number;
  walletAfter: number;
  isWalletInsufficient: boolean;
}

export function PaymentMethodSection({
  paymentMethod,
  setPaymentMethod,
  setUseCredit,
  isWalkIn,
  student,
  amountTendered,
  setAmountTendered,
  tendered,
  change,
  referenceNumber,
  setReferenceNumber,
  walletBalance,
  walletAfter,
  isWalletInsufficient,
}: PaymentMethodSectionProps) {
  return (
    <>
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
    </>
  );
}
