const mockRedirect = jest.fn();

jest.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => mockRedirect(...args),
}));

import PosRootPage from "./page";

afterEach(() => {
  mockRedirect.mockClear();
});

describe("app/(pos)/page.tsx", () => {
  it("redirects to /pos and nowhere else", () => {
    // Same approach as app/page.test.tsx: mock redirect() and call the
    // Server Component directly as a plain function.
    PosRootPage();

    expect(mockRedirect).toHaveBeenCalledTimes(1);
    expect(mockRedirect).toHaveBeenCalledWith("/pos");
  });
});
