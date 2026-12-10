// Spec 17 reference for __tests__/contract/capture.ts (design §4.3.1). Verified against both test suites.
// Import it from jest.setup.ts. It does nothing unless CONTRACT_CAPTURE=1.
import fs from "node:fs";
import path from "node:path";

import { server } from "../mocks/server";

const pendingWrites: Promise<unknown>[] = [];

if (process.env.CONTRACT_CAPTURE === "1") {
  const directory = path.join(process.cwd(), ".contract-capture");
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(
    directory,
    `${process.env.JEST_WORKER_ID ?? "0"}.jsonl`,
  );

  server.events.on("response:mocked", ({ request, response }) => {
    const test = expect.getState().testPath?.replace(`${process.cwd()}/`, "");
    const row = {
      method: request.method,
      url: request.url,
      status: response.status,
      test,
    };
    const contentType = response.headers.get("content-type") ?? "";

    if (!contentType.includes("json")) {
      fs.appendFileSync(
        file,
        `${JSON.stringify({ ...row, nonJson: true, contentType })}\n`,
      );
      return;
    }

    pendingWrites.push(
      response
        .clone()
        .text()
        .then((text) => {
          fs.appendFileSync(
            file,
            `${JSON.stringify({ ...row, body: text ? JSON.parse(text) : undefined })}\n`,
          );
        }),
    );
  });

  // The listener isn't awaited by MSW, so a test can end before its body has been read.
  afterAll(async () => {
    await Promise.all(pendingWrites);
  });
}
