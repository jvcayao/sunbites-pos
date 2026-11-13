import fs from "node:fs";
import path from "node:path";

import { expectRenderFixture, normaliseRenderedHtml } from "./render-fixture";

describe("normaliseRenderedHtml", () => {
  it("numbers ids in document order and rewrites every reference to them", () => {
    const html =
      '<label for="r1">A</label><input id="r1">' +
      '<div id="r2" aria-labelledby="r1 r2" aria-describedby="r2" aria-controls="r1" ' +
      'aria-owns="r2" aria-activedescendant="r1"></div>' +
      '<table><tbody><tr><td headers="r1 r2"></td></tr></tbody></table><a href="#r2">jump</a><a href="#elsewhere">out</a>';

    expect(normaliseRenderedHtml(html)).toBe(
      '<label for="id-1">A</label><input id="id-1">' +
        '<div id="id-2" aria-labelledby="id-1 id-2" aria-describedby="id-2" aria-controls="id-1" ' +
        'aria-owns="id-2" aria-activedescendant="id-1"></div>' +
        '<table><tbody><tr><td headers="id-1 id-2"></td></tr></tbody></table><a href="#id-2">jump</a><a href="#elsewhere">out</a>',
    );
  });

  it("removes the one-frame Base UI animation attributes", () => {
    expect(
      normaliseRenderedHtml(
        '<div data-starting-style="" data-open=""></div><div data-ending-style=""></div>',
      ),
    ).toBe('<div data-open=""></div><div></div>');
  });

  it("replaces the generated data-rootownerid value", () => {
    expect(normaliseRenderedHtml('<div data-rootownerid="«r3»"></div>')).toBe(
      '<div data-rootownerid="owner"></div>',
    );
  });

  it("drops transition: none from inline styles, and the style when nothing else is left", () => {
    expect(
      normaliseRenderedHtml(
        '<div style="position: fixed; transition: none; top: 0px;"></div><span style="transition: none;"></span>',
      ),
    ).toBe('<div style="position: fixed; top: 0px;"></div><span></span>');
  });

  it("replaces blob: URLs", () => {
    expect(
      normaliseRenderedHtml(
        '<img src="blob:http://localhost/0f1e2d3c-aaaa-bbbb-cccc-123456789abc" alt="Photo">',
      ),
    ).toBe('<img src="blob:URL" alt="Photo">');
  });

  it("leaves classes, other attributes, attribute order and whitespace exactly as they were", () => {
    const html =
      '<button type="button" class="rounded-lg  border bg-card p-4" data-state="open" aria-expanded="true">\n  Save  </button>';

    expect(normaliseRenderedHtml(html)).toBe(html);
  });
});

describe("expectRenderFixture", () => {
  const fixturePath = (name: string) =>
    path.join(
      process.cwd(),
      ".render-fixtures",
      path.relative(process.cwd(), expect.getState().testPath as string),
      `${name}.html`,
    );
  const originalMode = process.env.RENDER_FIXTURES;

  afterEach(() => {
    if (originalMode === undefined) {
      delete process.env.RENDER_FIXTURES;
    } else {
      process.env.RENDER_FIXTURES = originalMode;
    }
  });

  it("does nothing when RENDER_FIXTURES is unset", () => {
    delete process.env.RENDER_FIXTURES;
    document.body.innerHTML = "<p>Hello</p>";

    expect(() => expectRenderFixture("unset-mode-check")).not.toThrow();
    expect(fs.existsSync(fixturePath("unset-mode-check"))).toBe(false);
  });

  it("fails with the record-it message when a fixture is missing in compare mode", () => {
    process.env.RENDER_FIXTURES = "compare";
    document.body.innerHTML = "<p>Hello</p>";

    expect(() => expectRenderFixture("missing-fixture-check")).toThrow(
      "Render fixture missing-fixture-check is missing: record it in the characterization commit.",
    );
  });
});
