interface CartItemRowProps {
  id: number;
  name: string;
  price: number;
  quantity: number;
  onDecrement: () => void;
  onIncrement: () => void;
  onRemove: () => void;
}

export function CartItemRow({
  name,
  price,
  quantity,
  onDecrement,
  onIncrement,
  onRemove,
}: CartItemRowProps) {
  return (
    <div className="flex items-center gap-2 py-2">
      <div className="flex-1 min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        <p className="text-xs text-muted-foreground">₱{price.toFixed(2)}</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          aria-label="Decrease quantity"
          onClick={onDecrement}
          className="flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background text-sm font-bold text-foreground transition-colors hover:bg-muted"
        >
          −
        </button>
        <span className="w-6 text-center text-sm font-semibold">
          {quantity}
        </span>
        <button
          type="button"
          aria-label="Increase quantity"
          onClick={onIncrement}
          className="flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background text-sm font-bold text-foreground transition-colors hover:bg-muted"
        >
          +
        </button>
      </div>
      <span className="w-16 shrink-0 text-right text-sm font-medium text-foreground">
        ₱{(price * quantity).toFixed(2)}
      </span>
      <button
        type="button"
        aria-label={`Remove item`}
        onClick={onRemove}
        className="shrink-0 text-muted-foreground transition-colors hover:text-destructive"
      >
        ✕
      </button>
    </div>
  );
}
