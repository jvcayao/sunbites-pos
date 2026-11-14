/**
 * @jest-environment node
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Runs scripts/contract-check.mjs in a temp folder: inline fixtures, captured mock rows, an
 * exceptions file, and a fake `vendor/bin/sail` that prints the route list, so no Sail is needed.
 */
const SCRIPT = path.join(process.cwd(), "scripts/contract-check.mjs");

// {student} comes first on purpose: the literal students/deleted must still win (D-9).
const ROUTES = [
  { method: "GET|HEAD", uri: "api/v1/students/{student}" },
  { method: "GET|HEAD", uri: "api/v1/students/deleted" },
];

type Fixture = { status: number; body: unknown };

interface CheckRun {
  fixtures?: Record<string, Fixture> | null;
  captured?: Record<string, unknown>[];
  exceptions?: Record<string, unknown>[];
  ci?: boolean;
}

function runCheck({
  fixtures = {},
  captured = [],
  exceptions = [],
  ci = false,
}: CheckRun) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "contract-check-"));
  try {
    const api = path.join(root, "api");
    fs.mkdirSync(path.join(api, "vendor/bin"), { recursive: true });
    fs.writeFileSync(path.join(api, "routes.json"), JSON.stringify(ROUTES));
    fs.writeFileSync(
      path.join(api, "vendor/bin/sail"),
      '#!/bin/sh\ncat "$(dirname "$0")/../../routes.json"\n',
      { mode: 0o755 },
    );

    const fixtureDir = path.join(root, "fixtures");
    if (fixtures !== null) {
      fs.mkdirSync(fixtureDir);
      for (const [name, fixture] of Object.entries(fixtures)) {
        fs.writeFileSync(
          path.join(fixtureDir, `${name}.json`),
          JSON.stringify(fixture),
        );
      }
    }

    const captureDir = path.join(root, "capture");
    fs.mkdirSync(captureDir);
    fs.writeFileSync(
      path.join(captureDir, "1.jsonl"),
      captured
        .map((row) => JSON.stringify({ test: "example.test.tsx", ...row }))
        .join("\n"),
    );

    fs.mkdirSync(path.join(root, "__tests__/contract"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "__tests__/contract/exceptions.json"),
      JSON.stringify(exceptions),
    );

    const result = spawnSync(process.execPath, [SCRIPT], {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        SUNBITES_API: api,
        SUNBITES_CONTRACT_FIXTURES: fixtureDir,
        CONTRACT_CAPTURE_DIR: captureDir,
        CI: ci ? "true" : "false",
      },
    });
    return { status: result.status, output: result.stdout };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

const STUDENT = "get__api_v1_students_{student}";
const studentFixture: Fixture = {
  status: 200,
  body: {
    id: "number",
    balance: "string:decimal2",
    created_at: "string:iso8601_micro",
    note: "null",
    tags: "list:empty",
    active: "bool",
  },
};
const studentBody = {
  id: 5,
  balance: "1500.00",
  created_at: "2026-08-15T04:00:00.000000Z",
  note: null,
  tags: [],
  active: true,
};

function checkStudent(
  body: Record<string, unknown>,
  extra: Partial<CheckRun> = {},
) {
  return runCheck({
    fixtures: { [`${STUDENT}@ok`]: studentFixture },
    captured: [
      {
        method: "GET",
        url: "http://localhost:8000/students/5",
        status: 200,
        body,
      },
    ],
    ...extra,
  });
}

describe("contract-check.mjs", () => {
  it("passes a mock whose shape matches the fixture", () => {
    const { status, output } = checkStudent(studentBody);

    expect(output).toContain("contract check: 1 responses, 0 failing");
    expect(status).toBe(0);
  });

  it("K3: fails a key the API never sends", () => {
    const { status, output } = checkStudent({ ...studentBody, nickname: "J" });

    expect(output).toContain(`K3 ${STUDENT}@ok body.nickname`);
    expect(status).toBe(1);
  });

  it("K5: fails a decimal sent as a number", () => {
    const { status, output } = checkStudent({ ...studentBody, balance: 1500 });

    expect(output).toContain(`K5 ${STUDENT}@ok body.balance`);
    expect(status).toBe(1);
  });

  it("K6: fails a string in the wrong format", () => {
    const { status, output } = checkStudent({
      ...studentBody,
      created_at: "2026-08-15",
    });

    expect(output).toContain(`K6 ${STUDENT}@ok body.created_at`);
    expect(status).toBe(1);
  });

  it("K-type: fails any other type difference", () => {
    const { status, output } = checkStudent({ ...studentBody, active: 1 });

    expect(output).toContain(`K-type ${STUDENT}@ok body.active`);
    expect(status).toBe(1);
  });

  it("K4: a null where the fixture has a value is a note, not a failure", () => {
    const { status, output } = checkStudent({ ...studentBody, id: null });

    expect(output).toContain("0 failing, 1 nullability or sample notes");
    expect(status).toBe(0);
  });

  it("K7: a value where the fixture has null is a note, not a failure", () => {
    const { status, output } = checkStudent({ ...studentBody, note: "Hi" });

    expect(output).toContain("0 failing, 1 nullability or sample notes");
    expect(status).toBe(0);
  });

  it("K8: a list element where the fixture's list is empty is a note, not a failure", () => {
    const { status, output } = checkStudent({ ...studentBody, tags: ["a"] });

    expect(output).toContain("0 failing, 1 nullability or sample notes");
    expect(status).toBe(0);
  });

  it("K4: a null where the fixture has a map is a note, not a failure", () => {
    const { status, output } = runCheck({
      fixtures: {
        [`${STUDENT}@ok`]: {
          status: 200,
          body: { limits: { __map__: { used: "number" } } },
        },
      },
      captured: [
        {
          method: "GET",
          url: "http://localhost:8000/students/5",
          status: 200,
          body: { limits: null },
        },
      ],
    });

    expect(output).toContain("0 failing, 1 nullability or sample notes");
    expect(status).toBe(0);
  });

  it("matches the candidate with no failing finding, even when another has fewer notes", () => {
    const { status, output } = runCheck({
      fixtures: {
        [`${STUDENT}@ok`]: {
          status: 200,
          body: { id: "number", a: "number", b: "number" },
        },
        [`${STUDENT}@ok-other`]: {
          status: 200,
          body: { id: "number", a: "null" },
        },
      },
      captured: [
        {
          method: "GET",
          url: "http://localhost:8000/students/5",
          status: 200,
          body: { id: 5, a: null, b: null },
        },
      ],
    });

    expect(output).toContain("0 failing, 2 nullability or sample notes");
    expect(status).toBe(0);
  });

  it("K1: fails a path the backend has no route for", () => {
    const { status, output } = runCheck({
      captured: [
        {
          method: "GET",
          url: "http://localhost:8000/students/5/nonexistent",
          status: 200,
          body: {},
        },
      ],
    });

    expect(output).toContain("K1 GET /students/5/nonexistent");
    expect(status).toBe(1);
  });

  it("picks the literal route students/deleted over students/{student}", () => {
    const { status, output } = runCheck({
      fixtures: {
        [`${STUDENT}@ok`]: studentFixture,
        "get__api_v1_students_deleted@ok": {
          status: 200,
          body: { data: "list:empty" },
        },
      },
      captured: [
        {
          method: "GET",
          url: "http://localhost:8000/students/deleted",
          status: 200,
          body: { data: [] },
        },
      ],
    });

    expect(output).toContain("0 failing");
    expect(status).toBe(0);
  });

  it("K2: fails a status the route has no recorded variant for", () => {
    const { status, output } = runCheck({
      fixtures: { [`${STUDENT}@ok`]: studentFixture },
      captured: [
        {
          method: "GET",
          url: "http://localhost:8000/students/5",
          status: 409,
          body: { message: "Conflict." },
        },
      ],
    });

    expect(output).toContain(
      `K2 ${STUDENT}  status 409 is not recorded for this route`,
    );
    expect(status).toBe(1);
  });

  it("passes a generic 404 with no recorded variant when the body has a message", () => {
    const { status, output } = runCheck({
      fixtures: { [`${STUDENT}@ok`]: studentFixture },
      captured: [
        {
          method: "GET",
          url: "http://localhost:8000/students/5",
          status: 404,
          body: { message: "Not found." },
        },
      ],
    });

    expect(output).toContain("0 failing");
    expect(status).toBe(0);
  });

  it("skips with exit 0 in CI when the fixtures are missing", () => {
    const { status, output } = runCheck({ fixtures: null, ci: true });

    expect(output).toContain(
      "skipped: contract fixtures are local only (Spec 16 §4.1.7)",
    );
    expect(status).toBe(0);
  });

  it("fails with exit 1 locally when the fixtures are missing", () => {
    const { status, output } = runCheck({ fixtures: null, ci: false });

    expect(output).toContain(
      "skipped: contract fixtures are local only (Spec 16 §4.1.7)",
    );
    expect(status).toBe(1);
  });

  it("passes a failing finding that an exception covers", () => {
    const { status, output } = checkStudent(
      { ...studentBody, nickname: "J" },
      {
        exceptions: [
          {
            fixture: `${STUDENT}@ok`,
            path: "body.nickname",
            kind: "K3",
            reason: "test",
            backendRef: null,
          },
        ],
      },
    );

    expect(output).toContain(
      "0 failing, 0 nullability or sample notes, 1 exceptions",
    );
    expect(status).toBe(0);
  });

  it("fails a stale exception that no longer matches a finding", () => {
    const { status, output } = checkStudent(studentBody, {
      exceptions: [
        {
          fixture: `${STUDENT}@ok`,
          path: "body.nickname",
          kind: "K3",
          reason: "test",
          backendRef: null,
        },
      ],
    });

    expect(output).toContain(`STALE EXCEPTION K3 ${STUDENT}@ok body.nickname`);
    expect(status).toBe(1);
  });
});
