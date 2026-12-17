import { render, cleanup } from "@testing-library/react";

import RootLayout from "./layout";

// Providers is its own file with its own test coverage (app/providers.test.tsx);
// stand in for it here so this file characterizes only RootLayout's own
// structure: the <html>/<body> shell, Providers wrapping, and the Toaster.
jest.mock("./providers", () => ({
  Providers: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="mock-providers">{children}</div>
  ),
}));
jest.mock("sonner", () => ({
  Toaster: (props: Record<string, unknown>) => (
    <div
      data-testid="mock-toaster"
      data-position={String(props.position)}
      data-rich-colors={String(props.richColors)}
    />
  ),
}));

// Testing a root layout outside Next's real document shell always trips
// React's "<html> cannot be a child of <div>" DOM-nesting warning — expected
// here (RTL mounts into a container div), not a real app defect. Silenced
// purely to keep this file's gate output clean.
let consoleErrorSpy: jest.SpyInstance;

beforeEach(() => {
  consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleErrorSpy.mockRestore();
  cleanup();
});

describe("app/layout.tsx (root layout)", () => {
  it("sets lang='en', className='light' and the inline colorScheme style on the real document root", () => {
    // React 19 treats <html>, <head> and <body> as "singleton" host
    // components: instead of creating new nested DOM nodes (which the
    // browser's HTML parser would reject anyway), it resolves them to the
    // jsdom environment's own, already-existing document.documentElement /
    // document.body and reconciles attributes onto those directly. Verified
    // empirically — rendering this component never produces an <html> or
    // <body> element inside the render container; only document.documentElement's
    // attributes change, and <body>'s children land straight in the container.
    render(
      <RootLayout>
        <div data-testid="root-layout-child">page content</div>
      </RootLayout>,
    );

    expect(document.documentElement).toHaveAttribute("lang", "en");
    expect(document.documentElement).toHaveClass("light");
    expect(document.documentElement).toHaveAttribute(
      "style",
      "color-scheme: light;",
    );
  });

  it("renders the children and a Toaster inside Providers", () => {
    const { container, getByTestId } = render(
      <RootLayout>
        <div data-testid="root-layout-child">page content</div>
      </RootLayout>,
    );

    const providers = getByTestId("mock-providers");
    expect(container).toContainElement(providers);
    expect(providers).toContainElement(getByTestId("root-layout-child"));
    expect(providers).toContainElement(getByTestId("mock-toaster"));
  });

  it("configures the Toaster with position='top-center' and richColors", () => {
    const { getByTestId } = render(
      <RootLayout>
        <div data-testid="root-layout-child">page content</div>
      </RootLayout>,
    );

    const toaster = getByTestId("mock-toaster");
    expect(toaster).toHaveAttribute("data-position", "top-center");
    expect(toaster).toHaveAttribute("data-rich-colors", "true");
  });
});
