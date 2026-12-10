import type { Dispatch, SetStateAction } from "react";
import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { MenuItemForm } from "@/lib/validation/menu";
import type { MenuCategory } from "@/types/pos-menu-item";

interface AddMenuItemFormProps {
  form: Partial<MenuItemForm>;
  setForm: Dispatch<SetStateAction<Partial<MenuItemForm>>>;
  formErrors: Partial<Record<string, string[]>>;
  addSubscriptionItem: boolean | null;
  setAddSubscriptionItem: (value: boolean | null) => void;
  categories: MenuCategory[];
  onSubmit: (e: React.FormEvent) => void;
  isPending: boolean;
}

export function AddMenuItemForm({
  form,
  setForm,
  formErrors,
  addSubscriptionItem,
  setAddSubscriptionItem,
  categories,
  onSubmit,
  isPending,
}: AddMenuItemFormProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h3 className="mb-3 text-sm font-semibold text-foreground">
        Add New Item
      </h3>
      <form onSubmit={onSubmit} noValidate className="flex flex-wrap gap-3">
        <div className="min-w-[160px] flex-1 space-y-1">
          <Label htmlFor="new-name">Name</Label>
          <Input
            id="new-name"
            value={form.name ?? ""}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            aria-invalid={!!formErrors.name}
          />
          {formErrors.name && (
            <p
              role="alert"
              className="flex items-center gap-1 text-xs text-destructive"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {formErrors.name[0]}
            </p>
          )}
        </div>
        <div className="w-28 space-y-1">
          <Label htmlFor="new-price">Price (₱)</Label>
          <Input
            id="new-price"
            type="number"
            min="0"
            step="0.01"
            value={form.price ?? ""}
            onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
            aria-invalid={!!formErrors.price}
          />
          {formErrors.price && (
            <p
              role="alert"
              className="flex items-center gap-1 text-xs text-destructive"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {formErrors.price[0]}
            </p>
          )}
        </div>
        <div className="w-36 space-y-1">
          <Label htmlFor="new-category">Category</Label>
          <Select
            value={form.category ?? ""}
            onValueChange={(v) =>
              setForm((p) => ({ ...p, category: v as MenuCategory }))
            }
          >
            <SelectTrigger
              id="new-category"
              aria-invalid={!!formErrors.category}
            >
              <SelectValue placeholder="Select…" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c} value={c} className="capitalize">
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {formErrors.category && (
            <p
              role="alert"
              className="flex items-center gap-1 text-xs text-destructive"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {formErrors.category[0]}
            </p>
          )}
        </div>
        <div className="w-44 space-y-1">
          <Label htmlFor="new-subscription-item">Subscription Eligible</Label>
          <Select
            value={
              addSubscriptionItem === true
                ? "true"
                : addSubscriptionItem === false
                  ? "false"
                  : "unset"
            }
            onValueChange={(v) =>
              setAddSubscriptionItem(
                v === "true" ? true : v === "false" ? false : null,
              )
            }
          >
            <SelectTrigger id="new-subscription-item">
              <SelectValue placeholder="Select…">
                {addSubscriptionItem === true
                  ? "Yes — subscription covered"
                  : addSubscriptionItem === false
                    ? "No — regular only"
                    : "Not configured"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unset">Not configured</SelectItem>
              <SelectItem value="true">Yes — subscription covered</SelectItem>
              <SelectItem value="false">No — regular only</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={isPending}>
            {isPending ? "Adding…" : "+ Add Item"}
          </Button>
        </div>
      </form>
    </div>
  );
}
