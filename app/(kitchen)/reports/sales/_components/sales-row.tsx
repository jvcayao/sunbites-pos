import { formatPeso, formatDateTime } from "@/lib/format";
import { PaymentBadge } from "@/components/shared/payment-badge";

import type { SalesOrder } from "@/lib/api/reports";

interface SalesRowProps {
  order: SalesOrder;
}

export function SalesRow({ order }: SalesRowProps) {
  return (
    <tr className="hover:bg-muted/20">
      <td className="px-4 py-2.5 font-mono text-xs">{order.receipt_number}</td>
      <td className="px-4 py-2.5 text-muted-foreground">
        {formatDateTime(order.created_at)}
      </td>
      <td className="px-4 py-2.5">
        {order.cashier.first_name} {order.cashier.last_name}
      </td>
      <td className="px-4 py-2.5">
        {order.student ? (
          order.student.full_name
        ) : (
          <span className="italic text-muted-foreground">Walk-In</span>
        )}
      </td>
      <td className="px-4 py-2.5 max-w-[180px] truncate text-muted-foreground">
        {order.items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
      </td>
      <td className="px-4 py-2.5">
        <PaymentBadge method={order.payment_method} />
      </td>
      <td className="px-4 py-2.5 text-right text-muted-foreground">
        {Number(order.discount_amount) > 0
          ? `-${formatPeso(Number(order.discount_amount))}`
          : "—"}
      </td>
      <td className="px-4 py-2.5 text-right font-semibold">
        {formatPeso(Number(order.total))}
      </td>
    </tr>
  );
}
