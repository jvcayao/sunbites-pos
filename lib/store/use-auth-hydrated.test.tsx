import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";

import { useAuthHydrated } from "./use-auth-hydrated";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function TestComponent() {
  const hydrated = useAuthHydrated();
  if (!hydrated) return null;
  return <div data-testid="children">hydrated</div>;
}

describe("useAuthHydrated", () => {
  it("renders empty HTML on the server (always false there)", () => {
    expect(renderToString(<TestComponent />)).toBe("");
  });

  it("hydrates with no mismatch, then shows the children", async () => {
    const serverHtml = renderToString(<TestComponent />);
    expect(serverHtml).toBe("");

    const container = document.createElement("div");
    container.innerHTML = serverHtml;
    document.body.appendChild(container);

    const consoleError = jest.spyOn(console, "error").mockImplementation();

    await act(async () => {
      hydrateRoot(container, <TestComponent />);
    });

    expect(consoleError).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="children"]')).not.toBeNull();

    consoleError.mockRestore();
    document.body.removeChild(container);
  });
});
