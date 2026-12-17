import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { reminderApi } from "./reminders";
import type {
  ReminderBellCount,
  ReminderParentDetail,
  ReminderSendResult,
} from "@/types/reminder";

const API = process.env.NEXT_PUBLIC_API_URL;

describe("reminderApi", () => {
  it("bellCount() calls GET /reminders/bell-count and returns the count", async () => {
    const mockCount: ReminderBellCount = { count: 4 };
    server.use(
      http.get(`${API}/reminders/bell-count`, () =>
        HttpResponse.json(mockCount),
      ),
    );

    await expect(reminderApi.bellCount()).resolves.toEqual(mockCount);
  });

  it("eligibleParents() calls GET /reminders/eligible-parents with the given params", async () => {
    const mockResponse = {
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 25, total: 0 },
    };
    let requestUrl = "";
    server.use(
      http.get(`${API}/reminders/eligible-parents`, ({ request }) => {
        requestUrl = request.url;
        return HttpResponse.json(mockResponse);
      }),
    );

    await expect(
      reminderApi.eligibleParents({
        search: "maria",
        status: "overdue",
        school_month: "june",
        school_year: 2026,
        per_page: 25,
        page: 2,
      }),
    ).resolves.toEqual(mockResponse);

    const params = new URL(requestUrl).searchParams;
    expect(params.get("search")).toBe("maria");
    expect(params.get("status")).toBe("overdue");
    expect(params.get("school_month")).toBe("june");
    expect(params.get("school_year")).toBe("2026");
    expect(params.get("per_page")).toBe("25");
    expect(params.get("page")).toBe("2");
  });

  it("eligibleParents() calls GET /reminders/eligible-parents with no params when called with none", async () => {
    const mockResponse = {
      data: [],
      meta: { current_page: 1, last_page: 1, per_page: 25, total: 0 },
    };
    let requestUrl = "";
    server.use(
      http.get(`${API}/reminders/eligible-parents`, ({ request }) => {
        requestUrl = request.url;
        return HttpResponse.json(mockResponse);
      }),
    );

    await reminderApi.eligibleParents();

    expect(Array.from(new URL(requestUrl).searchParams.keys())).toEqual([]);
  });

  it("send(ids) omits the force key entirely from the request body", async () => {
    const mockResult: ReminderSendResult = {
      sent: 1,
      skipped: 0,
      skipped_names: [],
    };
    let requestBody: Record<string, unknown> = {};
    server.use(
      http.post(`${API}/reminders/send`, async ({ request }) => {
        requestBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(mockResult);
      }),
    );

    await expect(reminderApi.send([1, 2])).resolves.toEqual(mockResult);

    expect(requestBody).toEqual({ parent_ids: [1, 2] });
    expect("force" in requestBody).toBe(false);
  });

  it("send(ids, false) still omits the force key from the request body", async () => {
    const mockResult: ReminderSendResult = {
      sent: 1,
      skipped: 0,
      skipped_names: [],
    };
    let requestBody: Record<string, unknown> = {};
    server.use(
      http.post(`${API}/reminders/send`, async ({ request }) => {
        requestBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(mockResult);
      }),
    );

    await reminderApi.send([1, 2], false);

    expect(requestBody).toEqual({ parent_ids: [1, 2] });
    expect("force" in requestBody).toBe(false);
  });

  it("send(ids, true) includes force: true in the request body", async () => {
    const mockResult: ReminderSendResult = {
      sent: 1,
      skipped: 0,
      skipped_names: [],
    };
    let requestBody: Record<string, unknown> = {};
    server.use(
      http.post(`${API}/reminders/send`, async ({ request }) => {
        requestBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(mockResult);
      }),
    );

    await reminderApi.send([1, 2], true);

    expect(requestBody).toEqual({ parent_ids: [1, 2], force: true });
  });

  it("parentDetail(id) calls GET /reminders/parents/:id and returns the parent", async () => {
    const mockParent: ReminderParentDetail = {
      id: 7,
      full_name: "Juan dela Cruz",
      email: "juan@example.com",
      phone: null,
      is_activated: true,
      students: [],
    };
    let requestUrl = "";
    server.use(
      http.get(`${API}/reminders/parents/7`, ({ request }) => {
        requestUrl = request.url;
        return HttpResponse.json(mockParent);
      }),
    );

    await expect(reminderApi.parentDetail(7)).resolves.toEqual(mockParent);
    expect(requestUrl).toBe(`${API}/reminders/parents/7`);
  });
});
