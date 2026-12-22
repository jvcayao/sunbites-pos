import { render, screen } from "@testing-library/react";

import { StatusScreen } from "./status-screen";

describe("StatusScreen", () => {
  it("renders the title and description", () => {
    render(
      <StatusScreen
        title="Title"
        description="Description"
        actions={<button type="button">Go</button>}
      />,
    );

    expect(screen.getByText("Title")).toBeInTheDocument();
    expect(screen.getByText("Description")).toBeInTheDocument();
  });

  it("focuses the heading after mount", () => {
    render(
      <StatusScreen
        title="Title"
        description="Description"
        actions={<button type="button">Go</button>}
      />,
    );

    expect(screen.getByRole("heading", { name: "Title" })).toHaveFocus();
  });

  it("renders the Sunbites logo", () => {
    render(
      <StatusScreen
        title="Title"
        description="Description"
        actions={<button type="button">Go</button>}
      />,
    );

    expect(screen.getByAltText("Sunbites logo")).toBeInTheDocument();
  });

  it("renders a decorative, aria-hidden ghost watermark when code is set", () => {
    render(
      <StatusScreen
        code="404"
        title="Title"
        description="Description"
        actions={<button type="button">Go</button>}
      />,
    );

    // aria-hidden only removes the element from the accessibility tree — it is
    // still present in the DOM and still matched by getByText.
    expect(screen.getByText("404")).toHaveAttribute("aria-hidden", "true");
  });

  it("renders no watermark when code is omitted", () => {
    render(
      <StatusScreen
        title="Title"
        description="Description"
        actions={<button type="button">Go</button>}
      />,
    );

    expect(screen.queryByText("404")).not.toBeInTheDocument();
  });

  it("clips overflow so the watermark cannot cause horizontal scroll", () => {
    const { container } = render(
      <StatusScreen
        code="404"
        title="Title"
        description="Description"
        actions={<button type="button">Go</button>}
      />,
    );

    expect(container.firstChild).toHaveClass("overflow-hidden");
  });
});
