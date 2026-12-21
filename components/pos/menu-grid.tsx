"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { menuQueries } from "@/lib/queries/menu";
import { useCartStore } from "@/lib/store/cart";

import type { MenuCategory } from "@/types/pos-menu-item";

type CategoryFilter = "all" | MenuCategory;

const CATEGORIES: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "meal", label: "Meal" },
  { value: "snack", label: "Snack" },
  { value: "drink", label: "Drink" },
  { value: "extra", label: "Extra" },
];

const CATEGORY_BADGE_STYLES: Record<MenuCategory, string> = {
  meal: "bg-primary/10 text-primary",
  snack: "bg-amber-50 text-amber-700",
  drink: "bg-blue-50 text-blue-700",
  extra: "bg-muted text-muted-foreground",
};

function MenuItemSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-border bg-card p-4">
      <div className="mb-2 h-4 w-3/4 rounded bg-muted" />
      <div className="mb-3 h-6 w-1/2 rounded bg-muted" />
      <div className="h-3 w-1/3 rounded bg-muted" />
    </div>
  );
}

interface Props {
  className?: string;
}

export function MenuGrid({ className }: Props) {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const cartItems = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const paymentMethod = useCartStore((s) => s.paymentMethod);

  // `/pos/menu-items` is now paginated server-side (25/page). This cashier
  // checkout grid needs the complete catalog, not one page — there is no
  // unpaginated "options" sibling for menu items (unlike inventory items),
  // so this requests the backend's own max allowed `per_page` (100) as the
  // closest available approximation. A branch with over 100 menu items would
  // still be truncated here; flagged as a gap the spec didn't cover, not
  // silently fixed with new backend behavior.
  const { data, isLoading, isError } = useQuery(
    menuQueries.list({ per_page: 100 }),
  );
  const allItems = data?.data;

  const availableItems = allItems?.filter((item) => item.is_available) ?? [];

  const filteredItems = availableItems.filter((item) => {
    const matchesCategory =
      activeCategory === "all" || item.category === activeCategory;
    const matchesSearch =
      !debouncedSearch ||
      item.name.toLowerCase().includes(debouncedSearch.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  function getCartQty(itemId: number): number {
    return cartItems.find((ci) => ci.id === itemId)?.quantity ?? 0;
  }

  if (isError) {
    return (
      <div
        className={cn(
          "rounded-xl border border-border p-6 text-center",
          className,
        )}
      >
        <p className="text-sm text-destructive">Failed to load menu items.</p>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {/* Search */}
      <label htmlFor="pos-item-search" className="sr-only">
        Search menu items
      </label>
      <input
        id="pos-item-search"
        type="text"
        placeholder="Search menu items…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full rounded-xl border border-input bg-background px-4 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/30"
      />

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            type="button"
            aria-pressed={activeCategory === cat.value}
            onClick={() => setActiveCategory(cat.value)}
            className={cn(
              "rounded-full px-3.5 py-1 text-sm font-medium transition-colors",
              activeCategory === cat.value
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background text-foreground hover:border-primary/50",
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <MenuItemSkeleton key={i} />
          ))}
        </div>
      ) : !filteredItems.length ? (
        <div className="py-12 text-center">
          <p className="text-sm text-muted-foreground">No items found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {filteredItems.map((item) => {
            const qty = getCartQty(item.id);
            const inCart = qty > 0;

            const isOut = item.inventory_status === "OUT";
            const isLow = item.inventory_status === "LOW";
            const isUnmapped = !item.has_inventory_mapping;
            const isUnconfigured = item.is_subscription_item === null;
            const isSubscriptionBlocked =
              paymentMethod === "subscription" &&
              item.is_subscription_item !== true;

            const isDisabled =
              isOut || isUnmapped || isUnconfigured || isSubscriptionBlocked;

            return (
              <button
                key={item.id}
                type="button"
                disabled={isDisabled}
                onClick={() => {
                  if (!isDisabled) {
                    addItem({
                      id: item.id,
                      name: item.name,
                      price: parseFloat(item.price),
                      category: item.category,
                    });
                  }
                }}
                className={cn(
                  "relative rounded-xl border p-4 text-left transition-all",
                  isDisabled
                    ? "opacity-40 cursor-not-allowed border-border bg-card"
                    : inCart
                      ? "border-primary bg-primary/10"
                      : "border-border bg-card hover:border-primary/40 hover:bg-muted/50",
                )}
                aria-disabled={isDisabled}
              >
                {inCart && !isDisabled && (
                  <span className="absolute right-2 top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
                    {qty}
                  </span>
                )}

                {/* OUT badge */}
                {isOut && (
                  <span className="absolute right-2 top-2 rounded-full border border-red-300 bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                    Out of Stock
                  </span>
                )}

                <p className="mb-1 text-sm font-bold leading-tight text-foreground">
                  {item.name}
                </p>
                <p className="text-xl font-extrabold text-primary">
                  ₱{parseFloat(item.price).toFixed(2)}
                </p>
                <span
                  className={cn(
                    "mt-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize",
                    CATEGORY_BADGE_STYLES[item.category],
                  )}
                >
                  {item.category}
                </span>

                {/* LOW stock badge */}
                {isLow && !isOut && (
                  <span className="mt-1.5 flex items-center rounded-full border border-yellow-300 bg-yellow-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                    Low Stock
                  </span>
                )}

                {/* Unmapped badge */}
                {isUnmapped && (
                  <span className="mt-1.5 flex items-center rounded-full border border-orange-300 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                    Not linked
                  </span>
                )}

                {/* Not Set Up badge — shown when is_subscription_item is null */}
                {isUnconfigured && (
                  <span className="mt-1.5 flex items-center rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">
                    Not Set Up
                  </span>
                )}

                {/* Subscription badge — shown when is_subscription_item is true */}
                {item.is_subscription_item === true && (
                  <span className="mt-1.5 flex items-center rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    SUB
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
