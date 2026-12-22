import { render, screen } from "@testing-library/react";

import NotFound from "./not-found";

describe("app/not-found.tsx", () => {
  it("renders the POS 404 copy", () => {
    render(<NotFound />);

    expect(screen.getByText("This page doesn't exist")).toBeInTheDocument();
    expect(
      screen.getByText("Check the link, or head back to the dashboard."),
    ).toBeInTheDocument();
  });

  it("renders an accessible link back to the dashboard", () => {
    render(<NotFound />);

    expect(
      screen.getByRole("link", { name: "Back to dashboard" }),
    ).toHaveAttribute("href", "/dashboard");
  });
});
