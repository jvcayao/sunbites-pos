import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import GlobalError from "./global-error";

// Testing a root-replacing <html> boundary outside Next's real document shell
// always trips React's "<html> cannot be a child of <div>" DOM-nesting warning
// (RTL mounts into a container div) — expected here, not a real app defect.
// Silenced purely to keep this file's gate output clean (same precedent as
// app/layout.test.tsx).
let consoleErrorSpy: jest.SpyInstance;

beforeEach(() => {
  consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleErrorSpy.mockRestore();
  cleanup();
});

describe("app/global-error.tsx", () => {
  it("sets lang='en', className='light' and the inline colorScheme style on the real document root", () => {
    render(<GlobalError error={new Error("x")} retry={jest.fn()} />);

    expect(document.documentElement).toHaveAttribute("lang", "en");
    expect(document.documentElement).toHaveClass("light");
    expect(document.documentElement).toHaveAttribute(
      "style",
      "color-scheme: light;",
    );
  });

  it("renders the error screen copy and never shows the error detail", () => {
    render(
      <GlobalError error={new Error("SECRET-DETAIL")} retry={jest.fn()} />,
    );

    expect(screen.getByText("Sunbites stopped working")).toBeInTheDocument();
    expect(
      screen.getByText(
        "An unexpected error stopped the app from loading. Reload the page to start again.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/SECRET-DETAIL/)).not.toBeInTheDocument();
  });

  it("calls retry when Try again is clicked", async () => {
    const retry = jest.fn();
    const user = userEvent.setup();
    render(<GlobalError error={new Error("x")} retry={retry} />);

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledTimes(1);
  });
});
