"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inventoryApi } from "@/lib/api/inventory";
import { inventoryKeys } from "@/lib/queries/inventory";

import type { ApiError } from "@/types/auth";
import type { CreateInventoryItemPayload } from "@/types/inventory";

const optionalPositiveNumber = z
  .string()
  .optional()
  .transform((v) => (v === "" ? undefined : v))
  .refine(
    (v) => v === undefined || (!isNaN(parseFloat(v)) && parseFloat(v) >= 0),
    "Must be a valid number",
  );

const createItemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  quantity: z
    .string()
    .min(1, "Quantity is required")
    .refine(
      (v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0,
      "Must be a valid number",
    ),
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

type CreateItemForm = {
  name: string;
  quantity: string;
  unit: string;
  restock_threshold: string;
  overstock_threshold?: string;
  cost_per_unit?: string;
};

export function AddItemForm() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CreateItemForm>({
    name: "",
    quantity: "",
    unit: "",
    restock_threshold: "",
    overstock_threshold: "",
    cost_per_unit: "",
  });
  const [errors, setErrors] = useState<Partial<Record<string, string[]>>>({});

  const mutation = useMutation({
    mutationFn: (data: CreateInventoryItemPayload) => inventoryApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
      setForm({
        name: "",
        quantity: "",
        unit: "",
        restock_threshold: "",
        overstock_threshold: "",
        cost_per_unit: "",
      });
      toast.success("Item added.");
    },
    onError: (err: ApiError) =>
      toast.error(err.message ?? "Failed to add item."),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = createItemSchema.safeParse(form);
    if (!result.success) {
      setErrors(result.error.flatten().fieldErrors);
      return;
    }
    setErrors({});
    const {
      name,
      quantity,
      unit,
      restock_threshold,
      overstock_threshold,
      cost_per_unit,
    } = result.data;
    mutation.mutate({
      name,
      quantity,
      unit,
      restock_threshold,
      overstock_threshold: overstock_threshold ?? null,
      cost_per_unit: cost_per_unit ?? null,
    });
  }

  return (
    <div className="rounded-xl border border-dashed border-border bg-card p-4">
      <h3 className="mb-3 text-sm font-semibold text-foreground">
        Add New Inventory Item
      </h3>
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="min-w-[160px] flex-1 space-y-1">
            <Label htmlFor="add-name">Name *</Label>
            <Input
              id="add-name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              aria-invalid={!!errors.name?.length}
            />
            {errors.name && (
              <p role="alert" className="text-xs text-destructive">
                {errors.name[0]}
              </p>
            )}
          </div>
          <div className="w-28 space-y-1">
            <Label htmlFor="add-unit">Unit *</Label>
            <Input
              id="add-unit"
              value={form.unit}
              onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
              aria-invalid={!!errors.unit?.length}
            />
            {errors.unit && (
              <p role="alert" className="text-xs text-destructive">
                {errors.unit[0]}
              </p>
            )}
          </div>
          <div className="w-28 space-y-1">
            <Label htmlFor="add-qty">Initial Qty *</Label>
            <Input
              id="add-qty"
              type="number"
              min="0"
              step="0.01"
              value={form.quantity}
              onChange={(e) =>
                setForm((p) => ({ ...p, quantity: e.target.value }))
              }
              aria-invalid={!!errors.quantity?.length}
            />
            {errors.quantity && (
              <p role="alert" className="text-xs text-destructive">
                {errors.quantity[0]}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="w-32 space-y-1">
            <Label htmlFor="add-threshold">Low Alert Qty *</Label>
            <Input
              id="add-threshold"
              type="number"
              min="0"
              step="0.01"
              value={form.restock_threshold}
              onChange={(e) =>
                setForm((p) => ({ ...p, restock_threshold: e.target.value }))
              }
              aria-invalid={!!errors.restock_threshold?.length}
            />
            {errors.restock_threshold && (
              <p role="alert" className="text-xs text-destructive">
                {errors.restock_threshold[0]}
              </p>
            )}
          </div>
          <div className="w-32 space-y-1">
            <Label htmlFor="add-overstock">Overstock Qty</Label>
            <Input
              id="add-overstock"
              type="number"
              min="0"
              step="0.01"
              value={form.overstock_threshold ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, overstock_threshold: e.target.value }))
              }
            />
          </div>
          <div className="w-36 space-y-1">
            <Label htmlFor="add-cost">Cost per Unit (₱)</Label>
            <Input
              id="add-cost"
              type="number"
              min="0"
              step="0.01"
              value={form.cost_per_unit ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, cost_per_unit: e.target.value }))
              }
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Adding…" : "+ Add Item"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
