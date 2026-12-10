"use client";

import { useState } from "react";
import { AlertCircle } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CategoryBadge } from "@/components/pos/menu-mgmt-tab";
import { IngredientsPanel } from "@/components/pos/ingredients-panel";

import type { PosMenuItem } from "@/types/pos-menu-item";
import type { InventoryItem } from "@/types/inventory";

// ---------------------------------------------------------------------------
// Menu Item Card
// ---------------------------------------------------------------------------

export interface MenuItemCardProps {
  item: PosMenuItem;
  inventoryItems: InventoryItem[];
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  isToggling: boolean;
}

export function MenuItemCard({
  item,
  inventoryItems,
  onToggle,
  onEdit,
  onDelete,
  isToggling,
}: MenuItemCardProps) {
  const [showIngredients, setShowIngredients] = useState(false);

  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-lg border border-border bg-card p-4",
        !item.is_available && "opacity-50",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium text-foreground">{item.name}</p>
          <p className="text-xl font-extrabold text-primary">
            ₱{parseFloat(item.price).toFixed(2)}
          </p>
        </div>
        <CategoryBadge category={item.category} />
      </div>

      {/* Not-linked warning badge */}
      {!item.has_inventory_mapping && (
        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-orange-300 bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700">
          <AlertCircle className="h-3 w-3 shrink-0" />
          Not linked
        </span>
      )}

      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          role="switch"
          aria-checked={item.is_available}
          aria-label={`Toggle availability for ${item.name}`}
          onClick={onToggle}
          disabled={isToggling}
          className={cn(
            "relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-50",
            item.is_available ? "bg-primary" : "bg-muted",
          )}
        >
          <span
            className={cn(
              "inline-block h-3 w-3 translate-x-1 rounded-full bg-white transition-transform",
              item.is_available && "translate-x-5",
            )}
          />
        </button>
        <span className="text-xs text-muted-foreground">
          {item.is_available ? "Available" : "Unavailable"}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowIngredients((p) => !p)}
            className="text-xs"
          >
            Link Stock
          </Button>
          <Button variant="ghost" size="sm" onClick={onEdit}>
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={onDelete}
          >
            Delete
          </Button>
        </div>
      </div>

      {showIngredients && (
        <IngredientsPanel menuItem={item} inventoryItems={inventoryItems} />
      )}
    </div>
  );
}
