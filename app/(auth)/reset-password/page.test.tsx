import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import ResetPasswordPage from "./page";

import { expectRenderFixture } from "@/__tests__/render-fixture";

import type { ApiError } from "@/types/auth";

const mockPush = jest.fn();
let mockSearchParams = new URLSearchParams();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockSearchParams,
}));

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

beforeEach(() => {
  mockPush.mockClear();
  mockSearchParams = new URLSearchParams(
    "token=reset-token-123&email=parent@sunbites.test",
  );
});

describe("ResetPasswordPage", () => {
  it("shows the invalid-link message and a link back to sign in when both token and email are missing", () => {
    mockSearchParams = new URLSearchParams();

    render(<ResetPasswordPage />);

    expect(
      screen.getByText("This reset link is invalid or has expired."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", "/login");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expectRenderFixture("invalid-link");
  });

  it("shows the invalid-link message when the token is present but the email is missing", () => {
    mockSearchParams = new URLSearchParams("token=reset-token-123");

    render(<ResetPasswordPage />);

    expect(
      screen.getByText("This reset link is invalid or has expired."),
    ).toBeInTheDocument();
  });

  it("shows the invalid-link message when the email is present but the token is missing", () => {
    mockSearchParams = new URLSearchParams("email=parent@sunbites.test");

    render(<ResetPasswordPage />);

    expect(
      screen.getByText("This reset link is invalid or has expired."),
    ).toBeInTheDocument();
  });

  it("renders the set-new-password form with the emailed address shown", () => {
    render(<ResetPasswordPage />);

    expect(screen.getByText("Set a new password")).toBeInTheDocument();
    expect(screen.getByText("parent@sunbites.test")).toBeInTheDocument();
    expect(screen.getByLabelText("New password")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm new password")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reset password" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", "/login");
    expectRenderFixture("loaded-form");
  });

  it("shows a field error when the new password is shorter than 8 characters", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "short1");
    await user.type(screen.getByLabelText("Confirm new password"), "short1");
    await user.click(screen.getByRole("button", { name: "Reset password" }));

    expect(
      await screen.findByText("Password must be at least 8 characters"),
    ).toBeInTheDocument();
    expectRenderFixture("field-error-short-password");
  });

  it("shows a mismatch error when the confirmation does not match the password", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "differentpass",
    );
    await user.click(screen.getByRole("button", { name: "Reset password" }));

    expect(
      await screen.findByText("Passwords do not match"),
    ).toBeInTheDocument();
  });

  it("submits token, email and the new password, then redirects to /login?reset=1 on success", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/auth/password/reset`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ message: "Password reset." });
      }),
    );

    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Reset password" }));

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith("/login?reset=1"),
    );
    expect(captured.body).toEqual({
      token: "reset-token-123",
      email: "parent@sunbites.test",
      password: "Longenoughpass1!",
      password_confirmation: "Longenoughpass1!",
    });
  });

  it("shows the API error message in a banner and does not redirect", async () => {
    server.use(
      http.post(`${API}/auth/password/reset`, () =>
        HttpResponse.json(
          {
            message: "This password reset token is invalid.",
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Reset password" }));

    expect(
      await screen.findByText("This password reset token is invalid."),
    ).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
    expectRenderFixture("error-banner-with-message");
  });

  it("falls back to a generic error banner when the API error has no message", async () => {
    server.use(
      http.post(`${API}/auth/password/reset`, () =>
        HttpResponse.json(
          {
            errors: { token: ["The token field is invalid."] },
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Reset password" }));

    expect(
      await screen.findByText(
        "Unable to reset password. Please request a new link.",
      ),
    ).toBeInTheDocument();
    expectRenderFixture("error-banner-fallback-no-message");
  });

  it("disables the submit button and shows the pending label while the request is in flight", async () => {
    server.use(
      http.post(`${API}/auth/password/reset`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return HttpResponse.json({ message: "Password reset." });
      }),
    );

    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "Longenoughpass1!");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "Longenoughpass1!",
    );
    await user.click(screen.getByRole("button", { name: "Reset password" }));

    expect(screen.getByRole("button", { name: "Resetting…" })).toBeDisabled();
    expectRenderFixture("disabled-pending");
  });
});
