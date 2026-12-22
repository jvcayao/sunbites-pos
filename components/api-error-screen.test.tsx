import { render, screen } from "@testing-library/react";

import { ApiErrorScreen } from "./api-error-screen";

describe("ApiErrorScreen", () => {
  it("renders the forbidden screen for a 403 error", () => {
    render(
      <ApiErrorScreen error={{ status: 403 }} fallbackMessage="Failed to load." />,
    );

    expect(
      screen.getByText("You don't have access to this"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Failed to load.")).not.toBeInTheDocument();
  });

  it("renders the fallback message for a non-403 error", () => {
    render(
      <ApiErrorScreen error={{ status: 500 }} fallbackMessage="Failed to load." />,
    );

    expect(screen.getByText("Failed to load.")).toBeInTheDocument();
  });

  it("renders the fallback message when the error is undefined", () => {
    render(<ApiErrorScreen error={undefined} fallbackMessage="Failed to load." />);

    expect(screen.getByText("Failed to load.")).toBeInTheDocument();
  });
});
