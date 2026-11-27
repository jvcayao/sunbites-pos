import { render, screen, cleanup } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { KitchenLayout } from "./kitchen-layout";

import { expectRenderFixture } from "@/__tests__/render-fixture";

// AppHeader and AppNavSheet each have their own much larger dependency graph
// (NotificationBell, auth store, navigation data fetching) and their own test
// coverage elsewhere. Stand-ins isolate KitchenLayout's own job: wiring the
// menu-open state between the two and wrapping children in <main>.
jest.mock("@/components/navigation/app-header", () => ({
  AppHeader: ({ onMenuOpen }: { onMenuOpen: () => void }) => (
    <button type="button" data-testid="mock-app-header" onClick={onMenuOpen}>
      open menu
    </button>
  ),
}));
jest.mock("@/components/navigation/app-nav-sheet", () => ({
  AppNavSheet: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="mock-app-nav-sheet" data-open={open}>
      <button type="button" onClick={() => onOpenChange(false)}>
        close
      </button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe("KitchenLayout", () => {
  it("renders the header, nav sheet (closed) and children inside the shell structure", () => {
    const { container } = render(
      <KitchenLayout>
        <div data-testid="kitchen-layout-child">page content</div>
      </KitchenLayout>,
    );

    expect(screen.getByTestId("mock-app-header")).toBeInTheDocument();
    expect(screen.getByTestId("mock-app-nav-sheet")).toHaveAttribute(
      "data-open",
      "false",
    );
    expect(screen.getByTestId("kitchen-layout-child")).toBeInTheDocument();

    const shell = container.querySelector(
      ".flex.h-screen.flex-col.overflow-hidden.bg-background",
    );
    expect(shell).not.toBeNull();
    const main = container.querySelector("main.flex-1.overflow-y-auto");
    expect(main).not.toBeNull();
    expect(main).toContainElement(screen.getByTestId("kitchen-layout-child"));

    expectRenderFixture("kitchen-layout-default-closed");
  });

  it("opens the nav sheet when the header's menu button fires onMenuOpen", async () => {
    const user = userEvent.setup();
    render(
      <KitchenLayout>
        <div data-testid="kitchen-layout-child">page content</div>
      </KitchenLayout>,
    );

    await user.click(screen.getByTestId("mock-app-header"));

    expect(screen.getByTestId("mock-app-nav-sheet")).toHaveAttribute(
      "data-open",
      "true",
    );

    expectRenderFixture("kitchen-layout-menu-open");
  });

  it("closes the nav sheet again when it reports onOpenChange(false)", async () => {
    const user = userEvent.setup();
    render(
      <KitchenLayout>
        <div data-testid="kitchen-layout-child">page content</div>
      </KitchenLayout>,
    );

    await user.click(screen.getByTestId("mock-app-header"));
    expect(screen.getByTestId("mock-app-nav-sheet")).toHaveAttribute(
      "data-open",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "close" }));

    expect(screen.getByTestId("mock-app-nav-sheet")).toHaveAttribute(
      "data-open",
      "false",
    );
  });
});
