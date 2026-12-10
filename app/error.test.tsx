import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import ErrorPage from "./error";

describe("app/error.tsx", () => {
  it("renders the error screen copy and never shows the error detail", () => {
    render(<ErrorPage error={new Error("SECRET-DETAIL")} retry={jest.fn()} />);

    expect(screen.getByText("This screen stopped working")).toBeInTheDocument();
    expect(
      screen.getByText(
        "An unexpected error stopped this screen from loading. Try again. If it keeps happening, reload the page.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/SECRET-DETAIL/)).not.toBeInTheDocument();
  });

  it("calls retry when Try again is clicked", async () => {
    const retry = jest.fn();
    const user = userEvent.setup();
    render(<ErrorPage error={new Error("x")} retry={retry} />);

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledTimes(1);
  });
});
