import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { apiClient } from "./client";

const API = process.env.NEXT_PUBLIC_API_URL;

describe("apiClient request() error status", () => {
  it("attaches the response's HTTP status to the thrown ApiError", async () => {
    server.use(
      http.get(`${API}/__client-error-test__`, () =>
        HttpResponse.json({ message: "Forbidden" }, { status: 403 }),
      ),
    );

    await expect(
      apiClient.get("/__client-error-test__"),
    ).rejects.toMatchObject({
      message: "Forbidden",
      status: 403,
    });
  });

  it("attaches status 401 to the synthetic session-expired error", async () => {
    server.use(
      http.get(`${API}/__client-error-test-401__`, () =>
        HttpResponse.json({ message: "Unauthenticated." }, { status: 401 }),
      ),
    );

    await expect(
      apiClient.get("/__client-error-test-401__"),
    ).rejects.toMatchObject({
      message: "Session expired. Please log in again.",
      status: 401,
    });
  });
});
