"use client";

import { startTransition, useEffect, useState } from "react";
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

import type { ApiError } from "@/types/auth";
import type {
  InventoryItem,
  UpdateInventoryItemPayload,
} from "@/types/inventory";

const optionalPositiveNumber = z
  .string()
  .optional()
  .transform((v) => (v === "" ? undefined : v))
  .refine(
    (v) => v === undefined || (!isNaN(parseFloat(v)) && parseFloat(v) >= 0),
    "Must be a valid number",
  );

const editItemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  unit: z.string().min(1, "Unit is required"),
  restock_threshold: z
    .string()
    .min(1, "Low alert quantity is required")
    .refine(
      (v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0,
      "Must be a valid number",
    ),
  overstock_threshold: optionalPositiveNumber,
  cost_per_unit: optionalPositiveNumber,
});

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

export function EditDialog({ item, onClose }: EditDialogProps) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<EditItemForm>({
    name: "",
    unit: "",
    restock_threshold: "",
    overstock_threshold: "",
    cost_per_unit: "",
  });
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});

  useEffect(() => {
    if (item) {
      startTransition(() => {
        setValues({
          name: item.name,
          unit: item.unit,
          restock_threshold: item.restock_threshold,
          overstock_threshold: item.overstock_threshold ?? "",
          cost_per_unit: item.cost_per_unit ?? "",
        });
        setErrors({});
      });
    }
  }, [item]);

  const mutation = useMutation({
    mutationFn: (data: UpdateInventoryItemPayload) =>
      inventoryApi.update(item!.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      queryClient.invalidateQueries({ queryKey: menuKeys.all });
      toast.success("Item updated.");
      onClose();
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to update item."),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = editItemSchema.safeParse(values);
    if (!result.success) {
      setErrors(result.error.flatten().fieldErrors);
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
        if (!open) onClose();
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
            <Button type="button" variant="outline" onClick={onClose}>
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
