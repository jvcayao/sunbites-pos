"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inventoryApi } from "@/lib/api/inventory";
import { inventoryKeys } from "@/lib/queries/inventory";
import { menuKeys } from "@/lib/queries/menu";
import { editItemSchema } from "@/lib/validation/inventory";

import type { ApiError } from "@/types/auth";
import type {
  InventoryItem,
  UpdateInventoryItemPayload,
} from "@/types/inventory";

type EditItemForm = {
  name: string;
  unit: string;
  restock_threshold: string;
  overstock_threshold?: string;
  cost_per_unit?: string;
};

interface EditDialogProps {
  item: InventoryItem | null;
  onClose: () => void;
}

const EMPTY_FORM: EditItemForm = {
  name: "",
  unit: "",
  restock_threshold: "",
  overstock_threshold: "",
  cost_per_unit: "",
};

export function EditDialog({ item, onClose }: EditDialogProps) {
  const queryClient = useQueryClient();
  // `null` means untouched, so the form shows the item's current fields without an
  // effect writing state on open — the project forbids setState inside useEffect.
  const [draft, setDraft] = useState<EditItemForm | null>(null);
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});

  const values: EditItemForm =
    draft ??
    (item
      ? {
          name: item.name,
          unit: item.unit,
          restock_threshold: item.restock_threshold,
          overstock_threshold: item.overstock_threshold ?? "",
          cost_per_unit: item.cost_per_unit ?? "",
        }
      : EMPTY_FORM);

  function setValues(update: (prev: EditItemForm) => EditItemForm) {
    setDraft(update(values));
  }

  function handleClose() {
    setDraft(null);
    setErrors({});
    onClose();
  }

  const mutation = useMutation({
    mutationFn: (data: UpdateInventoryItemPayload) =>
      inventoryApi.update(item!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      queryClient.invalidateQueries({ queryKey: menuKeys.all });
      toast.success("Item updated.");
      handleClose();
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to update item."),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = editItemSchema.safeParse(values);
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    setErrors({});
    const {
      name,
      unit,
      restock_threshold,
      overstock_threshold,
      cost_per_unit,
    } = result.data;
    mutation.mutate({
      name,
      unit,
      restock_threshold,
      overstock_threshold: overstock_threshold ?? null,
      cost_per_unit: cost_per_unit ?? null,
    });
  }

  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit: {item?.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-name">Name *</Label>
              <Input
                id="edit-name"
                value={values.name}
                onChange={(e) =>
                  setValues((p) => ({ ...p, name: e.target.value }))
                }
                aria-invalid={!!errors.name?.length}
              />
              {errors.name && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.name[0]}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-unit">Unit *</Label>
              <Input
                id="edit-unit"
                value={values.unit}
                onChange={(e) =>
                  setValues((p) => ({ ...p, unit: e.target.value }))
                }
                aria-invalid={!!errors.unit?.length}
              />
              {errors.unit && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.unit[0]}
                </p>
              )}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-threshold">Low Alert Qty *</Label>
              <Input
                id="edit-threshold"
                type="number"
                min="0"
                step="0.01"
                value={values.restock_threshold}
                onChange={(e) =>
                  setValues((p) => ({
                    ...p,
                    restock_threshold: e.target.value,
                  }))
                }
                aria-invalid={!!errors.restock_threshold?.length}
              />
              {errors.restock_threshold && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.restock_threshold[0]}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-overstock">Overstock Qty</Label>
              <Input
                id="edit-overstock"
                type="number"
                min="0"
                step="0.01"
                value={values.overstock_threshold ?? ""}
                onChange={(e) =>
                  setValues((p) => ({
                    ...p,
                    overstock_threshold: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-cost">Cost per Unit (₱)</Label>
              <Input
                id="edit-cost"
                type="number"
                min="0"
                step="0.01"
                value={values.cost_per_unit ?? ""}
                onChange={(e) =>
                  setValues((p) => ({ ...p, cost_per_unit: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
