"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle } from "lucide-react";

import { inventoryApi } from "@/lib/api/inventory";
import { menuKeys, menuQueries } from "@/lib/queries/menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { ApiError } from "@/types/auth";
import type { PosMenuItem } from "@/types/pos-menu-item";
import type { InventoryIngredient, InventoryItem } from "@/types/inventory";

// ---------------------------------------------------------------------------
// Ingredient mapping panel
// ---------------------------------------------------------------------------

export interface IngredientsPanelProps {
  menuItem: PosMenuItem;
  inventoryItems: InventoryItem[];
}

export function IngredientsPanel({
  menuItem,
  inventoryItems,
}: IngredientsPanelProps) {
  const queryClient = useQueryClient();
  const [selectedItemId, setSelectedItemId] = useState("");
  const [qtyUsed, setQtyUsed] = useState("1");
  const [addError, setAddError] = useState<string | null>(null);

  const {
    data: ingredients,
    isLoading,
    isError,
  } = useQuery(menuQueries.ingredients(menuItem.id));

  const attachMutation = useMutation({
    mutationFn: ({
      inventoryItemId,
      quantity,
    }: {
      inventoryItemId: number;
      quantity: number;
    }) =>
      inventoryApi.attachIngredient(menuItem.id, {
        inventory_item_id: inventoryItemId,
        quantity_used: quantity,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: menuKeys.ingredients(menuItem.id),
      });
      queryClient.invalidateQueries({ queryKey: menuKeys.all });
      setSelectedItemId("");
      setQtyUsed("1");
      setAddError(null);
      toast.success("Stock link added.");
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to add ingredient."),
  });

  const detachMutation = useMutation({
    mutationFn: (inventoryItemId: number) =>
      inventoryApi.detachIngredient(menuItem.id, inventoryItemId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: menuKeys.ingredients(menuItem.id),
      });
      queryClient.invalidateQueries({ queryKey: menuKeys.all });
      toast.success("Stock link removed.");
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to remove ingredient."),
  });

  const mappedIds = new Set(
    (ingredients ?? []).map((i: InventoryIngredient) => i.inventory_item_id),
  );
  const unmappedItems = inventoryItems.filter((inv) => !mappedIds.has(inv.id));

  // Derive the display item from state. If the selected ID is no longer in unmappedItems
  // (item was just linked), treat the selection as empty — avoids both the stale-value
  // display bug and any setState-in-effect lint violation.
  const selectedInvItem = unmappedItems.find(
    (inv) => String(inv.id) === selectedItemId,
  );
  const effectiveSelectedItemId = selectedInvItem ? selectedItemId : "";

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    if (!effectiveSelectedItemId) {
      setAddError("Select an inventory item.");
      return;
    }
    const qty = parseFloat(qtyUsed);
    if (isNaN(qty) || qty <= 0) {
      setAddError("Quantity must be greater than 0.");
      return;
    }
    attachMutation.mutate({
      inventoryItemId: Number(effectiveSelectedItemId),
      quantity: qty,
    });
  }

  return (
    <div className="mt-3 rounded-lg border border-border bg-background p-3 text-sm">
      <p className="mb-2 font-semibold text-foreground">Linked Stock</p>

      {isLoading ? (
        <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
      ) : isError ? (
        <p className="text-xs text-destructive">Failed to load linked stock.</p>
      ) : !ingredients?.length ? (
        <p className="text-muted-foreground text-xs">No stock linked yet.</p>
      ) : (
        <table className="w-full mb-2">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="pb-1 font-medium">Inventory Item</th>
              <th className="pb-1 font-medium">Qty Deducted</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {ingredients.map((ing: InventoryIngredient) => (
              <tr
                key={ing.inventory_item_id}
                className="border-t border-border/50"
              >
                <td className="py-1">{ing.name}</td>
                <td className="py-1 text-muted-foreground">
                  {ing.quantity_used} {ing.unit}
                </td>
                <td className="py-1 text-right">
                  <button
                    type="button"
                    className="text-xs text-destructive hover:underline disabled:opacity-50"
                    disabled={
                      detachMutation.isPending &&
                      detachMutation.variables === ing.inventory_item_id
                    }
                    onClick={() => detachMutation.mutate(ing.inventory_item_id)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Add ingredient form */}
      <form
        onSubmit={handleAdd}
        noValidate
        className="mt-2 flex flex-wrap items-end gap-2"
      >
        <div className="flex-1 min-w-[120px]">
          <Select
            value={effectiveSelectedItemId}
            onValueChange={(v) => setSelectedItemId(v ?? "")}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Select inventory item">
                {selectedInvItem
                  ? `${selectedInvItem.name} (${selectedInvItem.unit})`
                  : undefined}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {unmappedItems.map((inv) => (
                <SelectItem
                  key={inv.id}
                  value={String(inv.id)}
                  className="text-xs"
                >
                  {inv.name} ({inv.unit})
                </SelectItem>
              ))}
              {unmappedItems.length === 0 && (
                <div className="px-3 py-2 text-xs text-muted-foreground">
                  All items linked
                </div>
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="w-16">
          <Input
            type="number"
            min="0.01"
            step="0.01"
            className="h-8 text-xs"
            value={qtyUsed}
            onChange={(e) => setQtyUsed(e.target.value)}
            aria-label="Quantity used per sale"
          />
        </div>
        <Button
          type="submit"
          size="sm"
          className="h-8"
          disabled={attachMutation.isPending}
        >
          {attachMutation.isPending ? "Linking…" : "Add Link"}
        </Button>
      </form>
      {addError && (
        <p
          role="alert"
          className="mt-1 flex items-center gap-1 text-xs text-destructive"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {addError}
        </p>
      )}

      <p className="mt-3 flex items-start gap-1.5 rounded-md bg-amber-50 border border-amber-200 px-2 py-1.5 text-xs text-amber-700">
        <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
        All menu items must have at least one stock item linked before they can
        be sold at checkout.
      </p>
    </div>
  );
}
