import { render, screen } from "@testing-library/react";

import { ForbiddenScreen } from "./forbidden-screen";

describe("ForbiddenScreen", () => {
  it("renders the fixed forbidden heading and description", () => {
    render(<ForbiddenScreen />);

    expect(
      screen.getByText("You don't have access to this"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Your role doesn't allow this page. Ask an admin or manager if this looks wrong.",
      ),
    ).toBeInTheDocument();
  });

  it("links back to the dashboard", () => {
    render(<ForbiddenScreen />);

    expect(
      screen.getByRole("link", { name: "Back to dashboard" }),
    ).toHaveAttribute("href", "/dashboard");
  });
});
