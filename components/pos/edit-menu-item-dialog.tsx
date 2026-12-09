import type { Dispatch, SetStateAction } from "react";
import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

interface EditMenuItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editForm: Partial<MenuItemForm>;
  setEditForm: Dispatch<SetStateAction<Partial<MenuItemForm>>>;
  editErrors: Partial<Record<string, string[]>>;
  editSubscriptionItem: boolean | null;
  setEditSubscriptionItem: (value: boolean | null) => void;
  categories: MenuCategory[];
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  isPending: boolean;
}

export function EditMenuItemDialog({
  open,
  onOpenChange,
  editForm,
  setEditForm,
  editErrors,
  editSubscriptionItem,
  setEditSubscriptionItem,
  categories,
  onSubmit,
  onCancel,
  isPending,
}: EditMenuItemDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Menu Item</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="space-y-4 pt-1">
          <div className="space-y-1">
            <Label htmlFor="edit-name">Name</Label>
            <Input
              id="edit-name"
              value={editForm.name ?? ""}
              onChange={(e) =>
                setEditForm((p) => ({ ...p, name: e.target.value }))
              }
              aria-invalid={!!editErrors.name}
            />
            {editErrors.name && (
              <p
                role="alert"
                className="flex items-center gap-1 text-xs text-destructive"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {editErrors.name[0]}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-price">Price (₱)</Label>
            <Input
              id="edit-price"
              type="number"
              min="0"
              step="0.01"
              value={editForm.price ?? ""}
              onChange={(e) =>
                setEditForm((p) => ({ ...p, price: e.target.value }))
              }
              aria-invalid={!!editErrors.price}
            />
            {editErrors.price && (
              <p
                role="alert"
                className="flex items-center gap-1 text-xs text-destructive"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {editErrors.price[0]}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-category">Category</Label>
            <Select
              value={editForm.category ?? ""}
              onValueChange={(v) =>
                setEditForm((p) => ({ ...p, category: v as MenuCategory }))
              }
            >
              <SelectTrigger
                id="edit-category"
                aria-invalid={!!editErrors.category}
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
            {editErrors.category && (
              <p
                role="alert"
                className="flex items-center gap-1 text-xs text-destructive"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {editErrors.category[0]}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-subscription-item">
              Subscription Eligible
            </Label>
            <Select
              value={
                editSubscriptionItem === true
                  ? "true"
                  : editSubscriptionItem === false
                    ? "false"
                    : "unset"
              }
              onValueChange={(v) =>
                setEditSubscriptionItem(
                  v === "true" ? true : v === "false" ? false : null,
                )
              }
            >
              <SelectTrigger id="edit-subscription-item">
                <SelectValue placeholder="Select…">
                  {editSubscriptionItem === true
                    ? "Yes — subscription covered"
                    : editSubscriptionItem === false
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
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
