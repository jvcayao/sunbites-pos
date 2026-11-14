// Spec 17 reference for scripts/contract-check.mjs (design §4.3.2). Plain Node, no dependencies.
// Run from the app root, after `CONTRACT_CAPTURE=1 jest`.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const API = process.env.SUNBITES_API ?? "../sunbites-api";
const FIXTURES =
  process.env.SUNBITES_CONTRACT_FIXTURES ??
  path.join(API, "tests/Fixtures/contracts");
const CAPTURE = process.env.CONTRACT_CAPTURE_DIR ?? ".contract-capture";
const EXCEPTIONS = "__tests__/contract/exceptions.json";
const NOTE_KINDS = new Set(["K4", "K7", "K8"]);
const GENERIC_STATUSES = new Set([401, 403, 404, 422, 429]);

if (!fs.existsSync(FIXTURES)) {
  console.log("skipped: contract fixtures are local only (Spec 16 §4.1.7)");
  process.exit(process.env.CI === "true" ? 0 : 1);
}

const FORMATS = [
  ["string:decimal2", /^-?\d+\.\d{2}$/],
  ["string:iso8601_micro", /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/],
  ["string:iso8601", /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/],
  ["string:datetime", /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/],
  ["string:date", /^\d{4}-\d\d-\d\d$/],
];
const encode = JSON.stringify;
const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isListShape = (shape) =>
  shape === "list:empty" ||
  (isObject(shape) && ("__list__" in shape || "__list_union__" in shape));
const listElements = (shape) =>
  "__list__" in shape ? [shape.__list__] : shape.__list_union__;

const better = (found, best) => {
  const failing = (list) =>
    list.filter(([kind]) => !NOTE_KINDS.has(kind)).length;
  return (
    failing(found) < failing(best) ||
    (failing(found) === failing(best) && found.length < best.length)
  );
};

function shapeOf(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean") return "bool";
  if (typeof value === "number") return "number";
  if (typeof value === "string")
    return FORMATS.find(([, pattern]) => pattern.test(value))?.[0] ?? "string";
  if (Array.isArray(value)) {
    if (value.length === 0) return "list:empty";
    const unique = new Map(
      value.map((item) => [encode(shapeOf(item)), shapeOf(item)]),
    );
    return unique.size === 1
      ? { __list__: [...unique.values()][0] }
      : { __list_union__: [...unique.values()] };
  }
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, shapeOf(value[key])]),
  );
}

function compare(mock, fixture, at, out) {
  if (mock === "list:empty" && isListShape(fixture)) return;
  if (isObject(fixture) && "__map__" in fixture) {
    if (mock === "null") return void out.push(["K4", at, "null", "__map__"]);
    if (isObject(mock) && !isListShape(mock))
      for (const key of Object.keys(mock))
        compare(mock[key], fixture.__map__, `${at}.${key}`, out);
    else if (mock !== "list:empty")
      out.push(["K-type", at, "not an object", "__map__"]);
    return;
  }
  if (isListShape(mock)) {
    if (fixture === "list:empty")
      return void out.push(["K8", at, "list", "list:empty"]);
    if (!isListShape(fixture))
      return void out.push([
        "K-type",
        at,
        "list",
        typeof fixture === "string" ? fixture : "object",
      ]);
    for (const element of listElements(mock)) {
      let best = null;
      for (const candidate of listElements(fixture)) {
        const found = [];
        compare(element, candidate, `${at}[]`, found);
        if (!best || better(found, best)) best = found;
        if (found.length === 0) break;
      }
      out.push(...best);
    }
    return;
  }
  if (isObject(mock)) {
    if (fixture === "null") return void out.push(["K7", at, "object", "null"]);
    if (!isObject(fixture) || isListShape(fixture))
      return void out.push([
        "K-type",
        at,
        "object",
        typeof fixture === "string" ? fixture : "list",
      ]);
    for (const key of Object.keys(mock)) {
      if (!(key in fixture))
        out.push([
          "K3",
          `${at}.${key}`,
          encode(mock[key]).slice(0, 30),
          "absent",
        ]);
      else compare(mock[key], fixture[key], `${at}.${key}`, out);
    }
    return;
  }
  if (mock === fixture) return;
  if (mock === "null")
    return void out.push([
      "K4",
      at,
      "null",
      typeof fixture === "string" ? fixture : "object",
    ]);
  if (fixture === "null") return void out.push(["K7", at, mock, "null"]);
  if (mock === "number" && fixture === "string:decimal2")
    return void out.push(["K5", at, mock, fixture]);
  if (
    typeof fixture === "string" &&
    fixture.startsWith("string") &&
    mock.startsWith("string")
  )
    return void out.push(["K6", at, mock, fixture]);
  out.push([
    "K-type",
    at,
    mock,
    typeof fixture === "string" ? fixture : "object",
  ]);
}

// Routes come from Laravel itself on every run, so they are always the latest backend's.
function laravelRoutes() {
  try {
    return execFileSync(
      "vendor/bin/sail",
      ["artisan", "route:list", "--path=api", "--except-vendor", "--json"],
      { cwd: API, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
  } catch {
    console.log(
      `contract check: could not read the routes from Laravel. Start Sail in ${API} (vendor/bin/sail up -d).`,
    );
    process.exit(1);
  }
}

const routes = JSON.parse(laravelRoutes())
  .flatMap((route) =>
    route.method
      .split("|")
      .filter((method) => method !== "HEAD")
      .map((method) => {
        const segments = route.uri.split("/");
        return {
          method,
          segments,
          literal: segments.filter((part) => !part.startsWith("{")).length,
          slug: `${method.toLowerCase()}__${route.uri.replace(/[^a-z0-9{}]+/gi, "_").replace(/^_+|_+$/g, "")}`,
        };
      }),
  )
  .sort((a, b) => b.literal - a.literal);

function routeFor(method, pathname) {
  const parts = `api/v1${pathname}`.replace(/\/$/, "").split("/");
  return routes.find(
    (route) =>
      route.method === method &&
      route.segments.length === parts.length &&
      route.segments.every(
        (segment, i) => segment.startsWith("{") || segment === parts[i],
      ),
  );
}

const fixturesBySlug = new Map();
for (const file of fs.readdirSync(FIXTURES)) {
  if (!file.endsWith(".json")) continue;
  const [slug, variant] = file.replace(/\.json$/, "").split("@");
  if (!fixturesBySlug.has(slug)) fixturesBySlug.set(slug, []);
  fixturesBySlug.get(slug).push({
    variant,
    file,
    ...JSON.parse(fs.readFileSync(path.join(FIXTURES, file), "utf8")),
  });
}

const exceptions = fs.existsSync(EXCEPTIONS)
  ? JSON.parse(fs.readFileSync(EXCEPTIONS, "utf8"))
  : [];
const findings = new Map();
const add = (kind, fixture, at, detail, test) => {
  const id = `${kind} ${fixture} ${at}`;
  if (!findings.has(id)) findings.set(id, { kind, fixture, at, detail, test });
};
let captured = 0;

for (const file of fs.existsSync(CAPTURE) ? fs.readdirSync(CAPTURE) : []) {
  for (const line of fs
    .readFileSync(path.join(CAPTURE, file), "utf8")
    .split("\n")) {
    if (!line) continue;
    const row = JSON.parse(line);
    captured += 1;
    const pathname = new URL(row.url).pathname;
    const route = routeFor(row.method, pathname);
    if (!route) {
      add(
        "K1",
        `${row.method} ${pathname}`,
        "",
        "the backend has no such route",
        row.test,
      );
      continue;
    }
    if (row.status >= 500 || row.nonJson || row.body === undefined) continue;
    const fixtures = fixturesBySlug.get(route.slug) ?? [];
    const candidates =
      row.status < 300
        ? fixtures.filter(
            (f) =>
              f.variant.startsWith("ok") &&
              f.status < 300 &&
              f.body !== undefined,
          )
        : fixtures.filter(
            (f) => f.status === row.status && f.body !== undefined,
          );
    if (candidates.length === 0) {
      if (GENERIC_STATUSES.has(row.status)) {
        if (
          !isObject(row.body) ||
          (typeof row.body.message !== "string" && !isObject(row.body.errors))
        )
          add(
            "K2",
            route.slug,
            "",
            `${row.status} body needs message or errors`,
            row.test,
          );
      } else
        add(
          "K2",
          route.slug,
          "",
          `status ${row.status} is not recorded for this route`,
          row.test,
        );
      continue;
    }
    const mock = shapeOf(row.body);
    let best = null;
    let bestFixture = null;
    for (const fixture of candidates) {
      const found = [];
      compare(mock, fixture.body, "body", found);
      if (!best || better(found, best)) {
        best = found;
        bestFixture = fixture;
      }
      if (found.length === 0) break;
    }
    for (const [kind, at, actual, expected] of best)
      add(
        kind,
        bestFixture.file.replace(".json", ""),
        at,
        `mock=${actual} fixture=${expected}`,
        row.test,
      );
  }
}

const matches = (exception, finding) =>
  exception.kind === finding.kind &&
  exception.path === finding.at &&
  (exception.fixture === finding.fixture ||
    exception.fixture === finding.fixture.split("@")[0]);
const used = new Set();
const failures = [];
let notes = 0;
for (const finding of findings.values()) {
  const exception = exceptions.find((candidate) => matches(candidate, finding));
  if (exception) {
    used.add(exception);
    continue;
  }
  if (NOTE_KINDS.has(finding.kind)) {
    notes += 1;
    continue;
  }
  failures.push(finding);
}
const stale = exceptions.filter((exception) => !used.has(exception));
for (const f of failures)
  console.log(`${f.kind} ${f.fixture} ${f.at} ${f.detail} (test: ${f.test})`);
for (const e of stale)
  console.log(
    `STALE EXCEPTION ${e.kind} ${e.fixture} ${e.path}: no longer needed, delete it`,
  );
console.log(
  `contract check: ${captured} responses, ${failures.length} failing, ${notes} nullability or sample notes, ${exceptions.length} exceptions`,
);
process.exit(failures.length || stale.length ? 1 : 0);
