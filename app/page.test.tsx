const mockRedirect = jest.fn();

jest.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => mockRedirect(...args),
}));

import Home from "./page";

afterEach(() => {
  mockRedirect.mockClear();
});

describe("app/page.tsx (site root)", () => {
  it("redirects to /dashboard and nowhere else", () => {
    // next/navigation's real redirect() throws an internal Next.js signal
    // that isn't meaningful to trigger in a unit test; mocking it is the
    // only sane way to assert the call. The component is invoked directly
    // as a plain function, the same way Next's server runtime calls a
    // Server Component with no hooks or browser APIs.
    Home();

    expect(mockRedirect).toHaveBeenCalledTimes(1);
    expect(mockRedirect).toHaveBeenCalledWith("/dashboard");
  });
});
