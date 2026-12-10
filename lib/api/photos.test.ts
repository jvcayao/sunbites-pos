import { http, HttpResponse } from "msw";

import { server } from "@/__tests__/mocks/server";
import { useAuthStore } from "@/lib/store/auth";
import { fetchAuthorizedImageUrl } from "./photos";

import type { AuthUser, Branch } from "@/types/auth";

const mockUser: AuthUser = {
  id: 1,
  first_name: "Test",
  last_name: "Staff",
  email: "staff@sunbites.test",
  roles: ["cashier"],
  branches: [{ id: 1, name: "Main", slug: "main" }],
};

const mockBranch: Branch = { id: 1, name: "Main", slug: "main" };

const PHOTO_URL = "https://sunbites.test/storage/photos/1.jpg";

beforeEach(() => {
  useAuthStore.getState().logout();
  URL.createObjectURL = jest.fn(() => "blob:mock-object-url");
  URL.revokeObjectURL = jest.fn();
});

describe("fetchAuthorizedImageUrl", () => {
  it("sends Accept, Authorization, and X-Branch-Id headers", async () => {
    useAuthStore.getState().login("test-token", mockUser);
    useAuthStore.getState().setActiveBranch(mockBranch);

    let receivedHeaders = new Headers();
    server.use(
      http.get(PHOTO_URL, ({ request }) => {
        receivedHeaders = request.headers;
        return new HttpResponse(new Blob(["fake-image-bytes"]), {
          headers: { "Content-Type": "image/jpeg" },
        });
      }),
    );

    await fetchAuthorizedImageUrl(PHOTO_URL);

    expect(receivedHeaders.get("Accept")).toBe("image/*");
    expect(receivedHeaders.get("Authorization")).toBe("Bearer test-token");
    expect(receivedHeaders.get("X-Branch-Id")).toBe("1");
  });

  it("omits Authorization and X-Branch-Id when there is no token or active branch", async () => {
    let receivedHeaders = new Headers();
    server.use(
      http.get(PHOTO_URL, ({ request }) => {
        receivedHeaders = request.headers;
        return new HttpResponse(new Blob(["fake-image-bytes"]), {
          headers: { "Content-Type": "image/jpeg" },
        });
      }),
    );

    await fetchAuthorizedImageUrl(PHOTO_URL);

    expect(receivedHeaders.get("Accept")).toBe("image/*");
    expect(receivedHeaders.has("Authorization")).toBe(false);
    expect(receivedHeaders.has("X-Branch-Id")).toBe(false);
  });

  it("returns an object URL created from the response blob", async () => {
    server.use(
      http.get(
        PHOTO_URL,
        () =>
          new HttpResponse(new Blob(["fake-image-bytes"]), {
            headers: { "Content-Type": "image/jpeg" },
          }),
      ),
    );

    const result = await fetchAuthorizedImageUrl(PHOTO_URL);

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(result).toBe("blob:mock-object-url");
  });
});
