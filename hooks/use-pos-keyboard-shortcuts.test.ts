import { act, renderHook } from "@/__tests__/test-utils";

import { useAuthStore } from "@/lib/store/auth";
import { useCartStore } from "@/lib/store/cart";
import { usePosKeyboardShortcuts } from "./use-pos-keyboard-shortcuts";

import type { CartItem } from "@/lib/store/cart";
import type { AuthUser } from "@/types/auth";

/**
 * This hook has no DOM of its own — it only attaches one `window` keydown
 * listener and calls `document.getElementById` for F1/F2. Render fixtures
 * (design §6.2) exist to catch markup drift, but this hook never renders
 * markup of its own, so no `expectRenderFixture` calls apply here; the
 * stand-in `#pos-qr-input`/`#pos-item-search` elements below are plain test
 * scaffolding, not something this hook owns the look of.
 */

function seedUser(roles: string[]) {
  useAuthStore.setState({
    token: "test-token",
    user: {
      id: 1,
      first_name: "Ada",
      last_name: "Reyes",
      email: "ada@example.com",
      roles,
      branches: [],
    } satisfies AuthUser,
    activeBranch: null,
  });
}

function seedCart(overrides: {
  items?: CartItem[];
  isWalkIn?: boolean;
  paymentMethod?: "cash" | "gcash" | "wallet" | "subscription";
}) {
  useCartStore.setState({
    items: overrides.items ?? [],
    student: null,
    isWalkIn: overrides.isWalkIn ?? false,
    paymentMethod: overrides.paymentMethod ?? "cash",
    notes: "",
  });
}

function cartItem(id: number): CartItem {
  return { id, name: `Item ${id}`, price: 10, quantity: 1, category: "meal" };
}

function dispatchKeyDown(
  target: EventTarget,
  init: Partial<KeyboardEventInit> & { key: string },
) {
  target.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }),
  );
}

let qrInput: HTMLInputElement;
let itemSearchInput: HTMLInputElement;
let otherInput: HTMLInputElement;

beforeEach(() => {
  qrInput = document.createElement("input");
  qrInput.id = "pos-qr-input";
  document.body.appendChild(qrInput);

  itemSearchInput = document.createElement("input");
  itemSearchInput.id = "pos-item-search";
  document.body.appendChild(itemSearchInput);

  otherInput = document.createElement("input");
  document.body.appendChild(otherInput);
});

afterEach(() => {
  document.body.innerHTML = "";
  useCartStore.getState().clearCart();
  useAuthStore.getState().logout();
});

function callbacks() {
  return {
    onCheckout: jest.fn(),
    onClearStudent: jest.fn(),
    onWalkIn: jest.fn(),
    onStudentMode: jest.fn(),
  };
}

describe("usePosKeyboardShortcuts: F1/F2 focus", () => {
  it("F1 focuses #pos-qr-input, even while typing in another input (no isEditable guard)", () => {
    seedUser([]);
    seedCart({});
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    otherInput.focus();
    expect(document.activeElement).toBe(otherInput);

    act(() => {
      dispatchKeyDown(otherInput, { key: "F1" });
    });

    expect(document.activeElement).toBe(qrInput);
  });

  it("F2 focuses #pos-item-search, even while typing in another input", () => {
    seedUser([]);
    seedCart({});
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    otherInput.focus();

    act(() => {
      dispatchKeyDown(otherInput, { key: "F2" });
    });

    expect(document.activeElement).toBe(itemSearchInput);
  });
});

describe("usePosKeyboardShortcuts: checkout", () => {
  it("Ctrl+Enter calls onCheckout", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(document.body, { key: "Enter", ctrlKey: true });
    });

    expect(cb.onCheckout).toHaveBeenCalledTimes(1);
  });

  it("plain Enter (no ctrlKey) does nothing", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(document.body, { key: "Enter" });
    });

    expect(cb.onCheckout).not.toHaveBeenCalled();
  });
});

describe("usePosKeyboardShortcuts: Escape clears the student, but only outside editable fields", () => {
  it("Escape calls onClearStudent when the target is not editable", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(document.body, { key: "Escape" });
    });

    expect(cb.onClearStudent).toHaveBeenCalledTimes(1);
  });

  it("Escape does NOT call onClearStudent when the target is an input/textarea/select", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(otherInput, { key: "Escape" });
    });

    expect(cb.onClearStudent).not.toHaveBeenCalled();
  });
});

describe("usePosKeyboardShortcuts: Alt+W / Alt+S toggle walk-in/student mode", () => {
  it("Alt+w calls onWalkIn", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(document.body, { key: "w", altKey: true });
    });

    expect(cb.onWalkIn).toHaveBeenCalledTimes(1);
  });

  it("Alt+W (uppercase) also calls onWalkIn", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(document.body, { key: "W", altKey: true });
    });

    expect(cb.onWalkIn).toHaveBeenCalledTimes(1);
  });

  it("Alt+w still calls onWalkIn even when the target is an editable field (no isEditable guard on this branch)", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(otherInput, { key: "w", altKey: true });
    });

    expect(cb.onWalkIn).toHaveBeenCalledTimes(1);
  });

  it("Alt+s calls onStudentMode", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(document.body, { key: "s", altKey: true });
    });

    expect(cb.onStudentMode).toHaveBeenCalledTimes(1);
  });

  it("Alt+S (uppercase) also calls onStudentMode, even on an editable target", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(otherInput, { key: "S", altKey: true });
    });

    expect(cb.onStudentMode).toHaveBeenCalledTimes(1);
  });

  it("w without altKey does nothing", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    renderHook(() => usePosKeyboardShortcuts(cb));

    act(() => {
      dispatchKeyDown(document.body, { key: "w" });
    });

    expect(cb.onWalkIn).not.toHaveBeenCalled();
  });
});

describe("usePosKeyboardShortcuts: Delete removes the last cart item", () => {
  it("removes the last item when not editable, role is authorized, and the cart has items", () => {
    seedUser(["admin"]);
    seedCart({ items: [cartItem(1), cartItem(2), cartItem(3)] });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "Delete" });
    });

    expect(useCartStore.getState().items.map((i) => i.id)).toEqual([1, 2]);
  });

  it("does nothing when the target is editable, even for an authorized role with items present", () => {
    seedUser(["admin"]);
    seedCart({ items: [cartItem(1), cartItem(2)] });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(otherInput, { key: "Delete" });
    });

    expect(useCartStore.getState().items.map((i) => i.id)).toEqual([1, 2]);
  });

  it("does nothing for an unauthorized role, even with items present and a non-editable target", () => {
    seedUser(["staff"]);
    seedCart({ items: [cartItem(1), cartItem(2)] });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "Delete" });
    });

    expect(useCartStore.getState().items.map((i) => i.id)).toEqual([1, 2]);
  });

  it("does nothing on an empty cart, even for an authorized role", () => {
    seedUser(["supervisor"]);
    seedCart({ items: [] });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "Delete" });
    });

    expect(useCartStore.getState().items).toEqual([]);
  });

  it("a supervisor (not just admin/manager) may delete the last item", () => {
    seedUser(["supervisor"]);
    seedCart({ items: [cartItem(1)] });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "Delete" });
    });

    expect(useCartStore.getState().items).toEqual([]);
  });
});

describe("usePosKeyboardShortcuts: Alt+1/2/3 set the payment method", () => {
  it("Alt+1 sets cash", () => {
    seedUser([]);
    seedCart({ paymentMethod: "gcash" });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "1", altKey: true });
    });

    expect(useCartStore.getState().paymentMethod).toBe("cash");
  });

  it("Alt+2 sets gcash", () => {
    seedUser([]);
    seedCart({ paymentMethod: "cash" });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "2", altKey: true });
    });

    expect(useCartStore.getState().paymentMethod).toBe("gcash");
  });

  it("Alt+3 sets wallet when the order is not walk-in", () => {
    seedUser([]);
    seedCart({ paymentMethod: "cash", isWalkIn: false });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "3", altKey: true });
    });

    expect(useCartStore.getState().paymentMethod).toBe("wallet");
  });

  it("Alt+3 is silently swallowed (no call, no fallback) when the order is walk-in", () => {
    seedUser([]);
    seedCart({ paymentMethod: "cash", isWalkIn: true });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "3", altKey: true });
    });

    expect(useCartStore.getState().paymentMethod).toBe("cash");
  });

  it("1/2/3 without altKey do nothing", () => {
    seedUser([]);
    seedCart({ paymentMethod: "cash" });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "2" });
    });

    expect(useCartStore.getState().paymentMethod).toBe("cash");
  });

  // Found, not fixed: there is no keyboard shortcut for "subscription", the 4th
  // OrderPaymentMethod value. PAYMENT_METHODS only maps "1"/"2"/"3" to
  // cash/gcash/wallet, so Alt+4 falls through the default case's
  // `PAYMENT_METHODS[e.key]` lookup, which is `undefined`, and nothing happens.
  // This may well be intentional (subscription is presumably auto-selected from
  // the student type rather than chosen by hotkey), so this is characterized
  // as-is, not treated as a bug.
  it("Alt+4 does nothing — there is no keyboard shortcut for the subscription payment method", () => {
    seedUser([]);
    seedCart({ paymentMethod: "cash" });
    renderHook(() => usePosKeyboardShortcuts(callbacks()));

    act(() => {
      dispatchKeyDown(document.body, { key: "4", altKey: true });
    });

    expect(useCartStore.getState().paymentMethod).toBe("cash");
  });
});

describe("usePosKeyboardShortcuts: listener lifecycle", () => {
  it("removes the window keydown listener on unmount", () => {
    seedUser([]);
    seedCart({});
    const cb = callbacks();
    const { unmount } = renderHook(() => usePosKeyboardShortcuts(cb));

    unmount();

    act(() => {
      dispatchKeyDown(document.body, { key: "Enter", ctrlKey: true });
    });

    expect(cb.onCheckout).not.toHaveBeenCalled();
  });
});
