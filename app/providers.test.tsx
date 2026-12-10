import { render, cleanup } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";

import { Providers } from "./providers";

// BranchCacheSync already has its own dedicated test file and is at 100%
// coverage there. It is rendered as an invisible marker here only to prove
// Providers renders it as a sibling BEFORE the children, not to
// re-characterize its own branch-reset logic.
jest.mock("@/components/branch-cache-sync", () => ({
  BranchCacheSync: () => <div data-testid="mock-branch-cache-sync" />,
}));

const seenQueryClients: unknown[] = [];

function QueryClientProbe() {
  const queryClient = useQueryClient();
  seenQueryClients.push(queryClient);
  return (
    <div
      data-testid="query-client-probe"
      data-stale-time={queryClient.getDefaultOptions().queries?.staleTime}
      data-retry={String(queryClient.getDefaultOptions().queries?.retry)}
    />
  );
}

afterEach(() => {
  cleanup();
  seenQueryClients.length = 0;
});

describe("Providers", () => {
  it("renders BranchCacheSync before the children, both inside the QueryClientProvider", () => {
    const { container, getByTestId } = render(
      <Providers>
        <div data-testid="providers-child">child content</div>
      </Providers>,
    );

    const syncMarker = getByTestId("mock-branch-cache-sync");
    const child = getByTestId("providers-child");
    expect(syncMarker).toBeInTheDocument();
    expect(child).toBeInTheDocument();

    // DOM order proves BranchCacheSync is a sibling rendered before
    // {children}, matching the source: `<BranchCacheSync />{children}`.
    // QueryClientProvider contributes no wrapping DOM node, so both markers
    // are direct children of the render container.
    const children = Array.from(container.childNodes);
    expect(children.indexOf(syncMarker)).toBeLessThan(children.indexOf(child));
  });

  it("creates a QueryClient with staleTime 60_000 and retry 1 as its default query options", () => {
    const { getByTestId } = render(
      <Providers>
        <QueryClientProbe />
      </Providers>,
    );

    const probe = getByTestId("query-client-probe");
    expect(probe).toHaveAttribute("data-stale-time", "60000");
    expect(probe).toHaveAttribute("data-retry", "1");
  });

  it("constructs the QueryClient only once: the same instance survives a re-render", () => {
    const { rerender } = render(
      <Providers>
        <QueryClientProbe />
      </Providers>,
    );

    expect(seenQueryClients).toHaveLength(1);

    rerender(
      <Providers>
        <QueryClientProbe />
        <div data-testid="extra">forces a re-render</div>
      </Providers>,
    );

    expect(seenQueryClients).toHaveLength(2);
    expect(seenQueryClients[1]).toBe(seenQueryClients[0]);
  });
});
