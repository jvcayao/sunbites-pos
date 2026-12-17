import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { reloadPage } from "@/lib/browser";

import { ErrorScreen } from "./error-screen";

jest.mock("@/lib/browser", () => ({ reloadPage: jest.fn() }));

describe("ErrorScreen", () => {
  it("renders the title and description", () => {
    render(
      <ErrorScreen
        title="This screen stopped working"
        description="An unexpected error stopped this screen from loading."
        onRetry={jest.fn()}
      />,
    );

    expect(screen.getByText("This screen stopped working")).toBeInTheDocument();
    expect(
      screen.getByText("An unexpected error stopped this screen from loading."),
    ).toBeInTheDocument();
  });

  it("calls onRetry once when Try again is clicked", async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    render(
      <ErrorScreen title="Title" description="Description" onRetry={onRetry} />,
    );

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("calls window.location.reload when Reload page is clicked", async () => {
    const user = userEvent.setup();
    render(
      <ErrorScreen
        title="Title"
        description="Description"
        onRetry={jest.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Reload page" }));

    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it("focuses the heading after mount", () => {
    render(
      <ErrorScreen
        title="Title"
        description="Description"
        onRetry={jest.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Title" })).toHaveFocus();
  });
});
